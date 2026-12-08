import { Injectable, WritableSignal, inject, signal } from '@angular/core';
import { ApiService, UiError, toUiError } from './api.service';
import { RepoCard, RepoTree } from './models';

export interface Loaded<T> {
  loading: boolean;
  data?: T;
  error?: UiError;
}

/** At most this many card requests at once, so a long repository list doesn't flood the API. */
const CARD_CONCURRENCY = 4;

/** Caches cards and trees per repository for the session, so moving between pages is instant. */
@Injectable({ providedIn: 'root' })
export class RepoStore {
  private readonly api = inject(ApiService);
  private readonly cards = new Map<string, WritableSignal<Loaded<RepoCard>>>();
  private readonly trees = new Map<string, WritableSignal<Loaded<RepoTree>>>();
  private queue: (() => Promise<void>)[] = [];
  private running = 0;

  /** The repository's landing card, queued on first use. */
  card(repo: string) {
    let s = this.cards.get(repo);
    if (!s) {
      const sig = signal<Loaded<RepoCard>>({ loading: true });
      this.cards.set(repo, sig);
      this.enqueue(() =>
        this.api
          .card(repo)
          .then((data) => sig.set({ loading: false, data }))
          .catch((e) => sig.set({ loading: false, error: toUiError(e, 'this repository') })),
      );
      s = sig;
    }
    return s.asReadonly();
  }

  /** The project tree, loaded on first use; `refresh` re-reads it from GitHub and keeps the old one on screen meanwhile. */
  tree(repo: string) {
    let s = this.trees.get(repo);
    if (!s) {
      s = signal<Loaded<RepoTree>>({ loading: true });
      this.trees.set(repo, s);
      this.loadTree(repo, s, false);
    }
    return s.asReadonly();
  }

  refreshTree(repo: string) {
    const s = this.trees.get(repo);
    if (!s) return this.tree(repo);
    s.update((v) => ({ ...v, loading: true, error: undefined }));
    this.loadTree(repo, s, true);
    this.cards.delete(repo); // the card may have changed too
    return s.asReadonly();
  }

  private loadTree(repo: string, s: WritableSignal<Loaded<RepoTree>>, fresh: boolean) {
    this.api
      .tree(repo, fresh)
      .then((data) => s.set({ loading: false, data }))
      .catch((e) => s.update((v) => ({ loading: false, data: v.data, error: toUiError(e, 'this repository') })));
  }

  private enqueue(job: () => Promise<void>) {
    this.queue.push(job);
    this.pump();
  }

  private pump() {
    while (this.running < CARD_CONCURRENCY && this.queue.length) {
      const job = this.queue.shift()!;
      this.running++;
      void job().finally(() => {
        this.running--;
        this.pump();
      });
    }
  }
}
