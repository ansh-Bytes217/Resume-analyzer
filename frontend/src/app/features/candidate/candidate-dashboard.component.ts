import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { PortalApiService } from '../../core/services/portal-api.service';
import {
  CandidateApplication,
  CompanyInfo,
  HackathonInfo,
  JobRecommendation,
  MatchAnalysis,
  Resume,
} from '../../core/models/portal.models';
import { D3BarDatum, D3SkillChartComponent } from '../../shared/components/d3-skill-chart.component';
import { ProfilePortalComponent } from '../profile/profile-portal.component';

@Component({
  selector: 'app-candidate-dashboard',
  standalone: true,
  imports: [CommonModule, FormsModule, D3SkillChartComponent, ProfilePortalComponent],
  template: `
    <div class="page-head">
      <div>
        <span class="chip chip-brand">Student / Candidate Workspace</span>
        <h1>My Resume, Companies &amp; Hackathons</h1>
        <p class="hint">Explore BERT-matched jobs, hiring companies, and live hackathons tailored to your resume.</p>
      </div>
      <button type="button" class="btn btn-outline btn-sm" (click)="refreshAll()">↻ Refresh All</button>
    </div>

    <!-- Workspace Navigation Tabs -->
    <nav class="workspace-tabs" aria-label="Candidate workspace sections">
      <button
        type="button"
        class="ws-tab"
        [class.active]="activeTab() === 'matches'"
        [attr.aria-pressed]="activeTab() === 'matches'"
        (click)="activeTab.set('matches')"
      >
        📄 Resume &amp; Job Matches ({{ recommendations().length }})
      </button>
      <button
        type="button"
        class="ws-tab"
        [class.active]="activeTab() === 'companies'"
        [attr.aria-pressed]="activeTab() === 'companies'"
        (click)="activeTab.set('companies')"
      >
        🏢 Companies &amp; Info ({{ companies().length }})
      </button>
      <button
        type="button"
        class="ws-tab"
        [class.active]="activeTab() === 'hackathons'"
        [attr.aria-pressed]="activeTab() === 'hackathons'"
        (click)="activeTab.set('hackathons')"
      >
        🏆 Live Hackathons ({{ hackathons().length }})
      </button>
      <button
        type="button"
        class="ws-tab"
        [class.active]="activeTab() === 'profile'"
        [attr.aria-pressed]="activeTab() === 'profile'"
        (click)="activeTab.set('profile')"
      >
        👤 My Profile &amp; Tracker
      </button>
    </nav>

    <div aria-live="polite" role="status" class="visually-hidden">{{ statusAnnouncement() }}</div>

    @if (errorMsg()) {
      <div role="alert" class="alert alert-error"><span aria-hidden="true">⚠</span><span>{{ errorMsg() }}</span></div>
    }
    @if (successMsg()) {
      <div role="status" class="alert alert-success"><span aria-hidden="true">✓</span><span>{{ successMsg() }}</span></div>
    }

    <!-- TAB 1: Resume & Job Matches -->
    @if (activeTab() === 'matches') {
      <div class="portal-layout">
        <!-- Left Sidebar: Resume & D3 Skill Profile -->
        <aside class="sidebar-col" aria-label="Resume uploader and extracted skills">
          <section class="card">
            <h2>My Resume</h2>

            <div class="segmented" role="group" aria-label="Resume input method">
              <button
                type="button"
                class="seg-btn"
                [class.active]="inputMode() === 'file'"
                [attr.aria-pressed]="inputMode() === 'file'"
                (click)="inputMode.set('file')"
              >
                Upload File
              </button>
              <button
                type="button"
                class="seg-btn"
                [class.active]="inputMode() === 'text'"
                [attr.aria-pressed]="inputMode() === 'text'"
                (click)="inputMode.set('text')"
              >
                Paste Text
              </button>
            </div>

            @if (inputMode() === 'file') {
              <div class="dropzone">
                <span aria-hidden="true" class="dz-icon">📄</span>
                <label for="resumeFile" class="dz-label">PDF, DOCX, or TXT (max 5 MB)</label>
                <input
                  id="resumeFile"
                  type="file"
                  accept=".pdf,.docx,.doc,.txt"
                  (change)="onFileSelected($event)"
                />
              </div>
              <button
                type="button"
                class="btn btn-primary full-btn"
                [disabled]="!selectedFile() || uploading()"
                (click)="uploadSelectedFile()"
              >
                {{ uploading() ? 'Analyzing with BERT...' : 'Upload & Analyze' }}
              </button>
            } @else {
              <div class="field">
                <label for="resumeText">Paste resume text</label>
                <textarea id="resumeText" rows="5" [(ngModel)]="pastedText"></textarea>
              </div>
              <button
                type="button"
                class="btn btn-primary full-btn"
                [disabled]="!pastedText.trim() || uploading()"
                (click)="uploadPastedText()"
              >
                {{ uploading() ? 'Analyzing with BERT...' : 'Analyze Text' }}
              </button>
            }

            @if (uploading()) {
              <div class="progress-wrap">
                <label for="parse-progress" class="hint">Running BERT NLP extraction...</label>
                <progress id="parse-progress" class="ai-progress"></progress>
              </div>
            }

            @if (resume(); as res) {
              <div class="parsed-summary">
                <div class="summary-meta">
                  <span class="chip chip-brand">{{ res.fileName }}</span>
                  <span class="chip chip-neutral">{{ res.parsedData.experienceYears }} yrs exp</span>
                </div>
                @if (res.parsedData.education.length) {
                  <p class="hint"><strong>Education:</strong> {{ res.parsedData.education.join(' • ') }}</p>
                }
                <h3>Detected Skills ({{ res.parsedData.skills.length }})</h3>
                <div class="chips-wrap">
                  @for (skill of res.parsedData.skills; track skill) {
                    <span class="chip chip-success">✓ {{ skill }}</span>
                  }
                </div>

                @if (skillCategoryChartData().length) {
                  <div class="chart-spacer">
                    <app-d3-skill-chart
                      [data]="skillCategoryChartData()"
                      [maxValue]="0"
                      valueSuffix=" skills"
                      accentColor="#008bdc"
                      caption="D3.js Breakdown of Extracted Resume Skills by Category"
                    />
                  </div>
                }
              </div>
            }
          </section>
        </aside>

        <!-- Right Main Column: Skill-Gap Diagnostic + Job Feed + Applications -->
        <div class="main-col">
          @if (selectedGap(); as gap) {
            <section class="card gap-card" aria-labelledby="gap-heading">
              <div class="gap-head">
                <div>
                  <span class="chip chip-brand">BERT Skill-Gap Analysis</span>
                  <h2 id="gap-heading">{{ selectedGapJobTitle() }}</h2>
                </div>
                <span class="match-pill" [class.high]="gap.overallScore >= 65">
                  {{ gap.overallScore }}% Match
                </span>
              </div>

              <div class="score-breakdown">
                <div class="metric-box">
                  <div class="metric-top"><span>BERT Contextual</span><strong>{{ gap.bertScore }}%</strong></div>
                  <div class="mini-track"><div class="mini-fill bert" [style.width.%]="gap.bertScore"></div></div>
                </div>
                <div class="metric-box">
                  <div class="metric-top"><span>Sentence-Transformer</span><strong>{{ gap.sentenceTransformerScore }}%</strong></div>
                  <div class="mini-track"><div class="mini-fill sbert" [style.width.%]="gap.sentenceTransformerScore"></div></div>
                </div>
                <div class="metric-box">
                  <div class="metric-top"><span>Skill Overlap</span><strong>{{ gap.skillScore }}%</strong></div>
                  <div class="mini-track"><div class="mini-fill skill" [style.width.%]="gap.skillScore"></div></div>
                </div>
                <div class="metric-box">
                  <div class="metric-top"><span>TF-IDF Keywords</span><strong>{{ gap.tfidfScore }}%</strong></div>
                  <div class="mini-track"><div class="mini-fill tfidf" [style.width.%]="gap.tfidfScore"></div></div>
                </div>
              </div>

              <div class="gap-split">
                <div>
                  <h3>Matched Skills</h3>
                  <div class="chips-wrap">
                    @for (s of gap.matchedSkills; track s) {
                      <span class="chip chip-success">✓ {{ s }}</span>
                    } @empty {
                      <span class="hint">None matched yet.</span>
                    }
                  </div>
                  <h3>Missing Skills</h3>
                  <div class="chips-wrap">
                    @for (s of gap.missingSkills; track s) {
                      <span class="chip chip-danger">! {{ s }}</span>
                    } @empty {
                      <span class="chip chip-success">✓ All job skills covered</span>
                    }
                  </div>
                </div>
                <div class="tips-box">
                  <h3>Personalized AI Recommendations</h3>
                  <ul>
                    @for (tip of gap.recommendations; track tip) {
                      <li>{{ tip }}</li>
                    }
                  </ul>
                </div>
              </div>
            </section>
          }

          <section class="feed-section" aria-labelledby="recs-heading">
            <div class="feed-head">
              <h2 id="recs-heading">Recommended Internships &amp; Jobs ({{ recommendations().length }})</h2>
              <span class="hint">Sorted by AI relevance &amp; past applications</span>
            </div>

            <div class="feed-list">
              @for (job of recommendations(); track job.jobId) {
                <article class="card job-listing">
                  <div class="listing-top">
                    <div>
                      <span class="hiring-badge">📈 Actively hiring • #{{ job.rank }} Match</span>
                      <h3>{{ job.title }}</h3>
                      <p class="company-sub">{{ job.company }} • 📍 {{ job.location }}</p>
                    </div>
                    <span class="match-pill" [class.high]="job.overallScore >= 65">
                      {{ job.overallScore }}% AI Match
                    </span>
                  </div>

                  <div class="mini-scores">
                    <span>BERT: <strong>{{ job.bertScore }}%</strong></span>
                    <span>SBERT: <strong>{{ job.sentenceTransformerScore }}%</strong></span>
                    <span>Skills: <strong>{{ job.skillScore }}%</strong></span>
                  </div>

                  <div class="chips-wrap">
                    @for (m of job.matchedSkills.slice(0, 5); track m) {
                      <span class="chip chip-success">✓ {{ m }}</span>
                    }
                    @for (miss of job.missingSkills.slice(0, 3); track miss) {
                      <span class="chip chip-danger">! {{ miss }}</span>
                    }
                  </div>

                  <div class="listing-footer">
                    <button
                      type="button"
                      class="btn btn-outline btn-sm"
                      (click)="inspectSkillGap(job.jobId, job.title)"
                    >
                      Skill-Gap Details
                    </button>
                    <button
                      type="button"
                      class="btn btn-primary btn-sm"
                      [disabled]="job.alreadyApplied || applyingJobId() === job.jobId"
                      (click)="apply(job)"
                    >
                      {{ job.alreadyApplied ? '✓ Applied' : applyingJobId() === job.jobId ? 'Applying...' : 'Apply now' }}
                    </button>
                  </div>
                </article>
              } @empty {
                <div class="card">
                  <p class="hint">Upload or paste your resume on the left to unlock smart AI job recommendations.</p>
                </div>
              }
            </div>
          </section>

          <section class="card" aria-labelledby="apps-heading">
            <h2 id="apps-heading">My Applications ({{ applications().length }})</h2>
            @if (applications().length) {
              <div class="table-wrap">
                <table>
                  <caption>Your submitted applications and shortlist status</caption>
                  <thead>
                    <tr>
                      <th scope="col">Profile</th>
                      <th scope="col">Company</th>
                      <th scope="col">Location</th>
                      <th scope="col">Application Status</th>
                      <th scope="col">Applied On</th>
                    </tr>
                  </thead>
                  <tbody>
                    @for (app of applications(); track app._id) {
                      <tr>
                        <td><strong>{{ app.jobId.title }}</strong></td>
                        <td>{{ app.jobId.company }}</td>
                        <td>{{ app.jobId.location }}</td>
                        <td>
                          <span
                            class="chip"
                            [class.chip-success]="app.status === 'shortlisted'"
                            [class.chip-brand]="app.status === 'applied' || app.status === 'reviewed'"
                            [class.chip-danger]="app.status === 'rejected'"
                          >
                            {{ app.status === 'shortlisted' ? '✓ ' : '' }}{{ app.status }}
                          </span>
                        </td>
                        <td>{{ app.createdAt | date: 'mediumDate' }}</td>
                      </tr>
                    }
                  </tbody>
                </table>
              </div>
            } @else {
              <p class="hint">You haven't applied to any roles yet.</p>
            }
          </section>
        </div>
      </div>
    }

    <!-- TAB 2: Companies & Info -->
    @if (activeTab() === 'companies') {
      <section aria-labelledby="companies-heading">
        <div class="explore-toolbar card">
          <div>
            <h2 id="companies-heading">Hiring Companies &amp; Tech Profiles</h2>
            <p class="hint">Inspect tech stacks, work culture, company background, and currently open positions.</p>
          </div>
          <div class="filter-controls">
            <div class="search-box">
              <label for="companySearch" class="visually-hidden">Search companies or tech stack</label>
              <input
                id="companySearch"
                type="search"
                [ngModel]="companyQuery()"
                (ngModelChange)="companyQuery.set($event)"
                placeholder="Search company or stack (e.g. BERT, FinTech)..."
              />
            </div>
            <div class="pill-group" role="group" aria-label="Filter companies by industry">
              @for (ind of companyIndustries(); track ind) {
                <button
                  type="button"
                  class="filter-pill"
                  [class.active]="selectedIndustry() === ind"
                  [attr.aria-pressed]="selectedIndustry() === ind"
                  (click)="selectedIndustry.set(ind)"
                >
                  {{ ind }}
                </button>
              }
            </div>
          </div>
        </div>

        <div class="explore-grid">
          @for (comp of filteredCompanies(); track comp._id) {
            <article class="card company-card">
              <div class="company-head">
                <div class="company-identity">
                  <span class="company-logo" [style.background]="comp.brandColor" aria-hidden="true">
                    {{ comp.logoInitials }}
                  </span>
                  <div>
                    <h3>{{ comp.name }}</h3>
                    <p class="hint">{{ comp.tagline }}</p>
                  </div>
                </div>
                <span class="chip chip-brand">{{ comp.hiringStatus }}</span>
              </div>

              <div class="meta-line">
                <span>🏭 {{ comp.industry }}</span>
                <span>📍 {{ comp.location }}</span>
                <span>👥 {{ comp.size }}</span>
                <span>📅 Est. {{ comp.foundedYear }}</span>
              </div>

              <p class="comp-desc">{{ comp.description }}</p>

              <div>
                <h4 class="sub-label">Core Tech Stack</h4>
                <div class="chips-wrap">
                  @for (tech of comp.techStack; track tech) {
                    <span class="chip chip-neutral">{{ tech }}</span>
                  }
                </div>
              </div>

              <div>
                <h4 class="sub-label">Culture &amp; Perks</h4>
                <div class="chips-wrap">
                  @for (perk of comp.cultureHighlights; track perk) {
                    <span class="chip chip-success">✓ {{ perk }}</span>
                  }
                </div>
              </div>

              <div class="company-footer">
                <span class="open-roles-tag">
                  {{ comp.openRolesCount }} Open {{ comp.openRolesCount === 1 ? 'Role' : 'Roles' }}
                </span>
                @if (comp.openRolesCount > 0) {
                  <button
                    type="button"
                    class="btn btn-outline btn-sm"
                    (click)="toggleCompanyJobs(comp._id)"
                  >
                    {{ expandedCompanyId() === comp._id ? 'Hide Open Roles' : 'View Open Roles' }}
                  </button>
                }
              </div>

              @if (expandedCompanyId() === comp._id && comp.openJobs.length) {
                <div class="inline-roles">
                  @for (oj of comp.openJobs; track oj._id) {
                    <div class="inline-role-row">
                      <div>
                        <strong>{{ oj.title }}</strong>
                        <div class="hint">{{ oj.jobType }} • {{ oj.location }}</div>
                      </div>
                      <button
                        type="button"
                        class="btn btn-primary btn-sm"
                        (click)="jumpToJobAnalysis(oj._id!, oj.title!)"
                      >
                        Check Match
                      </button>
                    </div>
                  }
                </div>
              }
            </article>
          } @empty {
            <div class="card"><p class="hint">No companies match your search filter.</p></div>
          }
        </div>
      </section>
    }

    <!-- TAB 3: Live Hackathons -->
    @if (activeTab() === 'hackathons') {
      <section aria-labelledby="hackathons-heading">
        <div class="explore-toolbar card">
          <div>
            <h2 id="hackathons-heading">Ongoing &amp; Upcoming Hackathons</h2>
            <p class="hint">
              Compete in national tech hackathons, win PPI internships, and see how well your resume skills match each track.
            </p>
          </div>
          <div class="filter-controls">
            <div class="search-box">
              <label for="hackSearch" class="visually-hidden">Search hackathons by theme or skill</label>
              <input
                id="hackSearch"
                type="search"
                [ngModel]="hackathonQuery()"
                (ngModelChange)="hackathonQuery.set($event)"
                placeholder="Search hackathons or skills (e.g. BERT, MEAN, FinTech)..."
              />
            </div>
            <div class="pill-group" role="group" aria-label="Filter hackathons by mode">
              @for (m of ['All', 'Online', 'Hybrid', 'In-Person']; track m) {
                <button
                  type="button"
                  class="filter-pill"
                  [class.active]="selectedHackMode() === m"
                  [attr.aria-pressed]="selectedHackMode() === m"
                  (click)="selectedHackMode.set(m)"
                >
                  {{ m }}
                </button>
              }
            </div>
          </div>
        </div>

        <div class="explore-grid">
          @for (hack of filteredHackathons(); track hack._id) {
            <article class="card hack-card">
              <div class="hack-top">
                <div class="hack-badges">
                  <span
                    class="chip"
                    [class.chip-success]="hack.status === 'Open'"
                    [class.chip-warning]="hack.status === 'Closing Soon'"
                    [class.chip-brand]="hack.status === 'Upcoming'"
                  >
                    {{ hack.status }}
                  </span>
                  <span class="chip chip-neutral">{{ hack.mode }}</span>
                </div>
                @if (hack.skillFitScore !== null) {
                  <span class="match-pill" [class.high]="hack.skillFitScore >= 60">
                    {{ hack.skillFitScore }}% Skill Fit
                  </span>
                }
              </div>

              <h3>{{ hack.title }}</h3>
              <p class="company-sub">Organized by {{ hack.organizer }} • {{ hack.theme }}</p>

              <p class="comp-desc">{{ hack.description }}</p>

              <div class="hack-facts">
                <div><strong>🏆 Prize:</strong> {{ hack.prizePool }}</div>
                <div><strong>📍 Venue:</strong> {{ hack.location }}</div>
                <div><strong>👥 Team:</strong> {{ hack.teamSize }}</div>
                <div><strong>🎓 Eligibility:</strong> {{ hack.eligibility }}</div>
                <div><strong>⏳ Register by:</strong> {{ hack.registrationDeadline | date: 'mediumDate' }}</div>
                <div>
                  <strong>📅 Dates:</strong>
                  {{ hack.startDate | date: 'MMM d' }} – {{ hack.endDate | date: 'MMM d, y' }}
                </div>
              </div>

              <div>
                <h4 class="sub-label">Required Skills (Compared with Your Resume)</h4>
                <div class="chips-wrap">
                  @for (s of hack.matchedSkills; track s) {
                    <span class="chip chip-success">✓ {{ s }}</span>
                  }
                  @for (s of hack.missingSkills; track s) {
                    <span class="chip chip-danger">! {{ s }}</span>
                  }
                  @if (!hack.matchedSkills.length && !hack.missingSkills.length) {
                    @for (s of hack.requiredSkills; track s) {
                      <span class="chip chip-neutral">{{ s }}</span>
                    }
                  }
                </div>
              </div>

              <div class="hack-footer">
                <span class="hint">👤 {{ hack.registeredCount }} registered</span>
                <button
                  type="button"
                  class="btn btn-sm"
                  [class.btn-success]="hack.isRegistered"
                  [class.btn-primary]="!hack.isRegistered"
                  [disabled]="registeringHackId() === hack._id"
                  (click)="toggleHackathonRegistration(hack)"
                >
                  {{
                    registeringHackId() === hack._id
                      ? 'Updating...'
                      : hack.isRegistered
                        ? '✓ Registered (Click to Cancel)'
                        : 'Register Now'
                  }}
                </button>
              </div>
            </article>
          } @empty {
            <div class="card"><p class="hint">No hackathons match your filter.</p></div>
          }
        </div>
      </section>
    }
    <!-- TAB 4: Personal Profile, Resume & Application Tracker -->
    @if (activeTab() === 'profile') {
      <app-profile-portal [embedded]="true" />
    }
  `,
  styles: [
    `
      .page-head {
        display: flex;
        justify-content: space-between;
        align-items: flex-start;
        gap: 1rem;
        flex-wrap: wrap;
        margin-bottom: 1rem;
      }
      .page-head h1 {
        margin: 0.35rem 0 0.2rem;
        font-size: clamp(1.5rem, 1.2rem + 0.9vw, 1.9rem);
      }
      .workspace-tabs {
        display: flex;
        flex-wrap: wrap;
        gap: 0.5rem;
        border-bottom: 1px solid var(--border-subtle);
        padding-bottom: 0.75rem;
        margin-bottom: 1.25rem;
      }
      .ws-tab {
        min-block-size: 42px;
        padding: 0.5rem 1.05rem;
        border-radius: 999px;
        border: 1px solid #d1d5db;
        background: #ffffff;
        color: var(--text-secondary);
        font: inherit;
        font-size: 0.9rem;
        font-weight: 700;
        cursor: pointer;
        transition: background-color 0.15s ease, color 0.15s ease, border-color 0.15s ease;
      }
      .ws-tab.active,
      .ws-tab:hover {
        background: var(--brand-primary);
        border-color: var(--brand-primary);
        color: #ffffff;
      }
      .portal-layout {
        display: grid;
        grid-template-columns: minmax(290px, 360px) minmax(0, 1fr);
        gap: 1.25rem;
        align-items: start;
      }
      @media (max-width: 900px) {
        .portal-layout {
          grid-template-columns: 1fr;
        }
      }
      .sidebar-col h2 {
        margin: 0 0 0.9rem;
        font-size: 1.15rem;
      }
      .segmented {
        display: grid;
        grid-template-columns: 1fr 1fr;
        gap: 0.3rem;
        padding: 0.25rem;
        background: #f3f4f6;
        border-radius: 8px;
        margin-bottom: 0.9rem;
      }
      .seg-btn {
        min-block-size: 36px;
        border: none;
        border-radius: 6px;
        background: transparent;
        font: inherit;
        font-size: 0.85rem;
        font-weight: 600;
        color: var(--text-secondary);
        cursor: pointer;
      }
      .seg-btn.active {
        background: #ffffff;
        color: var(--brand-primary);
        box-shadow: var(--shadow-sm);
      }
      .dropzone {
        border: 2px dashed #bae6fd;
        background: var(--bg-ice);
        border-radius: 10px;
        padding: 1rem;
        text-align: center;
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: 0.45rem;
        margin-bottom: 0.85rem;
      }
      .dz-icon {
        font-size: 1.5rem;
      }
      .dz-label {
        font-size: 0.84rem;
        font-weight: 600;
      }
      .full-btn {
        width: 100%;
      }
      .progress-wrap {
        margin-top: 0.85rem;
        display: grid;
        gap: 0.3rem;
      }
      .parsed-summary {
        margin-top: 1.15rem;
        padding-top: 1rem;
        border-top: 1px solid var(--border-subtle);
      }
      .summary-meta,
      .chips-wrap {
        display: flex;
        flex-wrap: wrap;
        gap: 0.4rem;
        margin-bottom: 0.65rem;
      }
      .parsed-summary h3 {
        margin: 0.5rem 0;
        font-size: 0.95rem;
      }
      .chart-spacer {
        margin-top: 0.85rem;
      }
      .main-col {
        display: flex;
        flex-direction: column;
        gap: 1.25rem;
      }
      .gap-card {
        border-left: 4px solid var(--brand-primary);
      }
      .gap-head {
        display: flex;
        justify-content: space-between;
        align-items: center;
        gap: 0.85rem;
        flex-wrap: wrap;
        margin-bottom: 0.9rem;
      }
      .gap-head h2 {
        margin: 0.3rem 0 0;
        font-size: 1.25rem;
      }
      .match-pill {
        padding: 0.32rem 0.8rem;
        border-radius: 999px;
        font-weight: 700;
        font-size: 0.84rem;
        background: var(--warning-soft);
        color: #92400e;
        border: 1px solid #fde68a;
      }
      .match-pill.high {
        background: var(--success-soft);
        color: #166534;
        border-color: #bbf7d0;
      }
      .score-breakdown {
        display: grid;
        grid-template-columns: repeat(auto-fit, minmax(150px, 1fr));
        gap: 0.7rem;
        margin-bottom: 1rem;
      }
      .metric-box {
        background: var(--bg-elevated);
        border: 1px solid #e0f2fe;
        border-radius: 8px;
        padding: 0.65rem 0.85rem;
      }
      .metric-top {
        display: flex;
        justify-content: space-between;
        font-size: 0.8rem;
        margin-bottom: 0.35rem;
      }
      .mini-track {
        height: 6px;
        border-radius: 999px;
        background: #e5e7eb;
        overflow: hidden;
      }
      .mini-fill {
        height: 100%;
        border-radius: 999px;
      }
      .mini-fill.bert { background: #008bdc; }
      .mini-fill.sbert { background: #006bc2; }
      .mini-fill.skill { background: #16a34a; }
      .mini-fill.tfidf { background: #d97706; }
      .gap-split {
        display: grid;
        grid-template-columns: repeat(auto-fit, minmax(230px, 1fr));
        gap: 1rem;
      }
      .gap-split h3 {
        margin: 0.4rem 0;
        font-size: 0.94rem;
      }
      .tips-box {
        background: var(--bg-elevated);
        border: 1px solid #e0f2fe;
        border-radius: 10px;
        padding: 0.85rem 1rem;
      }
      .tips-box ul {
        margin: 0;
        padding-left: 1.15rem;
        display: grid;
        gap: 0.4rem;
        font-size: 0.88rem;
        color: var(--text-secondary);
      }
      .feed-head {
        display: flex;
        justify-content: space-between;
        align-items: baseline;
        flex-wrap: wrap;
        gap: 0.5rem;
        margin-bottom: 0.85rem;
      }
      .feed-head h2 {
        margin: 0;
        font-size: 1.25rem;
      }
      .feed-list {
        display: grid;
        gap: 1rem;
      }
      .job-listing {
        display: flex;
        flex-direction: column;
        gap: 0.65rem;
      }
      .listing-top {
        display: flex;
        justify-content: space-between;
        align-items: flex-start;
        gap: 0.75rem;
        flex-wrap: wrap;
      }
      .hiring-badge {
        display: inline-block;
        font-size: 0.74rem;
        font-weight: 700;
        color: #0369a1;
        background: #f0f9ff;
        border: 1px solid #bae6fd;
        padding: 0.16rem 0.5rem;
        border-radius: 6px;
      }
      .listing-top h3 {
        margin: 0.3rem 0 0.1rem;
        font-size: 1.1rem;
      }
      .company-sub {
        margin: 0;
        font-size: 0.86rem;
        color: var(--text-muted);
        font-weight: 600;
      }
      .mini-scores {
        display: flex;
        flex-wrap: wrap;
        gap: 1rem;
        font-size: 0.82rem;
        color: var(--text-secondary);
      }
      .listing-footer {
        display: flex;
        justify-content: flex-end;
        gap: 0.6rem;
        padding-top: 0.65rem;
        border-top: 1px solid #f3f4f6;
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
        font-size: 0.84rem;
        color: var(--text-muted);
        margin-bottom: 0.5rem;
      }
      th,
      td {
        text-align: left;
        padding: 0.7rem;
        border-bottom: 1px solid var(--border-subtle);
      }
      /* Companies & Hackathons Views */
      .explore-toolbar {
        margin-bottom: 1.25rem;
        display: flex;
        flex-direction: column;
        gap: 0.9rem;
      }
      .explore-toolbar h2 {
        margin: 0 0 0.2rem;
      }
      .filter-controls {
        display: flex;
        justify-content: space-between;
        align-items: center;
        flex-wrap: wrap;
        gap: 0.85rem;
      }
      .search-box {
        flex: 1 1 260px;
        max-width: 420px;
      }
      .pill-group {
        display: flex;
        flex-wrap: wrap;
        gap: 0.45rem;
      }
      .filter-pill {
        min-block-size: 36px;
        padding: 0.25rem 0.85rem;
        border-radius: 999px;
        border: 1px solid #d1d5db;
        background: #ffffff;
        color: var(--text-secondary);
        font: inherit;
        font-size: 0.84rem;
        font-weight: 600;
        cursor: pointer;
      }
      .filter-pill.active,
      .filter-pill:hover {
        background: var(--brand-primary);
        border-color: var(--brand-primary);
        color: #ffffff;
      }
      .explore-grid {
        display: grid;
        grid-template-columns: repeat(auto-fit, minmax(330px, 1fr));
        gap: 1.2rem;
      }
      .company-card,
      .hack-card {
        display: flex;
        flex-direction: column;
        gap: 0.75rem;
      }
      .company-head {
        display: flex;
        justify-content: space-between;
        align-items: flex-start;
        gap: 0.75rem;
      }
      .company-identity {
        display: flex;
        align-items: center;
        gap: 0.75rem;
      }
      .company-logo {
        width: 46px;
        height: 46px;
        border-radius: 12px;
        flex-shrink: 0;
        display: grid;
        place-items: center;
        color: #ffffff;
        font-weight: 800;
        font-size: 1rem;
      }
      .company-identity h3 {
        margin: 0;
        font-size: 1.12rem;
      }
      .meta-line {
        display: flex;
        flex-wrap: wrap;
        gap: 0.75rem;
        font-size: 0.82rem;
        color: var(--text-secondary);
        font-weight: 500;
      }
      .comp-desc {
        margin: 0;
        font-size: 0.9rem;
        color: var(--text-secondary);
      }
      .sub-label {
        margin: 0 0 0.4rem;
        font-size: 0.8rem;
        text-transform: uppercase;
        letter-spacing: 0.03em;
        color: var(--text-muted);
      }
      .company-footer,
      .hack-footer {
        margin-top: auto;
        padding-top: 0.75rem;
        border-top: 1px solid #f1f5f9;
        display: flex;
        justify-content: space-between;
        align-items: center;
        gap: 0.75rem;
      }
      .open-roles-tag {
        font-weight: 700;
        font-size: 0.88rem;
        color: var(--brand-primary);
      }
      .inline-roles {
        display: grid;
        gap: 0.5rem;
        background: var(--bg-elevated);
        border: 1px solid #dbeafe;
        border-radius: 10px;
        padding: 0.75rem;
      }
      .inline-role-row {
        display: flex;
        justify-content: space-between;
        align-items: center;
        gap: 0.65rem;
        padding-bottom: 0.45rem;
        border-bottom: 1px solid #e5e7eb;
      }
      .inline-role-row:last-child {
        padding-bottom: 0;
        border-bottom: none;
      }
      .hack-top {
        display: flex;
        justify-content: space-between;
        align-items: center;
        gap: 0.5rem;
        flex-wrap: wrap;
      }
      .hack-badges {
        display: flex;
        gap: 0.4rem;
      }
      .hack-card h3 {
        margin: 0.15rem 0 0;
        font-size: 1.12rem;
      }
      .hack-facts {
        display: grid;
        grid-template-columns: repeat(auto-fit, minmax(175px, 1fr));
        gap: 0.45rem 0.75rem;
        background: var(--bg-elevated);
        border: 1px solid #e5e7eb;
        border-radius: 10px;
        padding: 0.75rem;
        font-size: 0.82rem;
        color: var(--text-secondary);
      }
    `,
  ],
})
export class CandidateDashboardComponent implements OnInit {
  private readonly api = inject(PortalApiService);

