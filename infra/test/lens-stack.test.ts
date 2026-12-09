import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, it } from 'node:test';
import cdk from 'aws-cdk-lib';
import assertions from 'aws-cdk-lib/assertions';
import { LensStack, SPA_ROUTES } from '../lib/lens-stack.ts';
import { loadSettings, readEnvFile, SettingsError, type Settings } from '../lib/settings.ts';

const { Match, Template } = assertions;

/** A made-up installation. */
const env = {
  LENS_ACCOUNT: '111122223333',
  LENS_REGION: 'eu-west-1',
  LENS_NAME: 'acme-lens',
  LENS_DOMAIN: 'lens.acme.example',
  LENS_CERTIFICATE_ARN: 'arn:aws:acm:us-east-1:111122223333:certificate/00000000-0000-0000-0000-000000000000',
  LENS_SSM_PREFIX: '/acme/lens/',
  LENS_QUALIFIER: 'acmelens',
  LENS_PERMISSIONS_BOUNDARY: 'acme-boundary',
  LENS_ALLOWED_USERS: 'made-up-user',
  GITHUB_APP_ID: '12345',
  GITHUB_APP_SLUG: 'acme-lens',
  GITHUB_CLIENT_ID: 'Iv1.madeup',
};

function synth(settings: Settings = loadSettings(env)) {
  const dir = (name: string) => {
    const d = mkdtempSync(join(tmpdir(), name));
    writeFileSync(join(d, 'index.html'), '<!doctype html>');
    return d;
  };
  const app = new cdk.App();
  const stack = new LensStack(app, 'Lens', {
    stackName: settings.name,
    env: { account: settings.account, region: settings.region },
    synthesizer: new cdk.DefaultStackSynthesizer({ qualifier: settings.qualifier }),
    settings,
    apiDir: dir('api-'),
    webDir: dir('web-'),
  });
  return Template.fromStack(stack);
}

const t = synth();

describe('settings', () => {
  it('reads an installation and trims the SSM prefix', () => {
    const s = loadSettings(env);
    assert.equal(s.ssmPrefix, '/acme/lens');
    assert.equal(s.tableCapacity, 5);
    assert.equal(s.tag, 'lens');
  });

  it('names every missing setting', () => {
    assert.throws(() => loadSettings({}), (e: Error) => e instanceof SettingsError && /LENS_ACCOUNT.*LENS_REGION.*GITHUB_CLIENT_ID/.test(e.message));
  });

  it('refuses a certificate outside us-east-1 and a bad qualifier', () => {
    const bad = { ...env, LENS_CERTIFICATE_ARN: env.LENS_CERTIFICATE_ARN.replace('us-east-1', 'eu-west-1'), LENS_QUALIFIER: 'Too-Long-Qualifier' };
    assert.throws(() => loadSettings(bad), /us-east-1.*LENS_QUALIFIER/);
  });

  it('reads KEY=value lines, and the environment wins', () => {
    const d = mkdtempSync(join(tmpdir(), 'env-'));
    writeFileSync(join(d, '.env'), '# comment\nLENS_NAME = from-file\nLENS_DOMAIN=from-file\n');
    const out = readEnvFile(join(d, '.env'), { LENS_DOMAIN: 'from-env' });
    assert.equal(out.LENS_NAME, 'from-file');
    assert.equal(out.LENS_DOMAIN, 'from-env');
  });
});

