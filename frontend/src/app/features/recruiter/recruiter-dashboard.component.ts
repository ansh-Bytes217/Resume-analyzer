import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, FormsModule, ReactiveFormsModule, Validators } from '@angular/forms';
import { PortalApiService } from '../../core/services/portal-api.service';
import { AnalyticsOverview, Job, ShortlistEntry } from '../../core/models/portal.models';
import { MatchChartsComponent } from '../../shared/components/match-charts.component';
import { D3BarDatum, D3SkillChartComponent } from '../../shared/components/d3-skill-chart.component';

@Component({
  selector: 'app-recruiter-dashboard',
  standalone: true,
  imports: [CommonModule, FormsModule, ReactiveFormsModule, MatchChartsComponent, D3SkillChartComponent],
  template: `
    <div class="dashboard-header">
      <div>
        <span class="chip chip-brand">Employer / T&amp;P Dashboard</span>
        <h1>Manage Postings &amp; AI Shortlists</h1>
        <p class="subtitle">
          Real-time Chart.js &amp; D3.js recruitment insights, BERT candidate ranking, and automated shortlists.
        </p>
      </div>
      <div class="header-actions">
        <button type="button" class="btn btn-secondary btn-sm" (click)="loadAll()">↻ Refresh Data</button>
        <button
          type="button"
          class="btn btn-primary btn-sm"
          [attr.aria-expanded]="showPostJob()"
          (click)="showPostJob.set(!showPostJob())"
        >
          {{ showPostJob() ? 'Close Job Form' : '+ Post New Job' }}
        </button>
      </div>
    </div>

    @if (errorMsg()) {
      <div role="alert" class="alert alert-error"><span aria-hidden="true">⚠</span><span>{{ errorMsg() }}</span></div>
    }
    @if (successMsg()) {
      <div role="status" class="alert alert-success"><span aria-hidden="true">✓</span><span>{{ successMsg() }}</span></div>
    }

    <!-- Post New Job Form -->
    @if (showPostJob()) {
      <section class="card mb-15 post-card" aria-labelledby="post-job-heading">
        <h2 id="post-job-heading">Create Job Posting</h2>
        <form [formGroup]="jobForm" (ngSubmit)="createJob()">
          <div class="form-grid">
            <div class="field">
              <label for="jobTitle">Job title <span aria-hidden="true">*</span></label>
              <input id="jobTitle" type="text" formControlName="title" required />
            </div>
            <div class="field">
              <label for="jobCompany">Company <span aria-hidden="true">*</span></label>
              <input id="jobCompany" type="text" formControlName="company" required />
            </div>
            <div class="field">
              <label for="jobLocation">Location</label>
              <input id="jobLocation" type="text" formControlName="location" />
            </div>
            <div class="field">
              <label for="jobType">Job type</label>
              <select id="jobType" formControlName="jobType">
                <option value="Full-Time">Full-Time</option>
                <option value="Internship">Internship</option>
                <option value="Contract">Contract</option>
                <option value="Part-Time">Part-Time</option>
              </select>
            </div>
            <div class="field">
              <label for="reqSkills">Required skills (comma-separated)</label>
              <input id="reqSkills" type="text" formControlName="requiredSkills" aria-describedby="req-hint" />
              <span id="req-hint" class="hint">e.g. Angular, Node.js, MongoDB, Python, BERT</span>
            </div>
            <div class="field">
              <label for="prefSkills">Preferred skills (comma-separated)</label>
              <input id="prefSkills" type="text" formControlName="preferredSkills" />
            </div>
          </div>

          <div class="field">
            <label for="jobDesc">Job description <span aria-hidden="true">*</span></label>
            <textarea id="jobDesc" rows="4" formControlName="description" required></textarea>
          </div>

          <button type="submit" class="btn btn-primary" [disabled]="postingJob()">
            {{ postingJob() ? 'Posting & Ranking...' : 'Publish Job & Rank Candidates' }}
          </button>
        </form>
      </section>
    }

    <!-- KPI Strip -->
    @if (analytics(); as stats) {
      <section class="kpi-grid" aria-label="Recruitment key metrics">
        <div class="card kpi-card accent-blue">
          <span class="hint">Open Roles</span>
          <strong>{{ stats.kpis.openJobs }} / {{ stats.kpis.totalJobs }}</strong>
        </div>
        <div class="card kpi-card accent-indigo">
          <span class="hint">Candidate Resumes</span>
          <strong>{{ stats.kpis.totalResumes }}</strong>
        </div>
        <div class="card kpi-card accent-emerald">
          <span class="hint">AI Shortlisted</span>
          <strong class="text-success">{{ stats.kpis.shortlistedCount }}</strong>
        </div>
        <div class="card kpi-card accent-amber">
          <span class="hint">Average Match Score</span>
          <strong>{{ stats.kpis.avgMatchScore }}%</strong>
        </div>
        <div class="card kpi-card accent-slate">
          <span class="hint">Total Applications</span>
          <strong>{{ stats.kpis.totalApplications }}</strong>
        </div>
      </section>

      <!-- Real-Time Charts -->
      <section class="card mb-15" aria-labelledby="charts-heading">
        <h2 id="charts-heading">Real-Time Recruitment Analytics</h2>
        <app-match-charts
          [scoreDistribution]="stats.scoreDistribution"
          [topDemandedSkills]="stats.topDemandedSkills"
          [topMissingSkills]="stats.topMissingSkills"
        />

        <div class="d3-section">
          <h3>Average AI Match Score per Role (D3.js)</h3>
          <app-d3-skill-chart
            [data]="roleAvgChartData()"
            [maxValue]="100"
            valueSuffix="%"
            accentColor="#059669"
            caption="Average BERT + Sentence-Transformer match score across evaluated candidates per job role"
          />
        </div>
      </section>
    }

    <!-- AI Shortlist & Ranking Table -->
    <section class="card" aria-labelledby="shortlist-heading">
      <div class="shortlist-controls">
        <div>
          <h2 id="shortlist-heading">AI-Generated Candidate Shortlist</h2>
          <p class="hint">Select a job role to inspect BERT &amp; Sentence-Transformer ranked candidates.</p>
        </div>

        <div class="filter-bar">
          <div class="inline-field">
            <label for="jobSelect">Job role</label>
            <select id="jobSelect" [ngModel]="selectedJobId()" (ngModelChange)="onJobChange($event)">
              @for (job of jobs(); track job._id) {
                <option [value]="job._id">{{ job.title }} ({{ job.company }})</option>
              }
            </select>
          </div>

          <label class="checkbox-inline">
            <input type="checkbox" [ngModel]="shortlistedOnly()" (ngModelChange)="toggleShortlistFilter($event)" />
            <span>Shortlisted only</span>
          </label>

          <button
            type="button"
            class="btn btn-secondary btn-sm"
            [disabled]="!selectedJobId() || recomputing()"
            (click)="recompute()"
          >
            {{ recomputing() ? 'Recomputing BERT...' : '⚡ Recompute AI Ranking' }}
          </button>
        </div>
      </div>

      @if (recomputing()) {
        <progress class="ai-progress" aria-label="Recomputing candidate rankings"></progress>
      }

      @if (shortlist().length) {
        <div class="table-wrap">
          <table>
            <caption>AI-ranked candidates sorted by Overall Match Score</caption>
            <thead>
              <tr>
                <th scope="col">Rank</th>
                <th scope="col">Candidate</th>
                <th scope="col">Overall</th>
                <th scope="col">BERT</th>
                <th scope="col">SBERT</th>
                <th scope="col">Skills</th>
                <th scope="col">Matched / Missing</th>
                <th scope="col">Action</th>
              </tr>
            </thead>
            <tbody>
              @for (entry of shortlist(); track entry.matchId) {
                <tr>
                  <td><span class="rank-pill">#{{ entry.rank }}</span></td>
                  <td>
                    <div class="cand-cell">
                      <span class="cand-avatar" aria-hidden="true">{{ getInitials(entry.candidate.name) }}</span>
                      <div>
                        <strong>{{ entry.candidate.name }}</strong>
                        <div class="hint">{{ entry.candidate.headline || entry.candidate.email }}</div>
                      </div>
                    </div>
                  </td>
                  <td>
                    <span class="score-pill" [class.high]="entry.overallScore >= 65">
                      {{ entry.overallScore >= 65 ? '✓ ' : '' }}{{ entry.overallScore }}%
                    </span>
                  </td>
                  <td><strong>{{ entry.bertScore }}%</strong></td>
                  <td><strong>{{ entry.sentenceTransformerScore }}%</strong></td>
                  <td><strong>{{ entry.skillScore }}%</strong></td>
                  <td>
                    <div class="chips-wrap">
                      @for (m of entry.matchedSkills.slice(0, 3); track m) {
                        <span class="chip chip-success">✓ {{ m }}</span>
                      }
                      @for (miss of entry.missingSkills.slice(0, 2); track miss) {
                        <span class="chip chip-danger">! {{ miss }}</span>
                      }
                    </div>
                  </td>
                  <td>
                    <div class="action-col">
                      <button
                        type="button"
                        class="btn btn-sm"
                        [class.btn-success]="entry.shortlisted"
                        [class.btn-secondary]="!entry.shortlisted"
                        (click)="toggleCandidateShortlist(entry)"
                      >
                        {{ entry.shortlisted ? '✓ Shortlisted' : '+ Shortlist' }}
                      </button>
                      <button
                        type="button"
                        class="btn btn-secondary btn-sm"
                        (click)="selectedCandidate.set(entry)"
                      >
                        Insights
                      </button>
                    </div>
                  </td>
                </tr>
              }
            </tbody>
          </table>
        </div>
      } @else {
        <p class="hint">No ranked candidates match the current filter.</p>
      }
    </section>

    <!-- Candidate Insight Drawer/Card -->
    @if (selectedCandidate(); as cand) {
      <section class="card insight-card" aria-labelledby="insight-heading">
        <div class="insight-head">
          <div>
            <span class="chip chip-brand">Candidate Evaluation</span>
            <h2 id="insight-heading">Candidate Insights: {{ cand.candidate.name }}</h2>
            <p class="hint">
              Resume: {{ cand.resume.fileName }} • Experience: {{ cand.resume.parsedData?.experienceYears || 0 }} yrs
            </p>
          </div>
          <button type="button" class="btn btn-secondary btn-sm" (click)="selectedCandidate.set(null)">Close</button>
        </div>

        <div class="form-grid">
          <div>
            <h3>Matched Skills</h3>
            <div class="chips-wrap">
              @for (s of cand.matchedSkills; track s) {
                <span class="chip chip-success">✓ {{ s }}</span>
              }
            </div>
            <h3>Missing Skills</h3>
            <div class="chips-wrap">
              @for (s of cand.missingSkills; track s) {
                <span class="chip chip-danger">! {{ s }}</span>
              } @empty {
                <span class="chip chip-success">✓ None</span>
              }
            </div>
          </div>
          <div class="notes-box">
            <h3>AI Feedback &amp; Evaluation Notes</h3>
            <ul>
              @for (tip of cand.recommendations; track tip) {
                <li>{{ tip }}</li>
              }
            </ul>
          </div>
        </div>
      </section>
    }
  `,
  styles: [
    `
      .dashboard-header {
        display: flex;
        justify-content: space-between;
        align-items: flex-start;
        gap: 1rem;
        flex-wrap: wrap;
        margin-bottom: 1.25rem;
      }
      .dashboard-header h1 {
        margin: 0.35rem 0 0;
        font-size: clamp(1.5rem, 1.2rem + 1vw, 1.95rem);
      }
      .subtitle {
        margin: 0.25rem 0 0;
        color: var(--text-secondary);
      }
      .header-actions {
        display: flex;
        gap: 0.65rem;
        flex-wrap: wrap;
      }
      .mb-15 {
        margin-bottom: 1.25rem;
      }
      .post-card {
        border-top: 4px solid var(--brand-primary);
      }
      .form-grid {
        display: grid;
        grid-template-columns: repeat(auto-fit, minmax(240px, 1fr));
        gap: 1rem;
      }
      .kpi-grid {
        display: grid;
        grid-template-columns: repeat(auto-fit, minmax(180px, 1fr));
        gap: 1rem;
        margin-bottom: 1.25rem;
      }
      .kpi-card {
        display: flex;
        flex-direction: column;
        gap: 0.25rem;
        border-top: 3px solid #008bdc;
      }
      .kpi-card.accent-indigo { border-top-color: #006bc2; }
      .kpi-card.accent-emerald { border-top-color: #16a34a; }
      .kpi-card.accent-amber { border-top-color: #d97706; }
      .kpi-card.accent-slate { border-top-color: #475569; }
      .kpi-card strong {
        font-size: 1.65rem;
      }
      .text-success {
        color: var(--success);
      }
      .d3-section {
        margin-top: 1.5rem;
        padding-top: 1.25rem;
        border-top: 1px solid var(--border-subtle);
      }
      .d3-section h3 {
        margin: 0 0 0.75rem;
        font-size: 1rem;
      }
      .shortlist-controls {
        display: flex;
        justify-content: space-between;
        align-items: flex-end;
        gap: 1rem;
        flex-wrap: wrap;
        margin-bottom: 1rem;
      }
      .shortlist-controls h2 {
        margin: 0;
      }
      .filter-bar {
        display: flex;
        align-items: flex-end;
        gap: 0.85rem;
        flex-wrap: wrap;
      }
      .inline-field {
        display: flex;
        flex-direction: column;
        gap: 0.25rem;
        min-width: 240px;
      }
      .inline-field label {
        font-size: 0.82rem;
        font-weight: 600;
      }
      .checkbox-inline {
        display: inline-flex;
        align-items: center;
        gap: 0.4rem;
        min-height: 44px;
        cursor: pointer;
        font-weight: 500;
      }
      .table-wrap {
        overflow-x: auto;
      }
      table {
        width: 100%;
        border-collapse: collapse;
      }
      caption {
        text-align: left;
        font-size: 0.85rem;
        color: var(--text-muted);
        margin-bottom: 0.5rem;
      }
      th,
      td {
        text-align: left;
        padding: 0.8rem 0.75rem;
        border-bottom: 1px solid var(--border-subtle);
        vertical-align: middle;
      }
      th {
        font-size: 0.82rem;
        text-transform: uppercase;
        letter-spacing: 0.03em;
        color: var(--text-muted);
      }
      .rank-pill {
        display: inline-grid;
        place-items: center;
        min-width: 34px;
        padding: 0.25rem 0.5rem;
        border-radius: 8px;
        background: #f1f5f9;
        font-weight: 700;
      }
      .cand-cell {
        display: flex;
        align-items: center;
        gap: 0.65rem;
      }
      .cand-avatar {
        width: 36px;
        height: 36px;
        border-radius: 50%;
        flex-shrink: 0;
        display: grid;
        place-items: center;
        background: var(--brand-soft);
        color: var(--brand-primary);
        font-weight: 700;
        font-size: 0.82rem;
      }
      .score-pill {
        display: inline-block;
        padding: 0.25rem 0.65rem;
        border-radius: 999px;
        font-weight: 700;
        background: var(--warning-soft);
        color: #92400e;
        border: 1px solid #fde68a;
      }
      .score-pill.high {
        background: var(--success-soft);
        color: #065f46;
        border-color: #a7f3d0;
      }
      .chips-wrap {
        display: flex;
        flex-wrap: wrap;
        gap: 0.35rem;
      }
      .action-col {
        display: flex;
        gap: 0.4rem;
        flex-wrap: wrap;
      }
      .insight-card {
        margin-top: 1.25rem;
        border-left: 4px solid var(--brand-indigo);
      }
      .insight-head {
        display: flex;
        justify-content: space-between;
        align-items: flex-start;
        gap: 1rem;
        margin-bottom: 1rem;
      }
      .insight-head h2 {
        margin: 0.35rem 0 0;
      }
      .notes-box {
        background: var(--bg-elevated);
        border: 1px solid var(--border-subtle);
        border-radius: var(--radius-md);
        padding: 1rem 1.15rem;
      }
      .notes-box h3 {
        margin-top: 0;
      }
    `,
  ],
})
export class RecruiterDashboardComponent implements OnInit {
  private readonly api = inject(PortalApiService);
  private readonly fb = inject(FormBuilder);

