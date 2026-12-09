import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import cdk from 'aws-cdk-lib';
import { LensStack } from '../lib/lens-stack.ts';
import { loadSettings, readEnvFile } from '../lib/settings.ts';

const infra = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const settings = loadSettings(readEnvFile(resolve(infra, '.env'), process.env));

const app = new cdk.App();
new LensStack(app, 'Lens', {
  stackName: settings.name,
  env: { account: settings.account, region: settings.region },
  // This installation's own bootstrap (D-032): its qualifier, roles and staging bucket.
  synthesizer: new cdk.DefaultStackSynthesizer({ qualifier: settings.qualifier }),
  terminationProtection: true,
  settings,
  apiDir: resolve(infra, 'build/api'),
  webDir: resolve(infra, '../apps/web/dist/web/browser'),
});
