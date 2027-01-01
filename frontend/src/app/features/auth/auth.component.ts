import {
  AfterViewInit,
  Component,
  ElementRef,
  NgZone,
  OnInit,
  ViewChild,
  inject,
  signal,
} from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { AuthService } from '../../core/services/auth.service';
import { UserRole } from '../../core/models/portal.models';

declare global {
  interface Window {
    google?: {
      accounts?: {
        id?: {
          initialize: (opts: {
            client_id: string;
            callback: (resp: { credential?: string }) => void;
          }) => void;
          renderButton: (
            el: HTMLElement,
            opts: Record<string, string | number>
          ) => void;
        };
      };
    };
  }
}

@Component({
  selector: 'app-auth',
  standalone: true,
  imports: [ReactiveFormsModule],
  template: `
    <div class="auth-shell">
      <div class="card auth-box">
        <!-- Internshala-style Student vs Employer underline tabs -->
        <div class="audience-tabs" role="group" aria-label="Choose account type">
          <button
            type="button"
            class="audience-tab"
            [class.active]="form.controls.role.value === 'candidate'"
            [attr.aria-pressed]="form.controls.role.value === 'candidate'"
            (click)="selectRole('candidate')"
          >
            Student / Candidate
          </button>
          <button
            type="button"
            class="audience-tab"
            [class.active]="form.controls.role.value === 'recruiter'"
            [attr.aria-pressed]="form.controls.role.value === 'recruiter'"
            (click)="selectRole('recruiter')"
          >
            Employer / T&amp;P
          </button>
        </div>

        <div class="mode-toggle" role="group" aria-label="Login or Register">
          <button
            type="button"
            class="mode-btn"
            [class.active]="mode() === 'login'"
            [attr.aria-pressed]="mode() === 'login'"
            (click)="switchMode('login')"
          >
            Login
          </button>
          <button
            type="button"
            class="mode-btn"
            [class.active]="mode() === 'register'"
            [attr.aria-pressed]="mode() === 'register'"
            (click)="switchMode('register')"
          >
            Register
          </button>
        </div>

        @if (errorMessage()) {
          <div role="alert" class="alert alert-error">
            <span aria-hidden="true">⚠</span>
            <span>{{ errorMessage() }}</span>
          </div>
        }

        <!-- Google Sign-In Section -->
        <div class="google-section">
          @if (googleEnabled()) {
            <div #googleBtnHost class="google-host" aria-label="Sign in with Google"></div>
          } @else {
            <button
              type="button"
              class="btn google-fallback-btn"
              (click)="showGoogleSetupHint()"
            >
              <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
                <path fill="#4285F4" d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17z"/>
                <path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24z"/>
                <path fill="#FBBC05" d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14z"/>
                <path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96z"/>
              </svg>
              <span>Continue with Google ({{ form.controls.role.value === 'recruiter' ? 'Employer' : 'Student' }})</span>
            </button>
          }

          @if (googleSetupInfo()) {
            <p class="hint setup-note">{{ googleSetupInfo() }}</p>
          }
        </div>

        <div class="divider"><span>OR WITH EMAIL</span></div>

        <form [formGroup]="form" (ngSubmit)="onSubmit()" aria-labelledby="auth-heading">
          <h1 id="auth-heading" class="auth-title">
            {{ mode() === 'login' ? 'Login as ' : 'Register as ' }}
            {{ form.controls.role.value === 'recruiter' ? 'Employer' : 'Student / Candidate' }}
          </h1>

          @if (mode() === 'register') {
            <div class="field">
              <label for="fullName">Full Name <span aria-hidden="true">*</span></label>
              <input id="fullName" type="text" formControlName="name" autocomplete="name" required />
            </div>

            @if (form.controls.role.value === 'recruiter') {
              <div class="field">
                <label for="company">Company / Organization</label>
                <input id="company" type="text" formControlName="company" autocomplete="organization" />
              </div>
            } @else {
              <div class="field">
                <label for="headline">Degree &amp; Focus</label>
                <input
                  id="headline"
                  type="text"
                  formControlName="headline"
                  aria-describedby="headline-hint"
                />
                <span id="headline-hint" class="hint">e.g. B.Tech CSE • Full-Stack &amp; NLP</span>
              </div>
            }
          }

          <div class="field">
            <label for="email">Email <span aria-hidden="true">*</span></label>
            <input
              id="email"
              type="email"
              formControlName="email"
              autocomplete="email"
              autocorrect="off"
              autocapitalize="none"
              spellcheck="false"
              required
            />
          </div>

          <div class="field">
            <label for="password">Password <span aria-hidden="true">*</span></label>
            <div class="password-row">
              <input
                id="password"
                [type]="showPassword() ? 'text' : 'password'"
                formControlName="password"
                [autocomplete]="mode() === 'login' ? 'current-password' : 'new-password'"
                aria-describedby="pwd-hint"
                required
                minlength="6"
              />
              <button
                type="button"
                class="btn btn-secondary btn-sm"
                [attr.aria-pressed]="showPassword()"
                (click)="showPassword.set(!showPassword())"
              >
                {{ showPassword() ? 'Hide' : 'Show' }}
              </button>
            </div>
            <span id="pwd-hint" class="hint">Minimum 6 characters.</span>
          </div>

          <button type="submit" class="btn btn-primary submit-btn" [disabled]="loading()">
            {{ loading() ? 'Please wait...' : mode() === 'login' ? 'Login' : 'Sign up' }}
          </button>
        </form>

        <div class="divider"><span>INSTANT COLLEGE DEMO</span></div>

        <div class="demo-row">
          <button
            type="button"
            class="btn btn-outline btn-sm"
            [disabled]="loading()"
            (click)="quickDemoLogin('candidate@portal.edu', 'Pass@123')"
          >
            Demo Student (Aarav)
          </button>
          <button
            type="button"
            class="btn btn-outline btn-sm"
            [disabled]="loading()"
            (click)="quickDemoLogin('recruiter@portal.edu', 'Pass@123')"
          >
            Demo Employer (Priya)
          </button>
        </div>
        <p class="hint center-note">Pre-seeded credentials • Password: <code>Pass&#64;123</code></p>
      </div>
    </div>
  `,
  styles: [
    `
      .auth-shell {
        max-width: 500px;
        margin: 1rem auto;
      }
      .auth-box {
        padding: 1.75rem 2rem;
      }
      .audience-tabs {
        display: grid;
        grid-template-columns: 1fr 1fr;
        border-bottom: 1px solid #e5e7eb;
        margin-bottom: 1.15rem;
      }
      .audience-tab {
        min-block-size: 46px;
        background: transparent;
        border: none;
        border-bottom: 3px solid transparent;
        font: inherit;
        font-weight: 700;
        font-size: 0.95rem;
        color: var(--text-muted);
        cursor: pointer;
        transition: color 0.15s ease, border-color 0.15s ease;
      }
      .audience-tab.active {
        color: var(--brand-primary);
        border-bottom-color: var(--brand-primary);
      }
      .mode-toggle {
        display: grid;
        grid-template-columns: 1fr 1fr;
        gap: 0.35rem;
        padding: 0.28rem;
        background: #f3f4f6;
        border-radius: 8px;
        margin-bottom: 1.1rem;
      }
      .mode-btn {
        min-block-size: 38px;
        border: none;
        border-radius: 6px;
        background: transparent;
        font: inherit;
        font-size: 0.88rem;
        font-weight: 600;
        color: var(--text-secondary);
        cursor: pointer;
      }
      .mode-btn.active {
        background: #ffffff;
        color: var(--text-heading);
        box-shadow: var(--shadow-sm);
      }
      .google-section {
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: 0.45rem;
      }
      .google-host {
        width: 100%;
        display: flex;
        justify-content: center;
      }
      .google-fallback-btn {
        width: 100%;
        min-block-size: 44px;
        background: #ffffff;
        color: #1f2937;
        border: 1px solid #d1d5db;
        font-weight: 600;
      }
      .google-fallback-btn:hover {
        background: #f9fafb;
        border-color: #9ca3af;
      }
      .setup-note {
        text-align: center;
        margin: 0.15rem 0 0;
        color: #92400e;
        background: var(--warning-soft);
        border: 1px solid #fde68a;
        border-radius: 6px;
        padding: 0.45rem 0.65rem;
      }
      .auth-title {
        margin: 0 0 1rem;
        font-size: 1.25rem;
      }
      .password-row {
        display: flex;
        gap: 0.5rem;
        align-items: center;
      }
      .submit-btn {
        width: 100%;
        min-block-size: 46px;
        margin-top: 0.25rem;
      }
      .divider {
        display: flex;
        align-items: center;
        text-align: center;
        margin: 1.15rem 0 0.95rem;
        color: var(--text-muted);
        font-size: 0.74rem;
        font-weight: 700;
      }
      .divider::before,
      .divider::after {
        content: '';
        flex: 1;
        border-bottom: 1px solid #e5e7eb;
      }
      .divider span {
        padding: 0 0.75rem;
      }
      .demo-row {
        display: grid;
        grid-template-columns: 1fr 1fr;
        gap: 0.65rem;
      }
      .center-note {
        text-align: center;
        margin: 0.65rem 0 0;
      }
    `,
  ],
})
export class AuthComponent implements OnInit, AfterViewInit {
  private readonly fb = inject(FormBuilder);
  private readonly auth = inject(AuthService);
  private readonly route = inject(ActivatedRoute);
  private readonly zone = inject(NgZone);

