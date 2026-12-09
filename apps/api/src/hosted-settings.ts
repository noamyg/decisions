/**
 * Hosted Lens keeps its secrets in SSM Parameter Store (D-039, D-041). When LENS_SSM_PREFIX is set, they are
 * read once at cold start, before config.ts reads the environment. main.ts imports this module first.
 */
import { applySettings, readSsmSettings } from './auth/ssm-settings.js';

const prefix = process.env.LENS_SSM_PREFIX;
if (prefix) {
  const region = process.env.AWS_REGION ?? process.env.AWS_DEFAULT_REGION;
  if (!region) throw new Error('LENS_SSM_PREFIX is set but AWS_REGION is not');
  applySettings(await readSsmSettings({ prefix, region }));
}
