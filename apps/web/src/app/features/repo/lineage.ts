import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Decision } from '../../core/models';
import { statusMeta } from '../../core/status';

interface Node { id: string; title: string; status: string; color: string; current: boolean; missing: boolean }

/** The supersede chain around a decision: what it replaced (left) → it → what replaced it (right). */
@Component({
  selector: 'app-lineage',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink],
  template: `
    @if (columns().length > 1) {
      <div class="lineage" role="group" aria-label="Supersede chain">
        @for (col of columns(); track $index; let last = $last) {
          <div class="col">
            @for (n of col; track n.id) {
              @if (n.current || n.missing) {
                <div class="node" [class.current]="n.current" [class.missing]="n.missing" [style.--c]="n.color">
                  <span class="mono">{{ n.id }}</span><span class="nt">{{ n.missing ? 'not in this log' : n.title }}</span>
                </div>
              } @else {
                <a class="node" [routerLink]="['/r/' + repo(), n.id]" [style.--c]="n.color" [attr.title]="n.status">
                  <span class="mono">{{ n.id }}</span><span class="nt">{{ n.title }}</span>
                </a>
              }
            }
          </div>
          @if (!last) {
            <svg class="arrow" viewBox="0 0 24 12" aria-hidden="true"><path d="M0 6h20M15 1l5 5-5 5" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" /></svg>
          }
        }
      </div>
    }`,
  styles: `
    .lineage { display: flex; align-items: center; gap: 4px 8px; flex-wrap: wrap; }
    .col { display: flex; flex-direction: column; gap: 8px; }
    .arrow { width: 24px; flex: none; color: var(--muted); }
    .node {
      display: flex; flex-direction: column; gap: 2px; width: 184px; padding: 8px 12px; border-radius: var(--radius-card);
      background: var(--paper-deep); border: 1px solid var(--hairline); border-left: 2px solid var(--c);
      transition: background-color var(--t-1) var(--ease-out);
    }
    a.node:hover { background: var(--white); }
    .node .mono { font-size: var(--text-xs); color: var(--muted); }
    .nt { font-size: var(--text-xs); color: var(--muted); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    a.node .nt { color: var(--ink); }
    .current { background: var(--lilac-soft); border-color: var(--hairline); border-left-color: var(--c); }
    .current .nt { color: var(--ink); }
    .missing { border-style: dashed; }
  `,
})
export class Lineage {
  readonly decision = input.required<Decision>();
  readonly all = input.required<Decision[]>();
  readonly repo = input.required<string>();

  protected readonly columns = computed<Node[][]>(() => {
    const byId = new Map(this.all().map((d) => [d.id, d]));
    const node = (id: string, current = false): Node => {
      const d = byId.get(id);
      return { id, title: d?.title ?? '', status: d?.status ?? '?', color: statusMeta(d?.status ?? '?').color, current, missing: !d };
    };
    // Walk back (supersedes) and forward (superseded_by), one column per generation, guarding cycles.
    const seen = new Set([this.decision().id]);
    const back: Node[][] = [];
    let frontier = this.decision().supersedes;
    while (frontier.length && back.length < 4) {
      const ids = frontier.filter((id) => !seen.has(id));
      ids.forEach((id) => seen.add(id));
      if (!ids.length) break;
      back.unshift(ids.map((id) => node(id)));
      frontier = ids.flatMap((id) => byId.get(id)?.supersedes ?? []);
    }
    const fwd: Node[][] = [];
    frontier = this.decision().supersededBy;
    while (frontier.length && fwd.length < 4) {
      const ids = frontier.filter((id) => !seen.has(id));
      ids.forEach((id) => seen.add(id));
      if (!ids.length) break;
      fwd.push(ids.map((id) => node(id)));
      frontier = ids.flatMap((id) => byId.get(id)?.supersededBy ?? []);
    }
    return [...back, [node(this.decision().id, true)], ...fwd];
  });
}
