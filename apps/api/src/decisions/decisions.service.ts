import { BadRequestException, ConflictException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { GhRepo, GithubService } from '../github/github.service.js';
import { compareIds, DECISION_FILE, parseDecision } from './decision-parser.js';
import { KNOWN_STATUSES, ScanResult } from './decision.model.js';
import { OpenPr, PendingStatusChange, pendingStatusChanges, setFrontMatterStatus, setIndexStatus, statusBranch } from './status-change.js';
import { codeSpan, inertText } from '../github/safe-text.js';

interface TreeEntry { path: string; type: string }
interface BlobTree { repository: { object: { entries: { name: string; path: string; object: { text: string | null } | null }[] } | null } }

const CACHE_MS = 60_000;

@Injectable()
export class DecisionsService {
  private cache = new Map<string, { at: number; result: ScanResult }>();

  constructor(private readonly gh: GithubService) {}

  /** @param full "owner/repo", already checked against the allowed owners by the controller. */
  async scan(full: string, fresh = false): Promise<ScanResult> {
    const hit = this.cache.get(full.toLowerCase());
    if (!fresh && hit && Date.now() - hit.at < CACHE_MS) return hit.result;
    const result = await this.doScan(full);
    this.cache.set(full.toLowerCase(), { at: Date.now(), result });
    return result;
  }

  private async doScan(full: string): Promise<ScanResult> {
    const appRepos = await this.gh.appRepos();
    if (this.gh.appConfigured && !appRepos.has(full.toLowerCase())) return { state: 'no-access', repo: full, installUrl: this.gh.installUrl };
    const repo = await this.gh.request<GhRepo>(`/repos/${full}`);
    const branch = repo.default_branch;
    let paths: string[] = [];
    let allPaths = new Set<string>();
    try {
      const tree = await this.gh.request<{ tree: TreeEntry[] }>(`/repos/${full}/git/trees/${encodeURIComponent(branch)}?recursive=1`);
      allPaths = new Set(tree.tree.map((e) => e.path));
      paths = tree.tree.filter((e) => e.type === 'blob' && DECISION_FILE.test(e.path) && !e.path.includes('node_modules/')).map((e) => e.path);
    } catch {
      return { state: 'empty', repo: full, branch }; // empty repository has no tree
    }
    const dirs = [...new Set(paths.map((p) => p.slice(0, p.lastIndexOf('/'))))];
    if (!dirs.length) return { state: 'empty', repo: full, branch };

    const [owner, name] = full.split('/');
    const sources = [];
    const decisions = [];
    for (const dir of dirs) {
      const res = await this.gh.graphql<BlobTree>(
        `query($owner:String!,$name:String!,$expr:String!){repository(owner:$owner,name:$name){object(expression:$expr){... on Tree{entries{name path object{... on Blob{text}}}}}}}`,
        { owner, name, expr: `${branch}:${dir}` },
      );
      const entries = res.data.repository.object?.entries ?? [];
      let count = 0;
      for (const e of entries) {
        if (!DECISION_FILE.test(e.path) || e.object?.text == null) continue;
        decisions.push(parseDecision(e.path, e.object.text, `${repo.html_url}/blob/${branch}/${e.path}`));
        count++;
      }
      const parent = dir.includes('/') ? dir.slice(0, dir.lastIndexOf('/')) : '';
      const indexPath = `${parent ? parent + '/' : ''}DECISIONS.md`;
      sources.push({ dir, indexPath: allPaths.has(indexPath) ? indexPath : null, count });
    }
    decisions.sort((a, b) => compareIds(a.id, b.id));
    const ids = new Set(decisions.map((d) => d.id));
    const pending = (await this.pendingChanges(full)).filter((p) => ids.has(p.id));
    return { state: 'ok', repo: full, branch, sources, decisions, pending, scannedAt: new Date().toISOString() };
  }

  /** Status changes waiting in open PRs, read from GitHub on every scan. A failure here never fails the scan. */
  private async pendingChanges(full: string): Promise<PendingStatusChange[]> {
    try {
      const prs = await this.gh.paginate<OpenPr>(`/repos/${full}/pulls?state=open`);
      return pendingStatusChanges(prs, full, KNOWN_STATUSES, this.gh.appLogin);
    } catch {
      return [];
    }
  }

  /** Opens a PR that changes only the decision's status. Authored by the GitHub App when installed. */
  async changeStatus(fullName: string, id: string, status: string) {
    if (!KNOWN_STATUSES.includes(status as never)) throw new BadRequestException(`Status must be one of ${KNOWN_STATUSES.join(', ')}`);
    const scan = await this.scan(fullName, true);
    if (scan.state === 'no-access') throw new ForbiddenException('The GitHub App is not installed on this repository');
    if (scan.state !== 'ok') throw new NotFoundException('No decision log in this repository');
    const d = scan.decisions.find((x) => x.id === id);
    if (!d) throw new NotFoundException(`${id} not found`);
    if (d.status === status) throw new ConflictException(`${id} is already ${status}`);
    if (d.supersededBy.length && status !== 'Superseded')
      throw new BadRequestException(`${id} is superseded by ${d.supersededBy.join(', ')}; its status must stay Superseded unless that link is removed`);

    const full = scan.repo;
    const appRepos = await this.gh.appRepos();
    const inst = appRepos.get(full.toLowerCase());
    const token = inst ? await this.gh.installationToken(inst) : undefined;
    const req = <T>(path: string, init?: RequestInit) => this.gh.request<T>(path, init, token);

    const head = await req<{ object: { sha: string } }>(`/repos/${full}/git/ref/heads/${encodeURIComponent(scan.branch)}`);
    const readText = async (path: string) => {
      const f = await req<{ content: string }>(`/repos/${full}/contents/${encodeURI(path)}?ref=${head.object.sha}`);
      return Buffer.from(f.content, 'base64').toString('utf8');
    };
    const files: { path: string; content: string }[] = [{ path: d.path, content: setFrontMatterStatus(await readText(d.path), status) }];
    const source = scan.sources.find((s) => d.path.startsWith(s.dir + '/'));
    if (source?.indexPath) {
      const idx = setIndexStatus(await readText(source.indexPath), d.id, d.status, status);
      if (idx) files.push({ path: source.indexPath, content: idx });
    }

    const baseCommit = await req<{ tree: { sha: string } }>(`/repos/${full}/git/commits/${head.object.sha}`);
    const tree = await req<{ sha: string }>(`/repos/${full}/git/trees`, {
      method: 'POST',
      body: JSON.stringify({ base_tree: baseCommit.tree.sha, tree: files.map((f) => ({ path: f.path, mode: '100644', type: 'blob', content: f.content })) }),
    });
    // d.title and d.status come from the repository's files: untrusted, made inert before reaching GitHub (D-017).
    const fromStatus = inertText(d.status, 30);
    const title = `${d.id}: status ${fromStatus} → ${status}`;
    const commit = await req<{ sha: string }>(`/repos/${full}/git/commits`, {
      method: 'POST',
      body: JSON.stringify({ message: `${title}\n\nStatus-only change requested from Decisions Lens.`, tree: tree.sha, parents: [head.object.sha] }),
    });
    const branch = statusBranch(d.id, status, Date.now().toString(36));
    await req(`/repos/${full}/git/refs`, { method: 'POST', body: JSON.stringify({ ref: `refs/heads/${branch}`, sha: commit.sha }) });
    const pr = await req<{ html_url: string; number: number }>(`/repos/${full}/pulls`, {
      method: 'POST',
      body: JSON.stringify({
        title,
        head: branch,
        base: scan.branch,
        body: [
          `Changes the status of **${d.id}** (${inertText(d.title)}) from ${codeSpan(fromStatus)} to ${codeSpan(status)}.`,
          '',
          'Only the status changes:',
          ...files.map((f) => `- ${codeSpan(f.path)}`),
          '',
          '_Opened by Decisions Lens. Merge it to apply the change._',
        ].join('\n'),
      }),
    });
    this.cache.delete(full.toLowerCase());
    return { url: pr.html_url, number: pr.number, branch, files: files.map((f) => f.path), asApp: !!token };
  }
}
