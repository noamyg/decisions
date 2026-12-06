import { Injectable, WritableSignal, inject, signal } from '@angular/core';
import { ApiService, UiError, toUiError } from './api.service';
import { ScanResult } from './models';

export interface ScanState {
  loading: boolean;
  result?: ScanResult;
  error?: UiError;
}

/** Caches scans per repo for the session, so moving between pages is instant. */
@Injectable({ providedIn: 'root' })
export class RepoStore {
  private readonly api = inject(ApiService);
  private readonly scans = new Map<string, WritableSignal<ScanState>>();

  /** The repo's scan, starting it on first use. */
  scan(repo: string) {
    let s = this.scans.get(repo);
    if (!s) {
      s = signal<ScanState>({ loading: true });
      this.scans.set(repo, s);
      this.load(repo, s, false);
    }
    return s.asReadonly();
  }

  /** Re-reads the repo from GitHub, keeping the current result on screen meanwhile. */
  refresh(repo: string) {
    const s = this.scans.get(repo);
    if (!s) return this.scan(repo);
    s.update((v) => ({ ...v, loading: true }));
    this.load(repo, s, true);
    return s.asReadonly();
  }

  private load(repo: string, s: WritableSignal<ScanState>, fresh: boolean) {
    this.api
      .scan(repo, fresh)
      .then((result) => s.set({ loading: false, result }))
      .catch((e) => s.set({ loading: false, error: toUiError(e, 'this repository') }));
  }
}

export interface PendingChange {
  from: string;
  to: string;
  url: string;
  number: number;
}

/** Status-change PRs opened in this session, so the detail view can show them until merged. */
@Injectable({ providedIn: 'root' })
export class PendingChanges {
  private readonly map = signal<Record<string, PendingChange>>({});
  readonly all = this.map.asReadonly();

  add(repo: string, id: string, change: PendingChange) {
    this.map.update((m) => ({ ...m, [`${repo}/${id}`]: change }));
  }

  get(repo: string, id: string): PendingChange | undefined {
    return this.map()[`${repo}/${id}`];
  }
}
