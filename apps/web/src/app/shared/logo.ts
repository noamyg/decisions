import { ChangeDetectionStrategy, Component } from '@angular/core';

@Component({
  selector: 'app-logo',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <svg viewBox="0 0 32 32" width="30" height="30" aria-hidden="true">
      <defs><linearGradient id="lg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#8b5cf6"/><stop offset="1" stop-color="#22d3ee"/></linearGradient></defs>
      <rect width="32" height="32" rx="9" fill="#11131c" stroke="rgba(255,255,255,.1)"/>
      <path d="M9 9h6.5a7 7 0 0 1 0 14H9z" fill="none" stroke="url(#lg)" stroke-width="3" stroke-linejoin="round"/>
      <circle cx="22.5" cy="16" r="2.6" fill="#22d3ee"><animate attributeName="opacity" values="1;.35;1" dur="3s" repeatCount="indefinite"/></circle>
    </svg>
    <span class="word">Decisions<span class="lens">Lens</span></span>`,
  styles: `
    :host { display: inline-flex; align-items: center; gap: 10px; }
    .word { font-weight: 750; letter-spacing: -.02em; font-size: 16px; }
    .lens { margin-left: 4px; font-weight: 500; color: var(--text-2); }
  `,
})
export class Logo {}