  readonly analytics = signal<AnalyticsOverview | null>(null);
  readonly jobs = signal<Job[]>([]);
  readonly selectedJobId = signal<string>('');
  readonly shortlist = signal<ShortlistEntry[]>([]);
  readonly selectedCandidate = signal<ShortlistEntry | null>(null);
  readonly shortlistedOnly = signal(false);

  readonly showPostJob = signal(false);
  readonly postingJob = signal(false);
  readonly recomputing = signal(false);
  readonly errorMsg = signal('');
  readonly successMsg = signal('');

  readonly roleAvgChartData = computed<D3BarDatum[]>(() => {
    const roles = this.analytics()?.roleAnalytics || [];
    return roles.map((r) => ({ label: r.title, value: r.avgScore }));
  });

  readonly jobForm = this.fb.nonNullable.group({
    title: ['', Validators.required],
    company: ['Apex AI Talent Labs', Validators.required],
    location: ['Remote'],
    jobType: ['Full-Time'],
    requiredSkills: [''],
    preferredSkills: [''],
    description: ['', Validators.required],
  });

  ngOnInit(): void {
    this.loadAll();
  }

  getInitials(name: string): string {
    return (name || 'C')
      .split(' ')
      .map((p) => p[0])
      .join('')
      .slice(0, 2)
      .toUpperCase();
  }

