import { Component, Input, OnInit, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, FormsModule, ReactiveFormsModule, Validators } from '@angular/forms';
import { AuthService } from '../../core/services/auth.service';
import { PortalApiService } from '../../core/services/portal-api.service';
import {
  CandidateApplication,
  HackathonInfo,
  Resume,
} from '../../core/models/portal.models';

@Component({
  selector: 'app-profile-portal',
  standalone: true,
  imports: [CommonModule, FormsModule, ReactiveFormsModule],
  template: `
    @if (!embedded) {
      <div class="profile-banner card">
        <div class="banner-left">
          @if (auth.currentUser()?.avatarUrl; as pic) {
            <img [src]="pic" [alt]="auth.currentUser()?.name" class="profile-avatar-img" referrerpolicy="no-referrer" />
          } @else {
            <span class="profile-avatar" aria-hidden="true">{{ initials() }}</span>
          }
          <div>
            <div class="badge-row">
              <span class="chip chip-brand">
                {{ auth.userRole() === 'recruiter' ? 'Employer Account' : 'Student / Candidate Account' }}
              </span>
              @if (auth.currentUser()?.authProvider === 'google') {
                <span class="chip chip-success">✓ Google Connected</span>
              }
            </div>
            <h1>{{ auth.currentUser()?.name }}</h1>
            <p class="hint">
              {{ auth.currentUser()?.email }}
              @if (auth.currentUser()?.headline) {
                • {{ auth.currentUser()?.headline }}
              }
            </p>
          </div>
        </div>
      </div>
    }

    @if (errorMsg()) {
      <div role="alert" class="alert alert-error"><span aria-hidden="true">⚠</span><span>{{ errorMsg() }}</span></div>
    }
    @if (successMsg()) {
      <div role="status" class="alert alert-success"><span aria-hidden="true">✓</span><span>{{ successMsg() }}</span></div>
    }

    <div class="portal-grid">
      <!-- Editable Profile Form -->
      <section class="card" aria-labelledby="profile-form-heading">
        <div class="card-head">
          <div>
            <h2 id="profile-form-heading">Personal &amp; Career Details</h2>
            <p class="hint">Keep your contact, academic, and profile links up to date.</p>
          </div>
        </div>

        <form [formGroup]="profileForm" (ngSubmit)="saveProfile()">
          <div class="form-grid">
            <div class="field">
              <label for="pfName">Full Name <span aria-hidden="true">*</span></label>
              <input id="pfName" type="text" formControlName="name" required />
            </div>

            <div class="field">
              <label for="pfHeadline">Profile Headline</label>
              <input id="pfHeadline" type="text" formControlName="headline" />
            </div>

            <div class="field">
              <label for="pfPhone">Phone Number</label>
              <input id="pfPhone" type="text" formControlName="phone" autocomplete="tel" />
            </div>

            <div class="field">
              <label for="pfLocation">City / Location</label>
              <input id="pfLocation" type="text" formControlName="location" />
            </div>

            @if (auth.userRole() === 'candidate') {
              <div class="field">
                <label for="pfCollege">College / University</label>
                <input id="pfCollege" type="text" formControlName="college" />
              </div>

              <div class="field">
                <label for="pfDegree">Degree &amp; Branch</label>
                <input id="pfDegree" type="text" formControlName="degree" />
              </div>

              <div class="field">
                <label for="pfGradYear">Graduation Year</label>
                <input id="pfGradYear" type="text" formControlName="graduationYear" />
              </div>
            } @else {
              <div class="field">
                <label for="pfCompany">Company / Organization</label>
                <input id="pfCompany" type="text" formControlName="company" />
              </div>
            }

            <div class="field">
              <label for="pfLinkedin">LinkedIn URL</label>
              <input id="pfLinkedin" type="text" formControlName="linkedinUrl" />
            </div>

            @if (auth.userRole() === 'candidate') {
              <div class="field">
                <label for="pfGithub">GitHub URL</label>
                <input id="pfGithub" type="text" formControlName="githubUrl" />
              </div>

              <div class="field">
                <label for="pfPortfolio">Portfolio / Website</label>
                <input id="pfPortfolio" type="text" formControlName="portfolioUrl" />
              </div>
            }
          </div>

          <div class="field">
            <label for="pfBio">About / Summary</label>
            <textarea id="pfBio" rows="3" formControlName="bio"></textarea>
          </div>

          <button type="submit" class="btn btn-primary" [disabled]="savingProfile()">
            {{ savingProfile() ? 'Saving...' : 'Save Profile Changes' }}
          </button>
        </form>
      </section>

      <!-- Candidate Resume Upload & Quick Snapshot -->
      @if (auth.userRole() === 'candidate') {
        <section class="card" aria-labelledby="resume-portal-heading">
          <h2 id="resume-portal-heading">My Resume Manager</h2>
          <p class="hint">Upload or update your resume here — BERT scores &amp; job matches refresh automatically.</p>

          <div class="segmented" role="group" aria-label="Resume upload mode">
            <button
              type="button"
              class="seg-btn"
              [class.active]="inputMode() === 'file'"
              [attr.aria-pressed]="inputMode() === 'file'"
              (click)="inputMode.set('file')"
            >
              Upload PDF / DOCX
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
              <label for="pfResumeFile" class="dz-label">Choose PDF, DOCX, or TXT resume</label>
              <input
                id="pfResumeFile"
                type="file"
                accept=".pdf,.docx,.doc,.txt"
                (change)="onFileSelected($event)"
              />
            </div>
            <button
              type="button"
              class="btn btn-primary full-btn"
              [disabled]="!selectedFile() || uploading()"
              (click)="uploadFile()"
            >
              {{ uploading() ? 'Parsing & Scoring with BERT...' : 'Upload & Update Resume' }}
            </button>
          } @else {
            <div class="field">
              <label for="pfResumeText">Paste updated resume text</label>
              <textarea id="pfResumeText" rows="5" [(ngModel)]="pastedText"></textarea>
            </div>
            <button
              type="button"
              class="btn btn-primary full-btn"
              [disabled]="!pastedText.trim() || uploading()"
              (click)="uploadText()"
            >
              {{ uploading() ? 'Parsing & Scoring with BERT...' : 'Update Resume Text' }}
            </button>
          }

          @if (uploading()) {
            <div class="progress-wrap">
              <progress class="ai-progress" aria-label="Analyzing resume"></progress>
            </div>
          }

          @if (resume(); as res) {
            <div class="resume-snapshot">
              <div class="meta-chips">
                <span class="chip chip-brand">📄 {{ res.fileName }}</span>
                <span class="chip chip-neutral">{{ res.parsedData.experienceYears }} yrs exp</span>
                <span class="chip chip-neutral">{{ res.parsedData.wordCount }} words</span>
              </div>
              @if (res.parsedData.education.length) {
                <p class="hint"><strong>Education:</strong> {{ res.parsedData.education.join(' • ') }}</p>
              }
              <h3>Extracted Skills ({{ res.parsedData.skills.length }})</h3>
              <div class="chips-wrap">
                @for (s of res.parsedData.skills; track s) {
                  <span class="chip chip-success">✓ {{ s }}</span>
                }
              </div>
            </div>
          } @else {
            <p class="hint mt-1">No resume uploaded yet.</p>
          }
        </section>
      }
    </div>

    <!-- Application & Hackathon Tracker (Candidates) -->
    @if (auth.userRole() === 'candidate') {
      <section class="card mt-15" aria-labelledby="tracker-heading">
        <div class="tracker-head">
          <div>
            <h2 id="tracker-heading">Application Tracker ({{ applications().length }})</h2>
            <p class="hint">Monitor job application statuses, AI match scores, or withdraw applications.</p>
          </div>
          <div class="pill-group" role="group" aria-label="Filter applications by status">
            @for (st of ['All', 'applied', 'shortlisted', 'reviewed', 'rejected']; track st) {
              <button
                type="button"
                class="filter-pill"
                [class.active]="statusFilter() === st"
                [attr.aria-pressed]="statusFilter() === st"
                (click)="statusFilter.set(st)"
              >
                {{ st }}
              </button>
            }
          </div>
        </div>

        @if (filteredApplications().length) {
          <div class="table-wrap">
            <table>
              <caption>Tracked job applications with AI match score and status</caption>
              <thead>
                <tr>
                  <th scope="col">Role</th>
                  <th scope="col">Company</th>
                  <th scope="col">Location</th>
                  <th scope="col">AI Match</th>
                  <th scope="col">Status</th>
                  <th scope="col">Applied On</th>
                  <th scope="col">Action</th>
                </tr>
              </thead>
              <tbody>
                @for (app of filteredApplications(); track app._id) {
                  <tr>
                    <td><strong>{{ app.jobId.title }}</strong></td>
                    <td>{{ app.jobId.company }}</td>
                    <td>{{ app.jobId.location }}</td>
                    <td>
                      @if (app.matchSummary; as ms) {
                        <span class="chip chip-brand">{{ ms.overallScore }}% (BERT {{ ms.bertScore }}%)</span>
                      } @else {
                        <span class="hint">—</span>
                      }
                    </td>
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
                    <td>
                      <button
                        type="button"
                        class="btn btn-secondary btn-sm"
                        [disabled]="withdrawingId() === app._id"
                        (click)="withdraw(app._id, app.jobId.title)"
                      >
                        {{ withdrawingId() === app._id ? 'Removing...' : 'Withdraw' }}
                      </button>
                    </td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
        } @else {
          <p class="hint">No applications match the selected status filter.</p>
        }
      </section>

      <section class="card mt-15" aria-labelledby="my-hacks-heading">
        <h2 id="my-hacks-heading">My Registered Hackathons ({{ registeredHackathons().length }})</h2>
        @if (registeredHackathons().length) {
          <div class="hack-list">
            @for (hack of registeredHackathons(); track hack._id) {
              <div class="hack-row">
                <div>
                  <strong>{{ hack.title }}</strong>
                  <div class="hint">
                    {{ hack.organizer }} • {{ hack.mode }} • {{ hack.startDate | date: 'MMM d' }} – {{ hack.endDate | date: 'MMM d, y' }} • 🏆 {{ hack.prizePool }}
                  </div>
                </div>
                <button
                  type="button"
                  class="btn btn-secondary btn-sm"
                  (click)="cancelHackathon(hack)"
                >
                  Cancel Registration
                </button>
              </div>
            }
          </div>
        } @else {
          <p class="hint">You haven't registered for any hackathons yet.</p>
        }
      </section>
    }
  `,
  styles: [
    `
      .profile-banner {
        margin-bottom: 1.25rem;
      }
      .banner-left {
        display: flex;
        align-items: center;
        gap: 1rem;
        flex-wrap: wrap;
      }
      .profile-avatar {
        width: 64px;
        height: 64px;
        border-radius: 50%;
        display: grid;
        place-items: center;
        background: var(--brand-primary);
        color: #ffffff;
        font-size: 1.4rem;
        font-weight: 800;
      }
      .profile-avatar-img {
        width: 64px;
        height: 64px;
        border-radius: 50%;
        object-fit: cover;
        border: 2px solid #bae6fd;
      }
      .badge-row {
        display: flex;
        gap: 0.4rem;
        flex-wrap: wrap;
        margin-bottom: 0.25rem;
      }
      .profile-banner h1 {
        margin: 0;
        font-size: 1.55rem;
      }
      .portal-grid {
        display: grid;
        grid-template-columns: repeat(auto-fit, minmax(330px, 1fr));
        gap: 1.25rem;
        align-items: start;
      }
      .card-head h2,
      section h2 {
        margin: 0 0 0.25rem;
      }
      .form-grid {
        display: grid;
        grid-template-columns: repeat(auto-fit, minmax(210px, 1fr));
        gap: 0 0.9rem;
        margin-top: 0.85rem;
      }
      .segmented {
        display: grid;
        grid-template-columns: 1fr 1fr;
        gap: 0.3rem;
        padding: 0.25rem;
        background: #f3f4f6;
        border-radius: 8px;
        margin: 0.85rem 0;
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
      .dz-label {
        font-size: 0.85rem;
        font-weight: 600;
      }
      .full-btn {
        width: 100%;
      }
      .progress-wrap {
        margin-top: 0.8rem;
      }
      .resume-snapshot {
        margin-top: 1.15rem;
        padding-top: 1rem;
        border-top: 1px solid var(--border-subtle);
      }
      .meta-chips,
      .chips-wrap {
        display: flex;
        flex-wrap: wrap;
        gap: 0.4rem;
        margin-bottom: 0.65rem;
      }
      .tracker-head {
        display: flex;
        justify-content: space-between;
        align-items: flex-end;
        gap: 1rem;
        flex-wrap: wrap;
        margin-bottom: 1rem;
      }
      .pill-group {
        display: flex;
        flex-wrap: wrap;
        gap: 0.4rem;
      }
      .filter-pill {
        min-block-size: 34px;
        padding: 0.2rem 0.8rem;
        border-radius: 999px;
        border: 1px solid #d1d5db;
        background: #ffffff;
        color: var(--text-secondary);
        font: inherit;
        font-size: 0.82rem;
        font-weight: 600;
        text-transform: capitalize;
        cursor: pointer;
      }
      .filter-pill.active,
      .filter-pill:hover {
        background: var(--brand-primary);
        border-color: var(--brand-primary);
        color: #ffffff;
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
        padding: 0.72rem;
        border-bottom: 1px solid var(--border-subtle);
      }
      .hack-list {
        display: grid;
        gap: 0.75rem;
        margin-top: 0.75rem;
      }
      .hack-row {
        display: flex;
        justify-content: space-between;
        align-items: center;
        gap: 1rem;
        flex-wrap: wrap;
        padding: 0.85rem;
        background: var(--bg-elevated);
        border: 1px solid var(--border-subtle);
        border-radius: 10px;
      }
      .mt-1 {
        margin-top: 0.85rem;
      }
      .mt-15 {
        margin-top: 1.25rem;
      }
    `,
  ],
})
export class ProfilePortalComponent implements OnInit {
  @Input() embedded = false;

