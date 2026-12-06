import { ChangeDetectionStrategy, Component } from '@angular/core';

@Component({
  selector: 'app-logo',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <svg viewBox="0 0 32 32" width="24" height="24" aria-hidden="true">
      <rect width="32" height="32" rx="7" fill="#5e6ad2" />
      <path d="M10 9h5.5a7 7 0 0 1 0 14H10z" fill="none" stroke="#fff" stroke-width="2.6" stroke-linejoin="round" />
    </svg>
    <span class="word">Decisions Lens</span>`,
  styles: `
    :host { display: inline-flex; align-items: center; gap: 8px; }
    .word { font-weight: 600; font-size: var(--fs-body); }
  `,
})
export class Logo {}
