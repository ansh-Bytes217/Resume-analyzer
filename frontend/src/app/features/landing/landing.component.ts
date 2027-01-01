import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { AuthService } from '../../core/services/auth.service';
import { PortalApiService } from '../../core/services/portal-api.service';
import { CompanyInfo, HackathonInfo, Job } from '../../core/models/portal.models';

@Component({
  selector: 'app-landing',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink],
  template: `
    <div class="internshala-home">
      <!-- Hero Banner -->
      <section class="hero-banner" aria-labelledby="hero-title">
        <div class="hero-inner">
          <span class="hero-pill">⚡ Powered by HuggingFace BERT + Sentence Transformers</span>
          <h1 id="hero-title">Make your <span class="sky-underline">dream career</span> a reality</h1>
          <p class="hero-sub">
            Discover top tech internships &amp; full-time roles, get instant BERT resume match scores,
            uncover missing skills, and get shortlisted faster.
          </p>

          <search class="hero-search-wrap">
            <form (ngSubmit)="applySearch()" class="hero-search">
              <label for="heroQuery" class="visually-hidden">Search jobs or skills</label>
              <input
                id="heroQuery"
                type="search"
                name="q"
                [(ngModel)]="searchQuery"
                placeholder="Search roles or skills (e.g. Angular, BERT, Node.js, Python)..."
              />
              <button type="submit" class="btn btn-primary">Search Jobs</button>
            </form>
          </search>

          <div class="hero-actions">
            @if (auth.currentUser(); as user) {
              <a
                [routerLink]="user.role === 'recruiter' ? '/recruiter' : '/candidate'"
                class="btn btn-primary"
              >
                Go to {{ user.role === 'recruiter' ? 'Employer Dashboard' : 'My Resume & Matches' }} →
              </a>
            } @else {
              <a routerLink="/auth" [queryParams]="{ mode: 'register', role: 'candidate' }" class="btn btn-primary">
                Register as Student / Candidate
              </a>
              <a routerLink="/auth" [queryParams]="{ mode: 'register', role: 'recruiter' }" class="btn btn-outline">
                Hire Talent (Employer)
              </a>
            }
          </div>

          @if (!auth.isAuthenticated()) {
            <div class="demo-strip">
              <span class="hint">Quick college demo:</span>
              <button
                type="button"
                class="demo-link-btn"
                [disabled]="demoLoading()"
                (click)="quickDemo('candidate@portal.edu')"
              >
                ▶ Demo Student (Aarav)
              </button>
              <button
                type="button"
                class="demo-link-btn"
                [disabled]="demoLoading()"
                (click)="quickDemo('recruiter@portal.edu')"
              >
                ▶ Demo Employer (Priya)
              </button>
            </div>
          }
        </div>
      </section>

      <!-- Latest Internships & Jobs Section (Internshala Signature Section) -->
      <section class="jobs-showcase" aria-labelledby="latest-jobs-heading">
        <div class="section-head">
          <div>
            <h2 id="latest-jobs-heading">Latest internships &amp; tech jobs</h2>
            <p class="hint">Live openings evaluated by our BERT &amp; Sentence-Transformer matching engine</p>
          </div>

          <div class="category-pills" role="group" aria-label="Filter jobs by category">
            @for (cat of categories; track cat) {
              <button
                type="button"
                class="cat-pill"
                [class.active]="selectedCategory() === cat"
                [attr.aria-pressed]="selectedCategory() === cat"
                (click)="selectedCategory.set(cat)"
              >
                {{ cat }}
              </button>
            }
          </div>
        </div>

        <div class="cards-grid">
          @for (job of filteredJobs(); track job._id) {
            <article class="card opp-card">
              <div class="opp-top">
                <span class="hiring-badge">📈 Actively hiring</span>
                <span class="chip chip-brand">{{ job.jobType }}</span>
              </div>

              <h3>{{ job.title }}</h3>
              <p class="company-name">{{ job.company }}</p>

              <div class="opp-meta">
                <span>📍 {{ job.location }}</span>
                <span>💼 {{ job.minExperience }}+ yrs exp</span>
              </div>

              <div class="skill-row">
                @for (skill of job.requiredSkills.slice(0, 4); track skill) {
                  <span class="chip chip-neutral">{{ skill }}</span>
                }
              </div>

              <div class="opp-footer">
                <span class="ai-tag">⚡ BERT Match Ready</span>
                <a
                  [routerLink]="auth.isAuthenticated() ? (auth.userRole() === 'recruiter' ? '/recruiter' : '/candidate') : '/auth'"
                  class="view-link"
                >
                  View details &gt;
                </a>
              </div>
            </article>
          } @empty {
            <div class="card empty-box">
              <p class="hint">No jobs matched "{{ searchQuery || selectedCategory() }}". Try clearing filters.</p>
              <button type="button" class="btn btn-outline btn-sm" (click)="resetFilters()">Show All Jobs</button>
            </div>
          }
        </div>
      </section>

      <!-- Featured Hiring Companies & Ongoing Hackathons Preview -->
      @if (companies().length || hackathons().length) {
        <section class="explore-preview" aria-label="Featured hiring companies and live hackathons">
          @if (companies().length) {
            <div>
              <div class="section-head">
                <div>
                  <h2>Top companies hiring now</h2>
                  <p class="hint">Explore tech stacks, company profiles, and open campus roles</p>
                </div>
                <a [routerLink]="auth.userRole() === 'candidate' ? '/candidate' : '/auth'" class="view-link">
                  Explore all companies &gt;
                </a>
              </div>
              <div class="mini-grid">
                @for (comp of companies().slice(0, 3); track comp._id) {
                  <article class="card mini-comp-card">
                    <div class="mini-comp-head">
                      <span class="comp-badge" [style.background]="comp.brandColor" aria-hidden="true">
                        {{ comp.logoInitials }}
                      </span>
                      <div>
                        <h3>{{ comp.name }}</h3>
                        <p class="hint">{{ comp.industry }} • {{ comp.location }}</p>
                      </div>
                    </div>
                    <p class="hint">{{ comp.tagline }}</p>
                    <div class="skill-row">
                      @for (t of comp.techStack.slice(0, 4); track t) {
                        <span class="chip chip-neutral">{{ t }}</span>
                      }
                    </div>
                  </article>
                }
              </div>
            </div>
          }

          @if (hackathons().length) {
            <div>
              <div class="section-head">
                <div>
                  <h2>Ongoing &amp; upcoming hackathons</h2>
                  <p class="hint">Win prizes, PPIs, and showcase your AI &amp; full-stack skills</p>
                </div>
                <a [routerLink]="auth.userRole() === 'candidate' ? '/candidate' : '/auth'" class="view-link">
                  Register in portal &gt;
                </a>
              </div>
              <div class="mini-grid">
                @for (hack of hackathons().slice(0, 3); track hack._id) {
                  <article class="card mini-comp-card">
                    <div class="opp-top">
                      <span class="chip chip-success">{{ hack.status }}</span>
                      <span class="chip chip-neutral">{{ hack.mode }}</span>
                    </div>
                    <h3>{{ hack.title }}</h3>
                    <p class="hint">{{ hack.organizer }} • 🏆 {{ hack.prizePool }}</p>
                    <div class="skill-row">
                      @for (s of hack.requiredSkills.slice(0, 4); track s) {
                        <span class="chip chip-brand">{{ s }}</span>
                      }
                    </div>
                  </article>
                }
              </div>
            </div>
          }
        </section>
      }

      <!-- Dual Audience Cards (Internshala Students vs Employers) -->
      <section class="audience-grid" aria-label="Platform capabilities for students and employers">
        <article class="card audience-card student-card">
          <span class="chip chip-brand">For Students &amp; Job Seekers</span>
          <h2>Upload your resume &amp; check your BERT match score</h2>
          <ul class="clean-list">
            <li>✓ Instant PDF / DOCX resume parsing &amp; skill extraction</li>
            <li>✓ D3.js visual breakdown of your technical skill profile</li>
            <li>✓ Personalized skill-gap feedback &amp; smart job recommendations</li>
          </ul>
          <a
            [routerLink]="auth.userRole() === 'candidate' ? '/candidate' : '/auth'"
            [queryParams]="auth.userRole() === 'candidate' ? null : { mode: 'register', role: 'candidate' }"
            class="btn btn-primary"
          >
            Analyze My Resume
          </a>
        </article>

        <article class="card audience-card employer-card">
          <span class="chip chip-success">For Employers &amp; Placement Cells</span>
          <h2>Auto-shortlist candidates with explainable AI rankings</h2>
          <ul class="clean-list">
            <li>✓ Ranked candidate shortlists powered by BERT + Sentence-Transformers</li>
            <li>✓ Real-time Chart.js match distributions &amp; skill-gap analytics</li>
            <li>✓ D3.js role-wise score comparison &amp; candidate insight drawer</li>
          </ul>
          <a
            [routerLink]="auth.userRole() === 'recruiter' ? '/recruiter' : '/auth'"
            [queryParams]="auth.userRole() === 'recruiter' ? null : { mode: 'register', role: 'recruiter' }"
            class="btn btn-outline"
          >
            Open Employer Portal
          </a>
        </article>
      </section>

      <!-- Trust & Architecture Strip -->
      <section class="trust-strip" aria-label="Platform highlights">
        <div class="trust-item">
          <strong>BERT + SBERT</strong>
          <span class="hint">Dual transformer semantic matching</span>
        </div>
        <div class="trust-item">
          <strong>MEAN Stack</strong>
          <span class="hint">MongoDB, Express, Angular 19, Node</span>
        </div>
        <div class="trust-item">
          <strong>Chart.js &amp; D3.js</strong>
          <span class="hint">Interactive analytics &amp; skill graphs</span>
        </div>
        <div class="trust-item">
          <strong>JWT &amp; RBAC</strong>
          <span class="hint">Secure Candidate &amp; Employer portals</span>
        </div>
      </section>
    </div>
  `,
  styles: [
    `
      .internshala-home {
        display: flex;
        flex-direction: column;
        gap: 2.5rem;
      }
      .hero-banner {
        background: linear-gradient(135deg, #eaf6fc 0%, #ffffff 55%, #eef4ff 100%);
        border: 1px solid #d6ebf8;
        border-radius: 18px;
        padding: 2.5rem 1.75rem;
        text-align: center;
      }
      .hero-inner {
        max-width: 780px;
        margin: 0 auto;
        display: flex;
        flex-direction: column;
        align-items: center;
      }
      .hero-pill {
        display: inline-block;
        padding: 0.3rem 0.85rem;
        border-radius: 999px;
        background: #ffffff;
        border: 1px solid #bae6fd;
        color: #006bc2;
        font-size: 0.8rem;
        font-weight: 700;
        margin-bottom: 1rem;
      }
      .hero-banner h1 {
        margin: 0 0 0.85rem;
        font-size: clamp(2rem, 1.35rem + 2.2vw, 3rem);
        font-weight: 800;
        line-height: 1.15;
      }
      .sky-underline {
        color: var(--brand-primary);
        text-decoration: underline;
        text-decoration-color: #7dd3fc;
        text-decoration-thickness: 5px;
        text-underline-offset: 6px;
      }
      .hero-sub {
        color: var(--text-secondary);
        font-size: 1.05rem;
        max-width: 60ch;
        margin: 0 0 1.5rem;
      }
      .hero-search-wrap {
        width: 100%;
        max-width: 620px;
        margin-bottom: 1.25rem;
      }
      .hero-search {
        display: flex;
        gap: 0.5rem;
        background: #ffffff;
        padding: 0.4rem;
        border-radius: 12px;
        border: 1px solid #cbd5e1;
        box-shadow: var(--shadow-sm);
      }
      .hero-search input {
        border: none;
        box-shadow: none;
        min-block-size: 42px;
      }
      .hero-search input:focus {
        box-shadow: none;
      }
      .hero-actions {
        display: flex;
        flex-wrap: wrap;
        justify-content: center;
        gap: 0.75rem;
        margin-bottom: 1rem;
      }
      .demo-strip {
        display: flex;
        align-items: center;
        justify-content: center;
        flex-wrap: wrap;
        gap: 0.6rem;
      }
      .demo-link-btn {
        background: #ffffff;
        border: 1px solid #cbd5e1;
        border-radius: 999px;
        padding: 0.35rem 0.85rem;
        font: inherit;
        font-size: 0.82rem;
        font-weight: 600;
        color: var(--brand-primary);
        cursor: pointer;
      }
      .demo-link-btn:hover:not(:disabled) {
        background: var(--brand-soft);
        border-color: var(--brand-primary);
      }
      .section-head {
        display: flex;
        justify-content: space-between;
        align-items: flex-end;
        gap: 1rem;
        flex-wrap: wrap;
        margin-bottom: 1.25rem;
      }
      .section-head h2 {
        margin: 0 0 0.2rem;
        font-size: 1.55rem;
      }
      .category-pills {
        display: flex;
        flex-wrap: wrap;
        gap: 0.45rem;
      }
      .cat-pill {
        min-block-size: 36px;
        padding: 0.3rem 0.9rem;
        border-radius: 999px;
        border: 1px solid #d1d5db;
        background: #ffffff;
        color: var(--text-secondary);
        font: inherit;
        font-size: 0.84rem;
        font-weight: 600;
        cursor: pointer;
      }
      .cat-pill.active,
      .cat-pill:hover {
        background: var(--brand-primary);
        border-color: var(--brand-primary);
        color: #ffffff;
      }
      .cards-grid {
        display: grid;
        grid-template-columns: repeat(auto-fit, minmax(280px, 1fr));
        gap: 1.15rem;
      }
      .opp-card {
        display: flex;
        flex-direction: column;
        gap: 0.6rem;
        border-radius: 14px;
      }
      .opp-top {
        display: flex;
        justify-content: space-between;
        align-items: center;
        gap: 0.5rem;
      }
      .hiring-badge {
        display: inline-flex;
        align-items: center;
        gap: 0.25rem;
        font-size: 0.75rem;
        font-weight: 700;
        color: #0369a1;
        background: #f0f9ff;
        border: 1px solid #bae6fd;
        padding: 0.18rem 0.55rem;
        border-radius: 6px;
      }
      .opp-card h3 {
        margin: 0.2rem 0 0;
        font-size: 1.06rem;
      }
      .company-name {
        margin: 0;
        font-size: 0.88rem;
        font-weight: 600;
        color: var(--text-muted);
      }
      .opp-meta {
        display: flex;
        flex-wrap: wrap;
        gap: 0.9rem;
        font-size: 0.83rem;
        color: var(--text-secondary);
        padding: 0.35rem 0;
      }
      .skill-row {
        display: flex;
        flex-wrap: wrap;
        gap: 0.35rem;
      }
      .opp-footer {
        margin-top: auto;
        padding-top: 0.75rem;
        border-top: 1px solid #f1f5f9;
        display: flex;
        justify-content: space-between;
        align-items: center;
      }
      .ai-tag {
        font-size: 0.76rem;
        font-weight: 700;
        color: var(--success);
      }
      .view-link {
        font-weight: 700;
        font-size: 0.86rem;
        color: var(--brand-primary);
        text-decoration: none;
      }
      .view-link:hover {
        text-decoration: underline;
      }
      .empty-box {
        grid-column: 1 / -1;
        text-align: center;
      }
      .audience-grid {
        display: grid;
        grid-template-columns: repeat(auto-fit, minmax(300px, 1fr));
        gap: 1.25rem;
      }
      .audience-card {
        display: flex;
        flex-direction: column;
        align-items: flex-start;
        gap: 0.75rem;
      }
      .student-card {
        background: linear-gradient(180deg, #f4fbff 0%, #ffffff 100%);
        border-top: 4px solid var(--brand-primary);
      }
      .employer-card {
        background: linear-gradient(180deg, #f4fdf7 0%, #ffffff 100%);
        border-top: 4px solid var(--success);
      }
      .audience-card h2 {
        margin: 0;
        font-size: 1.3rem;
      }
      .clean-list {
        list-style: none;
        padding: 0;
        margin: 0 0 0.5rem;
        display: grid;
        gap: 0.45rem;
        color: var(--text-secondary);
        font-size: 0.93rem;
      }
      .trust-strip {
        display: grid;
        grid-template-columns: repeat(auto-fit, minmax(190px, 1fr));
        gap: 1rem;
        background: #ffffff;
        border: 1px solid var(--border-subtle);
        border-radius: 14px;
        padding: 1.25rem;
        text-align: center;
      }
      .trust-item {
        display: flex;
        flex-direction: column;
        gap: 0.2rem;
      }
      .trust-item strong {
        font-size: 1.1rem;
        color: var(--brand-primary);
      }
      .explore-preview {
        display: flex;
        flex-direction: column;
        gap: 2rem;
      }
      .mini-grid {
        display: grid;
        grid-template-columns: repeat(auto-fit, minmax(270px, 1fr));
        gap: 1.1rem;
      }
      .mini-comp-card {
        display: flex;
        flex-direction: column;
        gap: 0.6rem;
      }
      .mini-comp-head {
        display: flex;
        align-items: center;
        gap: 0.75rem;
      }
      .mini-comp-head h3,
      .mini-comp-card h3 {
        margin: 0;
        font-size: 1.05rem;
      }
      .comp-badge {
        width: 40px;
        height: 40px;
        border-radius: 10px;
        flex-shrink: 0;
        display: grid;
        place-items: center;
        color: #ffffff;
        font-weight: 800;
      }
    `,
  ],
})
export class LandingComponent implements OnInit {
  readonly auth = inject(AuthService);
  private readonly api = inject(PortalApiService);