  readonly auth = inject(AuthService);
  private readonly api = inject(PortalApiService);
  private readonly fb = inject(FormBuilder);

  readonly resume = signal<Resume | null>(null);
  readonly applications = signal<CandidateApplication[]>([]);
  readonly hackathons = signal<HackathonInfo[]>([]);

  readonly inputMode = signal<'file' | 'text'>('file');
  readonly selectedFile = signal<File | null>(null);
  readonly uploading = signal(false);
  readonly savingProfile = signal(false);
  readonly withdrawingId = signal<string | null>(null);
  readonly statusFilter = signal('All');
  readonly errorMsg = signal('');
  readonly successMsg = signal('');

  pastedText = '';

  readonly initials = computed(() => {
    const name = this.auth.currentUser()?.name || 'U';
    return name
      .split(' ')
      .map((p) => p[0])
      .join('')
      .slice(0, 2)
      .toUpperCase();
  });

  readonly filteredApplications = computed(() => {
    const st = this.statusFilter();
    if (st === 'All') return this.applications();
    return this.applications().filter((a) => a.status === st);
  });

  readonly registeredHackathons = computed(() =>
    this.hackathons().filter((h) => h.isRegistered)
  );

  readonly profileForm = this.fb.nonNullable.group({
    name: ['', Validators.required],
    headline: [''],
    phone: [''],
    location: [''],
    college: [''],
    degree: [''],
    graduationYear: [''],
    company: [''],
    linkedinUrl: [''],
    githubUrl: [''],
    portfolioUrl: [''],
    bio: [''],
  });

