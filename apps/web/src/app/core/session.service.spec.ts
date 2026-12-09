import { HttpErrorResponse, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { SessionService, signInInterceptor } from './session.service';
import { ApiService } from './api.service';

describe('SessionService (D-044)', () => {
  let session: SessionService;
  let router: Router;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideRouter([{ path: '**', children: [] }]), provideHttpClient(withInterceptors([signInInterceptor])), provideHttpClientTesting()],
    });
    session = TestBed.inject(SessionService);
    router = TestBed.inject(Router);
    http = TestBed.inject(HttpTestingController);
  });

  it('builds the login link only to paths inside Lens, never back to a sign-in page', () => {
    expect(session.loginUrl('/r/acme/docs?path=a.md')).toBe('/api/auth/login?next=%2Fr%2Facme%2Fdocs%3Fpath%3Da.md');
    for (const bad of ['//evil.example', 'https://evil.example', '/sign-in', '/signed-out?x=1', '/not-allowed', null]) {
      expect(session.loginUrl(bad)).toBe('/api/auth/login?next=%2F');
    }
  });

  it('sends a 401 from any API call to sign-in, remembering where the person was', async () => {
    await router.navigateByUrl('/r/acme/docs');
    const navigate = vi.spyOn(router, 'navigate').mockResolvedValue(true);
    const done = TestBed.inject(ApiService).repos().catch((e: HttpErrorResponse) => e.status);
    http.expectOne('/api/repos').flush({ message: 'Sign in with GitHub' }, { status: 401, statusText: 'Unauthorized' });
    expect(await done).toBe(401);
    expect(navigate).toHaveBeenCalledWith(['/sign-in'], { queryParams: { next: '/r/acme/docs' } });
    expect(session.me()).toBeNull();
    expect(session.offline()).toBe(false);
  });

  it('leaves a sign-in page alone when the 401 arrives while it is still opening (regression)', async () => {
    let open!: (v: boolean) => void;
    const opening = new Promise<boolean>((r) => (open = r));
    router.resetConfig([{ path: 'not-allowed', canActivate: [() => opening], children: [] }, { path: '**', children: [] }]);
    const navigation = router.navigateByUrl('/not-allowed');
    await new Promise((r) => setTimeout(r));
    expect(router.url).toBe('/');
    const navigate = vi.spyOn(router, 'navigate');
    session.signedOut();
    expect(navigate).not.toHaveBeenCalled();
    open(true);
    await navigation;
    expect(router.url).toBe('/not-allowed');
  });

  it('treats a 401 on /me as signed out, not offline; other failures as offline', () => {
    vi.spyOn(router, 'navigate').mockResolvedValue(true);
    session.ping();
    http.expectOne('/api/me').flush({}, { status: 401, statusText: 'Unauthorized' });
    expect(session.offline()).toBe(false);
    session.ping();
    http.expectOne('/api/me').error(new ProgressEvent('error'));
    expect(session.offline()).toBe(true);
  });
});
