import cdk from 'aws-cdk-lib';
import apigw from 'aws-cdk-lib/aws-apigatewayv2';
import integrations from 'aws-cdk-lib/aws-apigatewayv2-integrations';
import acm from 'aws-cdk-lib/aws-certificatemanager';
import cloudfront from 'aws-cdk-lib/aws-cloudfront';
import origins from 'aws-cdk-lib/aws-cloudfront-origins';
import dynamodb from 'aws-cdk-lib/aws-dynamodb';
import iam from 'aws-cdk-lib/aws-iam';
import lambda from 'aws-cdk-lib/aws-lambda';
import logs from 'aws-cdk-lib/aws-logs';
import s3 from 'aws-cdk-lib/aws-s3';
import s3deploy from 'aws-cdk-lib/aws-s3-deployment';
import type { Construct } from 'constructs';
import type { Settings } from './settings.ts';

export interface LensStackProps extends cdk.StackProps {
  settings: Settings;
  /** The packaged API: dist/, production node_modules and run.sh (scripts/package-api.mjs). */
  apiDir: string;
  /** The built UI (apps/web/dist/web/browser). */
  webDir: string;
}

/** Serves index.html for the UI's own routes (/r/acme/docs/D-011); files keep their paths (D-043). */
export const SPA_ROUTES = `function handler(event) {
  var r = event.request;
  var last = r.uri.split('/').pop();
  if (last.indexOf('.') === -1) r.uri = '/index.html';
  return r;
}`;

/**
 * Lens on AWS, one stack (D-039, D-042, D-043): CloudFront on one domain serves the UI from a private
 * S3 bucket and /api from an API Gateway HTTP API in front of the unchanged Nest app on Lambda, with one
 * DynamoDB table. Nothing runs, and nearly nothing is charged, while nobody uses Lens (D-041).
 */