  readonly activeTab = signal<'matches' | 'companies' | 'hackathons' | 'profile'>('matches');
  readonly resume = signal<Resume | null>(null);
  readonly recommendations = signal<JobRecommendation[]>([]);
  readonly applications = signal<CandidateApplication[]>([]);
  readonly companies = signal<CompanyInfo[]>([]);
  readonly hackathons = signal<HackathonInfo[]>([]);
  readonly selectedGap = signal<MatchAnalysis | null>(null);
  readonly selectedGapJobTitle = signal('');

  readonly companyQuery = signal('');
  readonly selectedIndustry = signal('All');
  readonly expandedCompanyId = signal<string | null>(null);

  readonly hackathonQuery = signal('');
  readonly selectedHackMode = signal('All');
  readonly registeringHackId = signal<string | null>(null);

  readonly inputMode = signal<'file' | 'text'>('file');
  readonly selectedFile = signal<File | null>(null);
  readonly uploading = signal(false);
  readonly applyingJobId = signal<string | null>(null);
  readonly errorMsg = signal('');
  readonly successMsg = signal('');
  readonly statusAnnouncement = signal('');

  pastedText = '';

  readonly companyIndustries = computed(() => {
    const set = new Set(this.companies().map((c) => c.industry));
    return ['All', ...Array.from(set)];
  });