  ngOnInit(): void {
    this.patchFormFromUser();
    this.auth.fetchMe().subscribe({
      next: () => this.patchFormFromUser(),
      error: () => undefined,
    });

    if (this.auth.userRole() === 'candidate') {
      this.loadResume();
      this.loadApplications();
      this.loadHackathons();
    }
  }

  saveProfile(): void {
    if (this.profileForm.invalid) {
      this.errorMsg.set('Name is required.');
      return;
    }
    this.savingProfile.set(true);
    this.errorMsg.set('');
    this.successMsg.set('');
    this.auth.updateProfile(this.profileForm.getRawValue()).subscribe({
      next: () => {
        this.savingProfile.set(false);
        this.successMsg.set('Profile details updated successfully.');
      },
      error: (err) => {
        this.savingProfile.set(false);
        this.errorMsg.set(err?.error?.error || 'Failed to update profile.');
      },
    });
  }

  onFileSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    this.selectedFile.set(input.files?.[0] ?? null);
  }

  uploadFile(): void {
    const file = this.selectedFile();
    if (!file) return;
    this.uploading.set(true);
    this.errorMsg.set('');
    this.successMsg.set('');
    this.api.uploadResumeFile(file).subscribe({
      next: (res) => {
        this.uploading.set(false);
        this.resume.set(res.resume);
        this.successMsg.set(`Resume updated! Re-scored against ${res.matchesComputed} open jobs.`);
      },
      error: (err) => {
        this.uploading.set(false);
        this.errorMsg.set(err?.error?.error || 'Resume upload failed.');
      },
    });
  }

  uploadText(): void {
    if (!this.pastedText.trim()) return;
    this.uploading.set(true);
    this.errorMsg.set('');
    this.successMsg.set('');
    this.api.uploadResumeText(this.pastedText.trim()).subscribe({
      next: (res) => {
        this.uploading.set(false);
        this.resume.set(res.resume);
        this.successMsg.set(`Resume text updated! Re-scored against ${res.matchesComputed} open jobs.`);
      },
      error: (err) => {
        this.uploading.set(false);
        this.errorMsg.set(err?.error?.error || 'Resume update failed.');
      },
    });
  }

  withdraw(applicationId: string, title: string): void {
    this.withdrawingId.set(applicationId);
    this.errorMsg.set('');
    this.api.withdrawApplication(applicationId).subscribe({
      next: () => {
        this.withdrawingId.set(null);
        this.applications.update((list) => list.filter((a) => a._id !== applicationId));
        this.successMsg.set(`Withdrew application for ${title}.`);
      },
      error: (err) => {
        this.withdrawingId.set(null);
        this.errorMsg.set(err?.error?.error || 'Failed to withdraw application.');
      },
    });
  }

  cancelHackathon(hack: HackathonInfo): void {
    this.api.registerForHackathon(hack._id).subscribe({
      next: (res) => {
        this.hackathons.update((list) =>
          list.map((h) =>
            h._id === hack._id
              ? { ...h, isRegistered: res.isRegistered, registeredCount: res.registeredCount }
              : h
          )
        );
        this.successMsg.set(`Cancelled registration for ${hack.title}.`);
      },
      error: (err) => {
        this.errorMsg.set(err?.error?.error || 'Could not cancel registration.');
      },
    });
  }

  private patchFormFromUser(): void {
    const u = this.auth.currentUser();
    if (!u) return;
    this.profileForm.patchValue({
      name: u.name || '',
      headline: u.headline || '',
      phone: u.phone || '',
      location: u.location || '',
      college: u.college || '',
      degree: u.degree || '',
      graduationYear: u.graduationYear || '',
      company: u.company || '',
      linkedinUrl: u.linkedinUrl || '',
      githubUrl: u.githubUrl || '',
      portfolioUrl: u.portfolioUrl || '',
      bio: u.bio || '',
    });
  }

  private loadResume(): void {
    this.api.getMyResume().subscribe({
      next: (res) => this.resume.set(res.resume),
      error: () => this.resume.set(null),
    });
  }

  private loadApplications(): void {
    this.api.getMyApplications().subscribe({
      next: (res) => this.applications.set(res.applications),
      error: () => this.applications.set([]),
    });
  }

  private loadHackathons(): void {
    this.api.getHackathons().subscribe({
      next: (res) => this.hackathons.set(res.hackathons),
      error: () => this.hackathons.set([]),
    });
  }
}
