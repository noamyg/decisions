import { NAME } from './params.js';

describe('route parameter patterns', () => {
  it('accepts real owner and repository names', () => {
    for (const n of ['noamyg', 'sdlc-experts', 'decisions', 'my.repo', '.github', 'a_b-c.d']) expect(NAME.test(n)).toBe(true);
  });

  // Regression: "." and ".." passed the name check and would have been resolved as path segments in the GitHub URL.
  it('refuses dot-only names and path characters', () => {
    for (const n of ['.', '..', '...', '', 'a/b', 'a b', '%2e%2e', 'a?b', 'a#b']) expect(NAME.test(n)).toBe(false);
  });

});