  @ViewChild('googleBtnHost') googleBtnHost?: ElementRef<HTMLDivElement>;

  readonly mode = signal<'login' | 'register'>('login');
  readonly loading = signal(false);
  readonly errorMessage = signal('');
  readonly showPassword = signal(false);
  readonly googleEnabled = signal(false);
  readonly googleClientId = signal('');
  readonly googleSetupInfo = signal('');

  private viewReady = false;

  readonly form = this.fb.nonNullable.group({
    name: [''],
    email: ['', [Validators.required, Validators.email]],
    password: ['', [Validators.required, Validators.minLength(6)]],
    role: ['candidate' as UserRole],
    company: [''],
    headline: [''],
  });

  ngOnInit(): void {
    const qp = this.route.snapshot.queryParamMap;
    if (qp.get('mode') === 'register') {
      this.mode.set('register');
    }
    const roleParam = qp.get('role');
    if (roleParam === 'candidate' || roleParam === 'recruiter') {
      this.form.controls.role.setValue(roleParam);
    }

    this.auth.getAuthConfig().subscribe({
      next: (cfg) => {
        this.googleEnabled.set(cfg.googleEnabled);
        this.googleClientId.set(cfg.googleClientId);
        if (cfg.googleEnabled && cfg.googleClientId) {
          this.tryRenderGoogleButton();
        }
      },
      error: () => {
        this.googleEnabled.set(false);
      },
    });
  }