export class LensStack extends cdk.Stack {
  constructor(scope: Construct, id: string, props: LensStackProps) {
    super(scope, id, props);
    const s = props.settings;
    const url = `https://${s.domain}`;

    cdk.Tags.of(this).add('app', s.tag);
    if (s.permissionsBoundary) {
      iam.PermissionsBoundary.of(this).apply(iam.ManagedPolicy.fromManagedPolicyName(this, 'Boundary', s.permissionsBoundary));
    }

    // The table exists before the stack (D-051): the first deploy adopts it (--import-existing-resources),
    // and deleting the stack keeps it.
    const table = new dynamodb.Table(this, 'Table', {
      tableName: s.name,
      partitionKey: { name: 'pk', type: dynamodb.AttributeType.STRING },
      sortKey: { name: 'sk', type: dynamodb.AttributeType.STRING },
      billingMode: dynamodb.BillingMode.PROVISIONED,
      readCapacity: s.tableCapacity,
      writeCapacity: s.tableCapacity,
      timeToLiveAttribute: 'expires',
      deletionProtection: true,
      removalPolicy: cdk.RemovalPolicy.RETAIN,
    });

    const logGroup = new logs.LogGroup(this, 'ApiLogs', {
      logGroupName: `/aws/lambda/${s.name}-api`,
      retention: logs.RetentionDays.ONE_MONTH,
      removalPolicy: cdk.RemovalPolicy.DESTROY,
    });

    // The same Nest app as on localhost, behind the Lambda Web Adapter: no adapter code (D-039).
    const fn = new lambda.Function(this, 'Api', {
      functionName: `${s.name}-api`,
      runtime: lambda.Runtime.NODEJS_26_X,
      architecture: lambda.Architecture.ARM_64,
      handler: 'run.sh',
      code: lambda.Code.fromAsset(props.apiDir),
      memorySize: 1024,
      timeout: cdk.Duration.seconds(29),
      logGroup,
      layers: [
        lambda.LayerVersion.fromLayerVersionArn(
          this,
          'WebAdapter',
          `arn:aws:lambda:${this.region}:753240598075:layer:LambdaAdapterLayerArm64:${s.adapterLayerVersion}`,
        ),
      ],
      environment: {
        AWS_LAMBDA_EXEC_WRAPPER: '/opt/bootstrap',
        AWS_LWA_PORT: '8080',
        PORT: '8080',
        HOST: '127.0.0.1',
        NODE_OPTIONS: '--enable-source-maps',
        // Hosted Lens always signs people in and keeps sessions in DynamoDB (D-044, D-051).
        LENS_AUTH: 'github',
        LENS_STORE: 'dynamodb',
        LENS_TABLE: table.tableName,
        LENS_URL: url,
        FRONTEND_ORIGINS: url,
        LENS_ALLOWED_USERS: s.allowedUsers,
        LENS_SSM_PREFIX: s.ssmPrefix,
        GITHUB_APP_ID: s.githubAppId,
        GITHUB_APP_SLUG: s.githubAppSlug,
        GITHUB_CLIENT_ID: s.githubClientId,
      },
    });
    table.grantReadWriteData(fn);
    // The secrets: SecureStrings under the prefix, with the AWS-managed key, read once at cold start.
    fn.addToRolePolicy(
      new iam.PolicyStatement({
        actions: ['ssm:GetParametersByPath'],
        resources: [this.formatArn({ service: 'ssm', resource: 'parameter', resourceName: s.ssmPrefix.replace(/^\//, '') })],
      }),
    );

    const api = new apigw.HttpApi(this, 'Http', {
      apiName: `${s.name}-api`,
      defaultIntegration: new integrations.HttpLambdaIntegration('Nest', fn),
    });
    // A ceiling on what anyone can make Lens spend.
    const stage = api.defaultStage!.node.defaultChild as apigw.CfnStage;
    stage.defaultRouteSettings = { throttlingBurstLimit: 50, throttlingRateLimit: 20 };

    const ui = new s3.Bucket(this, 'Ui', {
      blockPublicAccess: s3.BlockPublicAccess.BLOCK_ALL,
      encryption: s3.BucketEncryption.S3_MANAGED,
      enforceSSL: true,
    });

    const spa = new cloudfront.Function(this, 'SpaRoutes', {
      functionName: `${s.name}-spa-routes`,
      runtime: cloudfront.FunctionRuntime.JS_2_0,
      code: cloudfront.FunctionCode.fromInline(SPA_ROUTES),
    });

    const site = new cloudfront.Distribution(this, 'Site', {
      comment: `Lens (${s.name})`,
      domainNames: [s.domain],
      certificate: acm.Certificate.fromCertificateArn(this, 'Certificate', s.certificateArn),
      minimumProtocolVersion: cloudfront.SecurityPolicyProtocol.TLS_V1_2_2021,
      httpVersion: cloudfront.HttpVersion.HTTP2_AND_3,
      priceClass: cloudfront.PriceClass.PRICE_CLASS_100,
      defaultRootObject: 'index.html',
      defaultBehavior: {
        origin: origins.S3BucketOrigin.withOriginAccessControl(ui),
        viewerProtocolPolicy: cloudfront.ViewerProtocolPolicy.REDIRECT_TO_HTTPS,
        cachePolicy: cloudfront.CachePolicy.CACHING_OPTIMIZED,
        responseHeadersPolicy: cloudfront.ResponseHeadersPolicy.SECURITY_HEADERS,
        functionAssociations: [{ function: spa, eventType: cloudfront.FunctionEventType.VIEWER_REQUEST }],
      },
      additionalBehaviors: {
        '/api/*': {
          origin: new origins.HttpOrigin(`${api.apiId}.execute-api.${this.region}.amazonaws.com`, {
            protocolPolicy: cloudfront.OriginProtocolPolicy.HTTPS_ONLY,
          }),
          viewerProtocolPolicy: cloudfront.ViewerProtocolPolicy.HTTPS_ONLY,
          allowedMethods: cloudfront.AllowedMethods.ALLOW_ALL,
          cachePolicy: cloudfront.CachePolicy.CACHING_DISABLED,
          originRequestPolicy: cloudfront.OriginRequestPolicy.ALL_VIEWER_EXCEPT_HOST_HEADER,
          responseHeadersPolicy: cloudfront.ResponseHeadersPolicy.SECURITY_HEADERS,
        },
      },
    });

    // The UI is copied on every deploy; index.html is never cached stale.
    new s3deploy.BucketDeployment(this, 'UiFiles', {
      sources: [s3deploy.Source.asset(props.webDir)],
      destinationBucket: ui,
      distribution: site,
      distributionPaths: ['/*'],
      cacheControl: [s3deploy.CacheControl.noCache()],
      memoryLimit: 256,
    });

    new cdk.CfnOutput(this, 'SiteUrl', { value: url });
    new cdk.CfnOutput(this, 'CloudFrontDomain', {
      value: site.distributionDomainName,
      description: `Point ${s.domain} here with a CNAME record at your DNS provider`,
    });
  }
}
