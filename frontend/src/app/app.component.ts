import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { AuthService } from './core/services/auth.service';
import { PortalApiService } from './core/services/portal-api.service';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [RouterOutlet, RouterLink, RouterLinkActive],
  template: `
    <a href="#main-content" class="skip-link visually-hidden">Skip to main content</a>

    <header class="top-bar">
      <div class="top-bar-inner">
        <div class="left-group">
          <a routerLink="/" class="brand">
            <span class="brand-mark" aria-hidden="true">
              <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.4">
                <path d="M12 2L2 7l10 5 10-5-10-5z" />
                <path d="M2 17l10 5 10-5" />
                <path d="M2 12l10 5 10-5" />
              </svg>
            </span>
            <span class="brand-text">
              <span class="brand-primary">Talent</span><span class="brand-accent">Shala</span>
              <span class="brand-tag">AI</span>
            </span>
          </a>

          <nav aria-label="Primary" class="main-nav">
            <a routerLink="/" routerLinkActive="active" [routerLinkActiveOptions]="{ exact: true }" class="nav-link">
              Internships &amp; Jobs
            </a>

            @if (auth.currentUser(); as user) {
              <a
                [routerLink]="user.role === 'recruiter' ? '/recruiter' : '/candidate'"
                routerLinkActive="active"
                class="nav-link"
              >
                {{ user.role === 'recruiter' ? 'Employer Dashboard' : 'Resume AI & Matches' }}
              </a>
              <a routerLink="/profile" routerLinkActive="active" class="nav-link">
                My Profile
              </a>
            } @else {
              <a routerLink="/auth" [queryParams]="{ role: 'candidate' }" class="nav-link">Resume Analyzer</a>
              <a routerLink="/auth" [queryParams]="{ role: 'recruiter' }" class="nav-link">For Employers</a>
            }
          </nav>
        </div>

        <div class="right-group">
          <span class="ai-pill" [class.online]="aiOnline()">
            <span class="dot" aria-hidden="true"></span>
            {{ aiOnline() ? 'BERT + SBERT Online' : 'AI Checking...' }}
          </span>

          @if (auth.currentUser(); as user) {
            <div class="user-menu">
              @if (user.avatarUrl) {
                <img [src]="user.avatarUrl" [alt]="user.name" class="avatar-img" referrerpolicy="no-referrer" />
              } @else {
                <span class="avatar-circle" aria-hidden="true">{{ userInitials() }}</span>
              }
              <div class="user-meta">
                <span class="user-name">{{ user.name }}</span>
                <span class="user-role">{{ user.role === 'recruiter' ? 'Employer' : 'Student / Candidate' }}</span>
              </div>
              <button type="button" class="btn btn-secondary btn-sm" (click)="auth.logout()">Logout</button>
            </div>
          } @else {
            <a routerLink="/auth" class="btn btn-outline btn-sm">Login</a>
            <a routerLink="/auth" [queryParams]="{ mode: 'register' }" class="btn btn-primary btn-sm">
              Register
            </a>
          }
        </div>
      </div>
    </header>

    <main id="main-content" tabindex="-1" class="page-shell">
      <router-outlet />
    </main>

    <footer class="site-footer">
      <div class="footer-inner">
        <span><strong>TalentShala AI</strong> • Intelligent Resume Analyzer &amp; Job Match Portal</span>
        <span class="hint">Built with MEAN Stack, Python Flask, HuggingFace BERT, Sentence Transformers, Chart.js &amp; D3.js</span>
      </div>
    </footer>
  `,
  styles: [
    `
      .top-bar {
        background: #ffffff;
        border-bottom: 1px solid #e5e7eb;
        box-shadow: 0 2px 10px rgb(0 0 0 / 0.04);
        position: sticky;
        top: 0;
        z-index: 60;
      }
      .top-bar-inner {
        max-width: 1280px;
        margin: 0 auto;
        padding: 0.65rem 1.25rem;
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 1rem;
        flex-wrap: wrap;
      }
      .left-group,
      .right-group {
        display: flex;
        align-items: center;
        gap: 1rem;
        flex-wrap: wrap;
      }
      .brand {
        display: inline-flex;
        align-items: center;
        gap: 0.55rem;
        text-decoration: none;
      }
      .brand-mark {
        width: 36px;
        height: 36px;
        border-radius: 9px;
        display: grid;
        place-items: center;
        background: var(--brand-primary);
        color: #ffffff;
      }
      .brand-text {
        font-family: 'Plus Jakarta Sans', sans-serif;
        font-weight: 800;
        font-size: 1.25rem;
        letter-spacing: -0.02em;
      }
      .brand-primary {
        color: var(--brand-primary);
      }
      .brand-accent {
        color: #1e293b;
      }
      .brand-tag {
        display: inline-block;
        margin-left: 0.25rem;
        padding: 0.1rem 0.42rem;
        border-radius: 6px;
        background: var(--brand-soft);
        color: var(--brand-primary);
        font-size: 0.72rem;
        vertical-align: middle;
      }
      .main-nav {
        display: flex;
        align-items: center;
        gap: 0.35rem;
        flex-wrap: wrap;
      }
      .nav-link {
        color: #374151;
        text-decoration: none;
        font-weight: 600;
        font-size: 0.9rem;
        padding: 0.45rem 0.75rem;
        border-radius: 6px;
        border-bottom: 2px solid transparent;
        transition: color 0.15s ease, background-color 0.15s ease, border-color 0.15s ease;
      }
      .nav-link:hover {
        color: var(--brand-primary);
        background: var(--brand-soft);
      }
      .nav-link.active {
        color: var(--brand-primary);
        border-bottom-color: var(--brand-primary);
        border-radius: 6px 6px 0 0;
      }
      .ai-pill {
        display: inline-flex;
        align-items: center;
        gap: 0.4rem;
        padding: 0.3rem 0.7rem;
        border-radius: 999px;
        background: #f3f4f6;
        border: 1px solid #e5e7eb;
        font-size: 0.76rem;
        font-weight: 600;
        color: #4b5563;
      }
      .ai-pill .dot {
        width: 8px;
        height: 8px;
        border-radius: 50%;
        background: #f59e0b;
      }
      .ai-pill.online {
        background: #ecfdf5;
        border-color: #bbf7d0;
        color: #166534;
      }
      .ai-pill.online .dot {
        background: #16a34a;
      }
      .user-menu {
        display: inline-flex;
        align-items: center;
        gap: 0.6rem;
      }
      .avatar-circle {
        width: 34px;
        height: 34px;
        border-radius: 50%;
        display: grid;
        place-items: center;
        font-size: 0.8rem;
        font-weight: 700;
        background: var(--brand-soft);
        color: var(--brand-primary);
        border: 1px solid #bae6fd;
      }
      .avatar-img {
        width: 34px;
        height: 34px;
        border-radius: 50%;
        object-fit: cover;
        border: 1px solid #bae6fd;
      }
      .user-meta {
        display: flex;
        flex-direction: column;
        line-height: 1.15;
      }
      .user-name {
        font-size: 0.84rem;
        font-weight: 700;
        color: var(--text-heading);
      }
      .user-role {
        font-size: 0.7rem;
        color: var(--text-muted);
      }
      .page-shell {
        max-width: 1280px;
        margin: 0 auto;
        padding: 1.5rem 1.25rem 3rem;
        min-height: calc(100vh - 130px);
      }
      .site-footer {
        background: #ffffff;
        border-top: 1px solid #e5e7eb;
        padding: 1.15rem 1.25rem;
      }
      .footer-inner {
        max-width: 1280px;
        margin: 0 auto;
        display: flex;
        justify-content: space-between;
        align-items: center;
        flex-wrap: wrap;
        gap: 0.5rem;
        font-size: 0.86rem;
      }
    `,
  ],
})
export class AppComponent implements OnInit {
  readonly auth = inject(AuthService);
  private readonly api = inject(PortalApiService);
  readonly aiOnline = signal(false);

  readonly userInitials = computed(() => {
    const name = this.auth.currentUser()?.name || 'U';
    return name
      .split(' ')
      .map((part) => part[0])
      .join('')
      .slice(0, 2)
      .toUpperCase();
  });

  ngOnInit(): void {
    this.api.getHealth().subscribe({
      next: (res) => this.aiOnline.set(res.aiService === 'ok'),
      error: () => this.aiOnline.set(false),
    });
    if (this.auth.isAuthenticated()) {
      this.auth.fetchMe().subscribe({ error: () => undefined });
    }
  }
}
