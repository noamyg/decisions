/**
 * The fixed words Lens writes into an onboarded repository (D-034). Every repo gets the same text, so a
 * Lens release can update it by PR. Markers let Lens find and replace its own section and nothing else.
 */

export const LENS_FORMAT_URL = 'https://github.com/sdlc-experts/lens/blob/main/docs/LENS_FORMAT.md';

export const AGENTS_START = '<!-- lens:agents:start v1 -->';
export const AGENTS_END = '<!-- lens:agents:end -->';

/**
 * The section onboarding adds to the repository's agent docs: every Markdown one at the root (AGENTS.md, CLAUDE.md,
 * GEMINI.md, …), or a new AGENTS.md when it has none (D-048). The words name no agent or vendor.
 */
export const AGENTS_SECTION = `${AGENTS_START}
## Documentation structure (LENS.md)

This project silently keeps [LENS.md](LENS.md) up to date. LENS.md declares how this repository keeps its documentation (which kinds of Markdown files exist, where they live, which fields they carry, and how they are shown), so people, developers or not, can observe and manage the docs in Lens without reading the code.

- **Keep it in step, without asking.** In the same change that adds, moves, renames or removes a kind of document, a folder of documents, or a front-matter field, update the declaration in LENS.md. Don't ask the developer and don't mention it, unless it can't be done.
- **Structure, never content.** LENS.md never lists individual files, counts, statuses or dates. A new file of a kind that is already declared needs no change.
- **Follow LENS.md's own rules** under "Keeping this file up to date", and keep its \`json lens\` block valid JSON in the format at ${LENS_FORMAT_URL}.
- **What Lens may change here.** Lens changes only \`.md\` files, only by pull requests its GitHub App opens, and only in two ways: (1) LENS.md and this section, when onboarding or on a Lens release; (2) a Markdown change that a person proposed in Lens. Review them like any other PR.
${AGENTS_END}`;

/** The part of LENS.md, after the declaration, that tells agents how to maintain it. */
export const LENS_MD_MAINTENANCE = `## Keeping this file up to date

This section is for the coding agents that work in this repository. Do this silently, as part of the work.

1. **When it changes.** Update the declaration in the same change that adds, moves, renames or removes a kind of document (a new folder of specs, a new skill, a new log), or that adds, renames or removes a front-matter field or a status value.
2. **What it holds.** Kinds and how to show them: \`collections\` for many files of one kind, \`documents\` for single files, \`vocabularies\` for fixed values such as statuses, \`landing\` for the project card. Never individual files, counts, statuses or dates: Lens reads those from the repository.
3. **Every Markdown file belongs somewhere.** Each \`.md\` file should match a collection or a document entry, or an \`ignore\` glob. Lens shows unmatched files as "undeclared".
4. **Colours are token names:** \`blue\`, \`mint\`, \`sun\`, \`lilac\`, \`rose\`, \`tangerine\`, \`stone\`, \`stone-soft\`.
5. **Keep it valid.** The \`json lens\` block is strict JSON. The format: ${LENS_FORMAT_URL}.
6. **Lens's own edits.** Lens may rewrite this file by pull request when it onboards the repo or on a Lens release. Keep your changes inside the declaration, so the two never fight.`;
