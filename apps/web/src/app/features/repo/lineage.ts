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
      <div class="lineage">
        @for (col of columns(); track $index; let last = $last) {
          <div class="col">
            @for (n of col; track n.id) {
              @if (n.current || n.missing) {
                <div class="node" [class.current]="n.current" [class.missing]="n.missing" [style.--c]="n.color">
                  <span class="mono">{{ n.id }}</span><span class="nt">{{ n.missing ? 'not in this log' : n.title }}</span>
                </div>
              } @else {
                <a class="node" [routerLink]="['/r', repo(), n.id]" [style.--c]="n.color" [attr.title]="n.status">
                  <span class="mono">{{ n.id }}</span><span class="nt">{{ n.title }}</span>
                </a>
              }
            }
          </div>
          @if (!last) {
            <svg class="arrow" viewBox="0 0 40 12" aria-hidden="true"><path d="M0 6h36M31 1l5 5-5 5" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" /></svg>
          }
        }
      </div>
    }`,
  styles: `
    .lineage { display: flex; align-items: center; gap: 4px; flex-wrap: wrap; row-gap: 8px; padding: 4px 2px 6px; }
    .col { display: flex; flex-direction: column; gap: 6px; }
    .arrow { width: 28px; flex: none; color: var(--text-3); }
    .node {
      display: flex; flex-direction: column; gap: 2px; width: 168px; padding: 9px 12px; border-radius: 12px;
      background: color-mix(in srgb, var(--c) 8%, rgba(255,255,255,.02)); border: 1px solid color-mix(in srgb, var(--c) 28%, transparent);
      transition: transform .3s var(--ease), border-color .3s;
    }
    a.node:hover { transform: translateY(-2px); border-color: var(--c); }
    .node .mono { color: var(--c); font-weight: 600; }
    .nt { font-size: 12px; color: var(--text-2); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .current { box-shadow: 0 0 0 1px var(--c), 0 10px 30px -10px var(--c); background: color-mix(in srgb, var(--c) 16%, transparent); }
    .current .nt { color: var(--text); }
    .missing { opacity: .55; border-style: dashed; }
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