  readonly filteredCompanies = computed(() => {
    const q = this.companyQuery().toLowerCase().trim();
    const ind = this.selectedIndustry();
    return this.companies().filter((c) => {
      if (ind !== 'All' && c.industry !== ind) return false;
      if (!q) return true;
      const hay = `${c.name} ${c.tagline} ${c.description} ${c.techStack.join(' ')}`.toLowerCase();
      return hay.includes(q);
    });
  });

  readonly filteredHackathons = computed(() => {
    const q = this.hackathonQuery().toLowerCase().trim();
    const mode = this.selectedHackMode();
    return this.hackathons().filter((h) => {
      if (mode !== 'All' && h.mode !== mode) return false;
      if (!q) return true;
      const hay = `${h.title} ${h.organizer} ${h.theme} ${h.description} ${h.requiredSkills.join(' ')}`.toLowerCase();
      return hay.includes(q);
    });
  });

  readonly skillCategoryChartData = computed<D3BarDatum[]>(() => {
    const parsed = this.resume()?.parsedData;
    const breakdown = parsed?.categoryBreakdown || {};
    const entries = Object.entries(breakdown);
    if (entries.length) {
      return entries.map(([label, value]) => ({ label, value }));
    }
    const skills = parsed?.skills || [];
    if (!skills.length) return [];
    const categoryMap: Record<string, string> = {
      Angular: 'Frontend', React: 'Frontend', HTML5: 'Frontend', CSS3: 'Frontend', RxJS: 'Frontend',
      'Chart.js': 'Visualization', 'D3.js': 'Visualization',
      'Node.js': 'Backend', 'Express.js': 'Backend', Flask: 'Backend', Django: 'Backend', 'REST API': 'Backend',
      MongoDB: 'Databases', PostgreSQL: 'Databases', MySQL: 'Databases', Redis: 'Databases', SQL: 'Databases',
      BERT: 'AI & NLP', 'Sentence Transformers': 'AI & NLP', 'Natural Language Processing': 'AI & NLP',
      'Scikit-learn': 'AI & NLP', Pandas: 'Data Science', PyTorch: 'AI & NLP', TensorFlow: 'AI & NLP',
      Docker: 'DevOps & Cloud', AWS: 'DevOps & Cloud', Azure: 'DevOps & Cloud', Git: 'DevOps & Cloud', 'CI/CD': 'DevOps & Cloud',
    };
    const counts = new Map<string, number>();
    for (const s of skills) {
      const cat = categoryMap[s] || 'Languages & Core';
      counts.set(cat, (counts.get(cat) || 0) + 1);
    }
    return Array.from(counts.entries()).map(([label, value]) => ({ label, value }));
  });