  ngAfterViewInit(): void {
    this.viewReady = true;
    if (this.googleEnabled() && this.googleClientId()) {
      this.tryRenderGoogleButton();
    }
  }

  selectRole(role: UserRole): void {
    this.form.controls.role.setValue(role);
    this.errorMessage.set('');
    this.googleSetupInfo.set('');
  }

  switchMode(next: 'login' | 'register'): void {
    this.mode.set(next);
    this.errorMessage.set('');
  }

  showGoogleSetupHint(): void {
    this.googleSetupInfo.set(
      'To enable live Google Sign-In, add GOOGLE_CLIENT_ID to backend/.env (with http://localhost:4200 in Google Cloud OAuth Authorized JavaScript origins) and restart the backend.'
    );
  }

  private tryRenderGoogleButton(attempt = 0): void {
    if (!this.viewReady) return;
    const gsi = window.google?.accounts?.id;
    const host = this.googleBtnHost?.nativeElement;
    if (!gsi || !host) {
      if (attempt < 15) {
        setTimeout(() => this.tryRenderGoogleButton(attempt + 1), 250);
      }
      return;
    }

    gsi.initialize({
      client_id: this.googleClientId(),
      callback: (response) => {
        this.zone.run(() => {
          if (!response.credential) {
            this.errorMessage.set('Google Sign-In did not return a credential.');
            return;
          }
          this.loading.set(true);
          this.errorMessage.set('');
          this.auth.loginWithGoogle(response.credential, this.form.controls.role.value).subscribe({
            next: () => {
              this.loading.set(false);
              this.auth.navigateToDashboard();
            },
            error: (err) => {
              this.loading.set(false);
              this.errorMessage.set(err?.error?.error || 'Google Sign-In failed.');
            },
          });
        });
      },
    });

    host.innerHTML = '';
    gsi.renderButton(host, {
      theme: 'outline',
      size: 'large',
      width: 360,
      text: 'continue_with',
      shape: 'rectangular',
    });
  }

  quickDemoLogin(email: string, password: string): void {
    this.loading.set(true);
    this.errorMessage.set('');
    this.auth.login(email, password).subscribe({
      next: () => {
        this.loading.set(false);
        this.auth.navigateToDashboard();
      },
      error: (err) => {
        this.loading.set(false);
        this.errorMessage.set(err?.error?.error || 'Demo login failed.');
      },
    });
  }

  onSubmit(): void {
    this.errorMessage.set('');
    const val = this.form.getRawValue();
    if (!val.email || !val.password) {
      this.errorMessage.set('Please enter both email and password.');
      return;
    }
    if (this.mode() === 'register' && !val.name.trim()) {
      this.errorMessage.set('Please enter your full name.');
      return;
    }

    this.loading.set(true);
    const request$ =
      this.mode() === 'login'
        ? this.auth.login(val.email, val.password)
        : this.auth.register({
            name: val.name,
            email: val.email,
            password: val.password,
            role: val.role,
            company: val.company,
            headline: val.headline,
          });

    request$.subscribe({
      next: () => {
        this.loading.set(false);
        this.auth.navigateToDashboard();
      },
      error: (err) => {
        this.loading.set(false);
        this.errorMessage.set(err?.error?.error || 'Authentication failed.');
      },
    });
  }
}
