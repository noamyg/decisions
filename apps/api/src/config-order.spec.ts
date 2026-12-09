import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

// Regression: in Lambda, config.ts read the environment before hosted-settings.ts had copied the SSM
// secrets into it, because main.ts imported them as siblings and ES modules don't make a sibling wait
// for another's top-level await. config.ts must import hosted-settings itself, before anything else.
// (Vitest's module runner awaits imports one by one, so only the source can show this.)
describe('config load order', () => {
  it('config.ts imports hosted-settings first', () => {
    const src = readFileSync(resolve(import.meta.dirname, 'config.ts'), 'utf8');
    const firstImport = src.split('\n').find((l) => l.startsWith('import '));
    expect(firstImport).toBe("import './hosted-settings.js';");
  });

  it('hosted-settings does not import config (that would be a cycle)', () => {
    const src = readFileSync(resolve(import.meta.dirname, 'hosted-settings.ts'), 'utf8');
    expect(src).not.toMatch(/from '\.\/config\.js'|import '\.\/config\.js'/);
  });
});
