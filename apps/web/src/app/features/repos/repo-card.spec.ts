import { RepoCard, RepoFacts } from '../../core/models';
import { cardState } from './repo-card';

const facts = (over: Partial<RepoFacts> = {}): RepoFacts => ({
  owner: 'acme', name: 'x', fullName: 'acme/x', description: null, private: false, defaultBranch: 'main', pushedAt: '2026-12-01T00:00:00Z',
  url: 'https://github.com/acme/x', markdownCount: 3, onboarded: false, valid: false, problems: [], truncated: false, agentDocs: [], empty: false, lensOutdated: false, ...over,
});
const card = (repo: RepoFacts | null, access = true): RepoCard => ({ access, installUrl: null, repo, project: null, widgets: [] });
const yes = { appAccess: true };

describe('cardState (D-048)', () => {
  it('names what a repository is, from the facts alone', () => {
    expect(cardState(yes, { loading: false, data: card(facts({ onboarded: true, valid: true })) })).toBe('lens');
    expect(cardState(yes, { loading: false, data: card(facts({ onboarded: true, valid: false })) })).toBe('invalid');
    expect(cardState(yes, { loading: false, data: card(facts({ agentDocs: ['AGENTS.md'] })) })).toBe('ready');
    expect(cardState(yes, { loading: false, data: card(facts({ agentDocs: ['.cursor/rules/'] })) })).toBe('ready');
    expect(cardState(yes, { loading: false, data: card(facts()) })).toBe('no-agents');
    expect(cardState(yes, { loading: false, data: card(facts({ empty: true, markdownCount: 0 })) })).toBe('empty');
  });

  it('tells loading, failure and no access apart', () => {
    expect(cardState({ appAccess: false }, { loading: false })).toBe('no-access');
    expect(cardState(yes, { loading: true })).toBe('loading');
    expect(cardState(yes, { loading: false, error: { message: 'x', details: 'y' } })).toBe('error');
    expect(cardState(yes, { loading: false, data: card(null, false) })).toBe('no-access');
  });
});
