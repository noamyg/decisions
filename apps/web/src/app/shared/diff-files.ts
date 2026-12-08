import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { DiffLine, diffLines, diffStats } from '../core/diff';

/** The exact files of a planned commit, each as a line diff (D-036): what Propose changes and Onboard show before a PR. */
@Component({
  selector: 'app-diff-files',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @for (d of diffs(); track d.path) {
      <section class="diff" [attr.aria-label]="'Changes to ' + d.path">
        <div class="file"><span class="mono">{{ d.path }}</span><span class="tag">{{ d.state === 'new' ? 'New file' : d.state === 'deleted' ? 'Deleted' : '' }}</span><span class="stats mono"><span class="plus">+{{ d.stats.add }}</span> <span class="minus">−{{ d.stats.del }}</span></span></div>
        <div class="lines mono">
          @for (l of d.lines; track $index) {
            @if (l.kind === 'gap') { <div class="ln gap">⋯ {{ l.text }}</div> }
            @else { <div class="ln" [class]="'ln ' + l.kind"><span class="no">{{ l.kind === 'add' ? '' : l.a }}</span><span class="no">{{ l.kind === 'del' ? '' : l.b }}</span><span class="sg" aria-hidden="true">{{ l.kind === 'add' ? '+' : l.kind === 'del' ? '−' : ' ' }}</span><span class="sr-only">{{ l.kind === 'add' ? 'added' : l.kind === 'del' ? 'removed' : '' }}</span><span class="tx">{{ l.text }}</span></div> }
          }
        </div>
      </section>
    }`,
  styles: `
    :host { display: block; }
    .diff { margin-top: 16px; border: var(--line); border-radius: var(--radius-sm); background: var(--white); overflow: hidden; font-size: var(--text-sm); }
    .diff .file, .diff .ln.gap, .ln .no { font-size: var(--text-xs); }
    .file { display: flex; align-items: center; gap: 8px; padding: 8px 12px; border-bottom: 1px solid var(--hairline); background: var(--paper); word-break: break-all; }
    .file .tag { color: var(--muted); }
    .stats { margin-left: auto; white-space: nowrap; }
    .plus { color: var(--ok); } .minus { color: var(--danger); }
    .lines { max-height: 50vh; overflow: auto; }
    .ln { display: grid; grid-template-columns: 48px 48px 16px 1fr; padding: 1px 12px 1px 0; white-space: pre-wrap; word-break: break-word; }
    .ln .no { color: var(--muted); text-align: right; padding-right: 8px; user-select: none; }
    .ln.add { background: var(--ok-soft); }
    .ln.del { background: var(--danger-soft); }
    .ln.add .sg, .ln.add .tx { color: var(--ok); }
    .ln.del .sg, .ln.del .tx { color: var(--danger); }
    .ln.gap { display: block; padding: 4px 12px; color: var(--muted); background: var(--paper); }
    @media (max-width: 767.98px) {
      .ln { grid-template-columns: 0 32px 16px 1fr; }
      .ln .no:first-child { visibility: hidden; }
    }
  `,
})
export class DiffFiles {
  readonly files = input.required<{ path: string; before: string | null; after: string | null }[]>();

  protected readonly diffs = computed(() =>
    this.files().map((f) => {
      const lines: DiffLine[] = diffLines(f.before ?? '', f.after ?? '');
      return { path: f.path, state: f.before === null ? 'new' : f.after === null ? 'deleted' : 'changed', lines, stats: diffStats(lines) };
    }),
  );
}