describe('LensStack', () => {
  it('adopts the existing table as it was created (D-051) and keeps it on delete', () => {
    t.hasResource('AWS::DynamoDB::Table', {
      DeletionPolicy: 'Retain',
      UpdateReplacePolicy: 'Retain',
      Properties: {
        TableName: 'acme-lens',
        KeySchema: [
          { AttributeName: 'pk', KeyType: 'HASH' },
          { AttributeName: 'sk', KeyType: 'RANGE' },
        ],
        ProvisionedThroughput: { ReadCapacityUnits: 5, WriteCapacityUnits: 5 },
        TimeToLiveSpecification: { AttributeName: 'expires', Enabled: true },
        DeletionProtectionEnabled: true,
      },
    });
  });

  it('runs the API on arm64 Lambda with the Web Adapter, signing people in and keeping sessions in the table', () => {
    t.hasResourceProperties('AWS::Lambda::Function', {
      FunctionName: 'acme-lens-api',
      Architectures: ['arm64'],
      Handler: 'run.sh',
      Layers: ['arn:aws:lambda:eu-west-1:753240598075:layer:LambdaAdapterLayerArm64:27'],
      Environment: {
        Variables: Match.objectLike({
          AWS_LAMBDA_EXEC_WRAPPER: '/opt/bootstrap',
          LENS_AUTH: 'github',
          LENS_STORE: 'dynamodb',
          LENS_URL: 'https://lens.acme.example',
          FRONTEND_ORIGINS: 'https://lens.acme.example',
          LENS_SSM_PREFIX: '/acme/lens',
          LENS_ALLOWED_USERS: 'made-up-user',
        }),
      },
    });
  });

  it('puts no secret in the function environment (D-006)', () => {
    const fns = t.findResources('AWS::Lambda::Function', { Properties: { FunctionName: 'acme-lens-api' } });
    const vars = Object.keys(Object.values(fns)[0].Properties.Environment.Variables as object);
    for (const secret of ['GITHUB_CLIENT_SECRET', 'SESSION_SECRET', 'GITHUB_PRIVATE_KEY', 'ANTHROPIC_API_KEY', 'OPENAI_API_KEY', 'GITHUB_TOKEN']) {
      assert.ok(!vars.includes(secret), `${secret} must come from SSM`);
    }
  });

  it('lets the function read only its own SSM path', () => {
    t.hasResourceProperties('AWS::IAM::Policy', {
      PolicyDocument: {
        Statement: Match.arrayWith([
          Match.objectLike({
            Action: 'ssm:GetParametersByPath',
            Resource: { 'Fn::Join': ['', Match.arrayWith([Match.stringLikeRegexp(':parameter/acme/lens$')])] },
          }),
        ]),
      },
    });
  });

  it('keeps logs for a month', () => {
    t.hasResourceProperties('AWS::Logs::LogGroup', { LogGroupName: '/aws/lambda/acme-lens-api', RetentionInDays: 30 });
  });

  it('caps the HTTP API rate', () => {
    t.hasResourceProperties('AWS::ApiGatewayV2::Stage', { DefaultRouteSettings: { ThrottlingBurstLimit: 50, ThrottlingRateLimit: 20 } });
  });

  it('serves the UI and /api on one domain with the us-east-1 certificate (D-043)', () => {
    t.hasResourceProperties('AWS::CloudFront::Distribution', {
      DistributionConfig: Match.objectLike({
        Aliases: ['lens.acme.example'],
        ViewerCertificate: Match.objectLike({ AcmCertificateArn: env.LENS_CERTIFICATE_ARN, SslSupportMethod: 'sni-only' }),
        DefaultRootObject: 'index.html',
        PriceClass: 'PriceClass_100',
        CacheBehaviors: [
          Match.objectLike({
            PathPattern: '/api/*',
            ViewerProtocolPolicy: 'https-only',
            AllowedMethods: Match.arrayWith(['POST', 'DELETE']),
            // Managed CachingDisabled and AllViewerExceptHostHeader.
            CachePolicyId: '4135ea2d-6df8-44a3-9df3-4b5a84be39ad',
            OriginRequestPolicyId: 'b689b0a8-53d0-40ab-baf2-68738e2966ac',
          }),
        ],
      }),
    });
  });

  it('keeps the UI bucket private, behind CloudFront only', () => {
    t.hasResourceProperties('AWS::S3::Bucket', {
      PublicAccessBlockConfiguration: { BlockPublicAcls: true, BlockPublicPolicy: true, IgnorePublicAcls: true, RestrictPublicBuckets: true },
    });
    t.resourceCountIs('AWS::CloudFront::OriginAccessControl', 1);
  });

  it('puts the boundary on every role and the app tag on the table', () => {
    const roles = t.findResources('AWS::IAM::Role');
    assert.ok(Object.keys(roles).length > 0);
    for (const [id, r] of Object.entries(roles)) {
      assert.ok(JSON.stringify(r.Properties.PermissionsBoundary ?? '').includes(':policy/acme-boundary'), `${id} has no boundary`);
    }
    t.hasResourceProperties('AWS::DynamoDB::Table', { Tags: Match.arrayWith([{ Key: 'app', Value: 'lens' }]) });
  });

  it('uses only this installation’s bootstrap roles', () => {
    const json = JSON.stringify(t.toJSON());
    assert.ok(!json.includes('hnb659fds'), 'the default bootstrap qualifier must not appear');
  });
});

describe('SPA routes', () => {
  const route = (uri: string) => {
    const handler = new Function(`${SPA_ROUTES}; return handler;`)() as (e: { request: { uri: string } }) => { uri: string };
    return handler({ request: { uri } }).uri;
  };

  it('serves index.html for the UI’s routes and leaves files alone', () => {
    assert.equal(route('/r/acme/docs/D-011'), '/index.html');
    assert.equal(route('/'), '/index.html');
    assert.equal(route('/main-ABC123.js'), '/main-ABC123.js');
    assert.equal(route('/favicon.svg'), '/favicon.svg');
  });
});
