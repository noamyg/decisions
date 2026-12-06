import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { environment } from '../../environments/environment';
import { Analysis, RepoList, ScanResult, StatusPr } from './models';

@Injectable({ providedIn: 'root' })
export class ApiService {
  private readonly http = inject(HttpClient);
  readonly base = environment.apiUrl;

  repos(): Promise<RepoList> {
    return firstValueFrom(this.http.get<RepoList>(`${this.base}/repos`));
  }

  scan(repo: string, fresh = false): Promise<ScanResult> {
    return firstValueFrom(this.http.get<ScanResult>(`${this.base}/repos/${repo}/decisions${fresh ? '?fresh=1' : ''}`));
  }

  analyze(repo: string, id: string): Promise<Analysis> {
    return firstValueFrom(this.http.post<Analysis>(`${this.base}/repos/${repo}/decisions/${id}/analysis`, {}));
  }

  changeStatus(repo: string, id: string, status: string): Promise<StatusPr> {
    return firstValueFrom(this.http.post<StatusPr>(`${this.base}/repos/${repo}/decisions/${id}/status`, { status }));
  }
}

export function errorMessage(e: unknown): string {
  if (e instanceof HttpErrorResponse) {
    if (e.status === 0) return 'The local API is not reachable. Start it with “npm run api” (http://localhost:3000).';
    const body = e.error as { message?: string | string[]; detail?: string } | null;
    const msg = Array.isArray(body?.message) ? body.message.join(', ') : body?.message;
    return [msg, body?.detail].filter(Boolean).join(' — ') || e.message;
  }
  return e instanceof Error ? e.message : String(e);
}