  readonly jobs = signal<Job[]>([]);
  readonly companies = signal<CompanyInfo[]>([]);
  readonly hackathons = signal<HackathonInfo[]>([]);
  readonly selectedCategory = signal('All');
  readonly demoLoading = signal(false);
  searchQuery = '';
  readonly activeSearch = signal('');

  readonly categories = ['All', 'MEAN Stack', 'AI / NLP', 'Frontend', 'Cloud & Backend'];

  readonly filteredJobs = computed(() => {
    const q = this.activeSearch().toLowerCase().trim();
    const cat = this.selectedCategory();
    return this.jobs().filter((job) => {
      const haystack = `${job.title} ${job.company} ${job.description} ${job.requiredSkills.join(' ')}`.toLowerCase();
      if (q && !haystack.includes(q)) return false;
      if (cat === 'MEAN Stack') return haystack.includes('angular') || haystack.includes('mongo') || haystack.includes('node');
      if (cat === 'AI / NLP') return haystack.includes('bert') || haystack.includes('nlp') || haystack.includes('python');
      if (cat === 'Frontend') return haystack.includes('angular') || haystack.includes('d3') || haystack.includes('chart');
      if (cat === 'Cloud & Backend') return haystack.includes('docker') || haystack.includes('aws') || haystack.includes('express');
      return true;
    });
  });

  ngOnInit(): void {
    this.api.getPublicJobs().subscribe({
      next: (res) => this.jobs.set(res.jobs),
      error: () => this.jobs.set([]),
    });
    this.api.getCompanies().subscribe({
      next: (res) => this.companies.set(res.companies),
      error: () => this.companies.set([]),
    });
    this.api.getHackathons().subscribe({
      next: (res) => this.hackathons.set(res.hackathons),
      error: () => this.hackathons.set([]),
    });
  }

  applySearch(): void {
    this.activeSearch.set(this.searchQuery);
  }

  resetFilters(): void {
    this.searchQuery = '';
    this.activeSearch.set('');
    this.selectedCategory.set('All');
  }

  quickDemo(email: string): void {
    this.demoLoading.set(true);
    this.auth.login(email, 'Pass@123').subscribe({
      next: () => {
        this.demoLoading.set(false);
        this.auth.navigateToDashboard();
      },
      error: () => this.demoLoading.set(false),
    });
  }
}
