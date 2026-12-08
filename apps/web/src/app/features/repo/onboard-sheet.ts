import { ChangeDetectionStrategy, Component, ElementRef, inject, input, output, signal, viewChild } from '@angular/core';
import { ApiService, UiError, toUiError } from '../../core/api.service';
import { OnboardingPreview, ProposalPr } from '../../core/models';
import { DiffFiles } from '../../shared/diff-files';
import { ErrorNote } from '../../shared/error-note';

/**
 * Onboard (M7, D-034, D-048): Lens drafts LENS.md from the repository's own files and adds its section to the
 * agent docs. The person sees what was inferred and the exact files, and the pull request opens only on their click.
 * The same sheet offers a Lens release's refresh of its own words on an onboarded repository.
 * A slide-over: the repository stays in view, and the native modal <dialog> traps focus.
 */
@Component({
  selector: 'app-onboard-sheet',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [DiffFiles, ErrorNote],
  template: `
    <dialog #dialog class="sheet wide" [class.closing]="closing()" (click)="onBackdrop($event)" (cancel)="onCancel($event)" aria-labelledby="ob-title">
      <div class="sheet-panel">
        <div class="sheet-head">
          <h2 id="ob-title">{{ preview()?.kind === 'refresh' ? 'Update Lens’s words in ' : 'Onboard ' }}{{ repoName() }}</h2>
          <button class="btn btn-ghost" (click)="close()" [disabled]="busy()">Close</button>
        </div>

        @if (pr(); as p) {
          <div class="sheet-body">
            <div class="callout mint"><b>Pull request #{{ p.number }} is open.</b> The GitHub App opened it on <span class="mono">{{ p.branch }}</span>. Review LENS.md there and change anything that is not right; nothing changes until it is merged.</div>
            <ul class="files">@for (f of p.files; track f) { <li class="mono">{{ f }}</li> }</ul>
          </div>
          <div class="sheet-foot">
            <button class="btn btn-light" (click)="close()">Close</button>
            <a class="btn btn-cta" [href]="p.url" target="_blank" rel="noopener">Open pull request on GitHub</a>
          </div>
        } @else {
          <div class="sheet-body">
            @if (loading()) {
              <div class="skeleton" style="height: 16px; width: 55%"></div>
              <div class="skeleton" style="height: 120px; margin-top: 16px"></div>
              <div class="skeleton" style="height: 240px; margin-top: 16px"></div>
            } @else if (preview(); as pv) {
              <p class="lead-in"><span class="gate-tag">✓ Human gate</span>
                @if (pv.kind === 'onboard') { Lens drafted LENS.md from the files it found. Nothing changes until you merge the pull request, and you can edit it there. }
                @else { A newer Lens has new words for agents. Only Lens’s own words change; the declaration stays as it is. }
              </p>
              @if (pv.kind === 'onboard') {
                <h3 class="sub">What Lens found</h3>
                @if (pv.collections.length) {
                  <ul class="rows found">
                    @for (c of pv.collections; track c.id) {
                      <li>
                        <div class="row1"><b>{{ c.label }}</b><span class="small muted"><span class="num">{{ c.count }}</span> files</span></div>
                        <div class="small mono">{{ c.match }}</div>
                        <div class="small muted">Fields: {{ c.fields.join(', ') }}@if (c.index) { · index <span class="mono">{{ c.index }}</span> }</div>
                      </li>
                    }
                  </ul>
                } @else {
                  <p class="small muted">No files of one kind (three or more sharing a numbered name or a folder pattern), so every file becomes a single document.</p>
                }
                <p class="small">@if (pv.documents) { <span class="num">{{ pv.documents }}</span> {{ pv.documents === 1 ? 'document entry' : 'document entries' }} cover the rest. }Every Markdown file is declared, so nothing shows as undeclared.</p>
              }
              <h3 class="sub">The pull request</h3>
              <ul class="small summary">@for (s of pv.summary; track s) { <li>{{ s }}</li> }</ul>
              <app-diff-files [files]="pv.files" />
            }
            @if (error(); as err) { <div class="gap"><app-error-note [error]="err" [retryLabel]="preview() ? null : 'Try again'" (retry)="load()" /></div> }
          </div>
          <div class="sheet-foot">
            <button class="btn btn-light" (click)="close()" [disabled]="busy()">Cancel</button>
            <button class="btn btn-cta" (click)="submit()" [disabled]="busy() || !preview()">
              @if (busy()) { <span class="spinner"></span> Opening pull request } @else { Open pull request }
            </button>
          </div>
        }
      </div>
    </dialog>`,
  styles: `
    .sheet.wide { width: min(960px, 100vw); }
    .lead-in { margin: 0 0 16px; font-size: var(--text-sm); color: var(--ink); }
    .sub { margin: 24px 0 8px; font-size: var(--text-md); }
    .found li { display: flex; flex-direction: column; gap: 4px; }
    .row1 { display: flex; justify-content: space-between; gap: 12px; }
    .num { font-variant-numeric: tabular-nums; font-weight: 600; color: var(--ink); }
    .summary { margin: 0; padding-left: 20px; }
    .files { list-style: none; padding: 0; margin: 16px 0 0; font-size: var(--text-sm); display: flex; flex-direction: column; gap: 4px; }
    .gap { margin-top: 16px; }
  `,
})
export class OnboardSheet {
  private readonly api = inject(ApiService);
  readonly repo = input.required<string>();
  readonly created = output<ProposalPr>();

  private readonly dialog = viewChild.required<ElementRef<HTMLDialogElement>>('dialog');
  protected readonly preview = signal<OnboardingPreview | null>(null);
  protected readonly loading = signal(false);
  protected readonly busy = signal(false);
  protected readonly closing = signal(false);
  protected readonly error = signal<UiError | null>(null);
  protected readonly pr = signal<ProposalPr | null>(null);
  private returnFocus: HTMLElement | null = null;

  protected repoName() {
    return this.repo().split('/').pop();
  }

  open(returnFocus?: HTMLElement | null) {
    this.returnFocus = returnFocus ?? null;
    this.pr.set(null);
    this.closing.set(false);
    this.dialog().nativeElement.showModal();
    void this.load();
  }

  protected async load() {
    this.loading.set(true);
    this.error.set(null);
    this.preview.set(null);
    try {
      this.preview.set(await this.api.onboardingPreview(this.repo()));
    } catch (e) {
      this.error.set(toUiError(e, 'the onboarding draft'));
    } finally {
      this.loading.set(false);
    }
  }

  protected async submit() {
    this.busy.set(true);
    this.error.set(null);
    try {
      const pr = await this.api.onboard(this.repo());
      this.pr.set(pr);
      this.created.emit(pr);
    } catch (e) {
      this.error.set(toUiError(e, 'the pull request'));
    } finally {
      this.busy.set(false);
    }
  }

  /** Exit animation (ease-in, 150ms); Escape is never blocked by it. */
  close() {
    if (this.busy()) return;
    const el = this.dialog().nativeElement;
    if (!el.open) return;
    this.closing.set(true);
    const done = () => {
      el.close();
      this.closing.set(false);
      this.returnFocus?.focus();
    };
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) done();
    else setTimeout(done, 150);
  }

  protected onCancel(e: Event) {
    e.preventDefault();
    this.close();
  }

  protected onBackdrop(e: MouseEvent) {
    if (e.target === this.dialog().nativeElement) this.close();
  }
}