  loadAll(): void {
    this.api.getAnalyticsOverview().subscribe({
      next: (data) => this.analytics.set(data),
      error: (err) => this.errorMsg.set(err?.error?.error || 'Failed to load analytics.'),
    });

    this.api.getJobs({ mine: true }).subscribe({
      next: (res) => {
        this.jobs.set(res.jobs);
        if (res.jobs.length && !this.selectedJobId()) {
          this.selectedJobId.set(res.jobs[0]._id);
          this.loadShortlist(res.jobs[0]._id);
        } else if (this.selectedJobId()) {
          this.loadShortlist(this.selectedJobId());
        }
      },
      error: (err) => this.errorMsg.set(err?.error?.error || 'Failed to load jobs.'),
    });
  }

  onJobChange(jobId: string): void {
    this.selectedJobId.set(jobId);
    this.selectedCandidate.set(null);
    this.loadShortlist(jobId);
  }

  toggleShortlistFilter(value: boolean): void {
    this.shortlistedOnly.set(value);
    if (this.selectedJobId()) {
      this.loadShortlist(this.selectedJobId());
    }
  }

  loadShortlist(jobId: string): void {
    this.api.getJobShortlist(jobId, { shortlistedOnly: this.shortlistedOnly() }).subscribe({
      next: (res) => this.shortlist.set(res.shortlist),
      error: (err) => this.errorMsg.set(err?.error?.error || 'Failed to load shortlist.'),
    });
  }

