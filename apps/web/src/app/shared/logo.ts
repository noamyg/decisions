import { ChangeDetectionStrategy, Component } from '@angular/core';

/** The SDLC Experts mark (an S-shaped branch between two commits, from sdlc-experts/site) and the product name. */
@Component({
  selector: 'app-logo',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <svg viewBox="0 0 64 64" width="32" height="32" aria-hidden="true">
      <rect x="7" y="7" width="54" height="54" rx="14" fill="#17151F" />
      <rect x="3" y="3" width="54" height="54" rx="14" fill="#3355FF" stroke="#17151F" stroke-width="4" />
      <path d="M42 15.5 C 17 10, 12 28.5, 30 30.5 C 48 32.5, 43 50.5, 18 44.5" fill="none" stroke="#FFFFFF" stroke-width="6" stroke-linecap="round" />
      <circle cx="42" cy="15.5" r="4.6" fill="#9EF0C8" stroke="#17151F" stroke-width="2.6" />
      <circle cx="18" cy="44.5" r="4.6" fill="#9EF0C8" stroke="#17151F" stroke-width="2.6" />
    </svg>
    <span class="word">Decisions Lens</span>`,
  styles: `
    :host { display: inline-flex; align-items: center; gap: 10px; }
    .word { font-family: var(--display); font-weight: 800; font-size: 1.35rem; letter-spacing: -0.03em; }
  `,
})
export class Logo {}
