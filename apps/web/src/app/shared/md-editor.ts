import { ChangeDetectionStrategy, Component, DestroyRef, ElementRef, afterNextRender, inject, input, output, signal, viewChild } from '@angular/core';
import type { EditorView } from '@codemirror/view';

/**
 * The Markdown editor of "Propose changes" (D-036): CodeMirror 6 on the Markdown source itself, so the PR diff
 * shows only what the person changed. Loaded on first use, so the rest of Lens stays small.
 * Colours and fonts come from design tokens (var(--…)); nothing is hard-coded.
 */
@Component({
  selector: 'app-md-editor',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="tools" role="toolbar" [attr.aria-label]="'Formatting for ' + label()">
      <button type="button" class="btn btn-ghost btn-sm" (click)="wrap('**')" [disabled]="!ready()"><b>Bold</b></button>
      <button type="button" class="btn btn-ghost btn-sm" (click)="linePrefix('## ')" [disabled]="!ready()">Heading</button>
      <button type="button" class="btn btn-ghost btn-sm" (click)="linePrefix('- ')" [disabled]="!ready()">List</button>
      <button type="button" class="btn btn-ghost btn-sm" (click)="link()" [disabled]="!ready()">Link</button>
      <span class="hint small">Markdown · <span class="keys"><span class="kbd">Ctrl</span>+<span class="kbd">Z</span></span> undo</span>
    </div>
    <div #host class="host" [class.loading]="!ready()"></div>`,
  styles: `
    :host { display: flex; flex-direction: column; min-height: 0; border: var(--line); border-radius: var(--radius-sm); background: var(--white); overflow: hidden; }
    .tools { display: flex; align-items: center; gap: 4px; flex-wrap: wrap; padding: 4px 8px; border-bottom: 1px solid var(--hairline); background: var(--paper); }
    .hint { margin-left: auto; display: inline-flex; align-items: center; gap: 6px; white-space: nowrap; color: var(--muted); }
    .keys { display: inline-flex; align-items: center; gap: 4px; }
    .host { flex: 1; min-height: 240px; overflow: auto; }
    .host.loading { background: var(--paper-deep); }
  `,
})
export class MdEditor {
  readonly value = input.required<string>();
  readonly label = input('the text');
  readonly valueChange = output<string>();

  private readonly host = viewChild.required<ElementRef<HTMLElement>>('host');
  protected readonly ready = signal(false);
  private view: EditorView | null = null;

  constructor() {
    const destroyRef = inject(DestroyRef);
    afterNextRender(() => void this.mount());
    destroyRef.onDestroy(() => this.view?.destroy());
  }

  private async mount() {
    const [{ EditorView, keymap, lineNumbers, highlightActiveLine, drawSelection }, { EditorState }, { markdown }, { defaultKeymap, history, historyKeymap, indentWithTab }] = await Promise.all([
      import('@codemirror/view'),
      import('@codemirror/state'),
      import('@codemirror/lang-markdown'),
      import('@codemirror/commands'),
    ]);
    const theme = EditorView.theme({
      '&': { height: '100%', color: 'var(--ink)', backgroundColor: 'var(--white)', fontSize: 'var(--text-sm)' },
      '&.cm-focused': { outline: 'none' },
      '.cm-scroller': { fontFamily: 'var(--mono)', lineHeight: '1.6' },
      '.cm-content': { padding: '12px 0', caretColor: 'var(--ink)' },
      '.cm-gutters': { backgroundColor: 'var(--paper)', color: 'var(--muted)', borderRight: '1px solid var(--hairline)' },
      '.cm-activeLine': { backgroundColor: 'var(--lilac-wash)' },
      '.cm-selectionBackground, &.cm-focused .cm-selectionBackground': { backgroundColor: 'var(--lilac-soft)' },
    });
    this.view = new EditorView({
      parent: this.host().nativeElement,
      state: EditorState.create({
        doc: this.value(),
        extensions: [
          lineNumbers(),
          history(),
          drawSelection(),
          highlightActiveLine(),
          EditorView.lineWrapping,
          markdown(),
          keymap.of([...defaultKeymap, ...historyKeymap, indentWithTab]),
          theme,
          EditorView.contentAttributes.of({ 'aria-label': `Edit ${this.label()}`, spellcheck: 'true' }),
          EditorView.updateListener.of((u) => {
            if (u.docChanged) this.valueChange.emit(u.state.doc.toString());
          }),
        ],
      }),
    });
    this.ready.set(true);
  }

  focus() {
    this.view?.focus();
  }

  protected wrap(mark: string) {
    const v = this.view;
    if (!v) return;
    const { from, to } = v.state.selection.main;
    const text = v.state.sliceDoc(from, to) || 'text';
    v.dispatch({ changes: { from, to, insert: `${mark}${text}${mark}` }, selection: { anchor: from + mark.length, head: from + mark.length + text.length } });
    v.focus();
  }

  protected linePrefix(prefix: string) {
    const v = this.view;
    if (!v) return;
    const line = v.state.doc.lineAt(v.state.selection.main.from);
    if (line.text.startsWith(prefix)) v.dispatch({ changes: { from: line.from, to: line.from + prefix.length, insert: '' } });
    else v.dispatch({ changes: { from: line.from, insert: prefix } });
    v.focus();
  }

  protected link() {
    const v = this.view;
    if (!v) return;
    const { from, to } = v.state.selection.main;
    const text = v.state.sliceDoc(from, to) || 'link text';
    const insert = `[${text}](url)`;
    v.dispatch({ changes: { from, to, insert }, selection: { anchor: from + text.length + 3, head: from + text.length + 6 } });
    v.focus();
  }
}