  ngOnInit(): void {
    this.refreshAll();
  }

  refreshAll(): void {
    this.loadResume();
    this.loadRecommendations();
    this.loadApplications();
    this.loadCompanies();
    this.loadHackathons();
  }

  toggleCompanyJobs(companyId: string): void {
    this.expandedCompanyId.set(this.expandedCompanyId() === companyId ? null : companyId);
  }

  jumpToJobAnalysis(jobId: string, title: string): void {
    this.activeTab.set('matches');
    this.inspectSkillGap(jobId, title);
  }

  toggleHackathonRegistration(hack: HackathonInfo): void {
    this.registeringHackId.set(hack._id);
    this.errorMsg.set('');
    this.api.registerForHackathon(hack._id).subscribe({
      next: (res) => {
        this.registeringHackId.set(null);
        this.hackathons.update((list) =>
          list.map((h) =>
            h._id === hack._id
              ? { ...h, isRegistered: res.isRegistered, registeredCount: res.registeredCount }
              : h
          )
        );
        this.successMsg.set(
          res.isRegistered
            ? `Registered for ${hack.title}!`
            : `Cancelled registration for ${hack.title}.`
        );
      },
      error: (err) => {
        this.registeringHackId.set(null);
        this.errorMsg.set(err?.error?.error || 'Could not update hackathon registration.');
      },
    });
  }

  onFileSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    this.selectedFile.set(input.files?.[0] ?? null);
  }

  uploadSelectedFile(): void {
    const file = this.selectedFile();
    if (!file) return;
    this.uploading.set(true);
    this.errorMsg.set('');
    this.successMsg.set('');
    this.api.uploadResumeFile(file).subscribe({
      next: (res) => {
        this.uploading.set(false);
        this.resume.set(res.resume);
        this.successMsg.set(`Resume parsed! Computed AI similarity against ${res.matchesComputed} open jobs.`);
        this.statusAnnouncement.set('Resume parsed and job recommendations updated.');
        this.loadRecommendations();
        this.loadHackathons();
      },
      error: (err) => {
        this.uploading.set(false);
        this.errorMsg.set(err?.error?.error || 'Failed to parse resume file.');
      },
    });
  }

  uploadPastedText(): void {
    if (!this.pastedText.trim()) return;
    this.uploading.set(true);
    this.errorMsg.set('');
    this.successMsg.set('');
    this.api.uploadResumeText(this.pastedText.trim()).subscribe({
      next: (res) => {
        this.uploading.set(false);
        this.resume.set(res.resume);
        this.successMsg.set(`Resume text analyzed! Computed AI similarity against ${res.matchesComputed} open jobs.`);
        this.statusAnnouncement.set('Resume text analyzed and job recommendations updated.');
        this.loadRecommendations();
        this.loadHackathons();
      },
      error: (err) => {
        this.uploading.set(false);
        this.errorMsg.set(err?.error?.error || 'Failed to analyze resume text.');
      },
    });
  }

  inspectSkillGap(jobId: string, title: string): void {
    const res = this.resume();
    if (!res) return;
    this.api.getSkillGap(res._id, jobId).subscribe({
      next: (data) => {
        this.selectedGap.set(data.match);
        this.selectedGapJobTitle.set(title);
      },
      error: (err) => {
        this.errorMsg.set(err?.error?.error || 'Could not compute skill-gap analysis.');
      },
    });
  }

  apply(job: JobRecommendation): void {
    this.applyingJobId.set(job.jobId);
    this.errorMsg.set('');
    this.api.applyToJob(job.jobId).subscribe({
      next: (res) => {
        this.applyingJobId.set(null);
        this.successMsg.set(`Applied to ${job.title} — status: ${res.application.status}`);
        this.loadRecommendations();
        this.loadApplications();
      },
      error: (err) => {
        this.applyingJobId.set(null);
        this.errorMsg.set(err?.error?.error || 'Application failed.');
      },
    });
  }

  private loadResume(): void {
    this.api.getMyResume().subscribe({
      next: (res) => this.resume.set(res.resume),
      error: () => this.resume.set(null),
    });
  }

  private loadRecommendations(): void {
    this.api.getJobRecommendations().subscribe({
      next: (res) => {
        this.recommendations.set(res.recommendations);
        if (res.recommendations.length && !this.selectedGap()) {
          const top = res.recommendations[0];
          this.selectedGap.set(top);
          this.selectedGapJobTitle.set(top.title);
        }
      },
      error: () => this.recommendations.set([]),
    });
  }

  private loadApplications(): void {
    this.api.getMyApplications().subscribe({
      next: (res) => this.applications.set(res.applications),
      error: () => this.applications.set([]),
    });
  }

  private loadCompanies(): void {
    this.api.getCompanies().subscribe({
      next: (res) => this.companies.set(res.companies),
      error: () => this.companies.set([]),
    });
  }

  private loadHackathons(): void {
    this.api.getHackathons().subscribe({
      next: (res) => this.hackathons.set(res.hackathons),
      error: () => this.hackathons.set([]),
    });
  }
}
