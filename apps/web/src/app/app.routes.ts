import { Routes } from '@angular/router';

export const routes: Routes = [
  { path: '', loadComponent: () => import('./features/repos/repos-page').then((m) => m.ReposPage), title: 'Decisions Lens' },
  { path: 'r/:owner/:repo', loadComponent: () => import('./features/repo/repo-page').then((m) => m.RepoPage), title: 'Decisions Lens' },
  { path: 'r/:owner/:repo/:id', loadComponent: () => import('./features/repo/repo-page').then((m) => m.RepoPage), title: 'Decisions Lens' },
  { path: '**', redirectTo: '' },
];