  recompute(): void {
    const jobId = this.selectedJobId();
    if (!jobId) return;
    this.recomputing.set(true);
    this.errorMsg.set('');
    this.api.recomputeJobShortlist(jobId).subscribe({
      next: (res) => {
        this.recomputing.set(false);
        this.successMsg.set(`Recomputed BERT + Sentence-Transformer scores for ${res.recomputed} candidates.`);
        this.loadAll();
      },
      error: (err) => {
        this.recomputing.set(false);
        this.errorMsg.set(err?.error?.error || 'Recompute failed. Ensure Flask AI service is running.');
      },
    });
  }

  toggleCandidateShortlist(entry: ShortlistEntry): void {
    this.api.toggleShortlist(entry.matchId, !entry.shortlisted).subscribe({
      next: () => {
        this.successMsg.set(
          `${entry.candidate.name} ${!entry.shortlisted ? 'added to' : 'removed from'} shortlist.`
        );
        this.loadAll();
      },
      error: (err) => this.errorMsg.set(err?.error?.error || 'Failed to update shortlist.'),
    });
  }

  createJob(): void {
    if (this.jobForm.invalid) return;
    this.postingJob.set(true);
    this.errorMsg.set('');
    const raw = this.jobForm.getRawValue();
    const split = (s: string) =>
      s
        .split(',')
        .map((x) => x.trim())
        .filter(Boolean);

    this.api
      .createJob({
        title: raw.title,
        company: raw.company,
        location: raw.location,
        jobType: raw.jobType,
        description: raw.description,
        requiredSkills: split(raw.requiredSkills),
        preferredSkills: split(raw.preferredSkills),
        minExperience: 0,
      })
      .subscribe({
        next: (res) => {
          this.postingJob.set(false);
          this.showPostJob.set(false);
          this.jobForm.reset({ company: 'Apex AI Talent Labs', location: 'Remote', jobType: 'Full-Time' });
          this.selectedJobId.set(res.job._id);
          this.successMsg.set(`Published '${res.job.title}' and evaluated ${res.matchesComputed} candidates.`);
          this.loadAll();
        },
        error: (err) => {
          this.postingJob.set(false);
          this.errorMsg.set(err?.error?.error || 'Failed to create job.');
        },
      });
  }
}
