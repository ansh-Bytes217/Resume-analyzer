import { Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import {
  AnalyticsOverview,
  CandidateApplication,
  CompanyInfo,
  HackathonInfo,
  Job,
  JobRecommendation,
  MatchAnalysis,
  Resume,
  ShortlistEntry,
} from '../models/portal.models';

@Injectable({ providedIn: 'root' })
export class PortalApiService {
  constructor(private readonly http: HttpClient) {}

  getHealth(): Observable<{ status: string; aiService: string }> {
    return this.http.get<{ status: string; aiService: string }>('/api/health');
  }

  getMyResume(): Observable<{ resume: Resume }> {
    return this.http.get<{ resume: Resume }>('/api/resumes/me');
  }

  uploadResumeFile(file: File): Observable<{ resume: Resume; matchesComputed: number }> {
    const formData = new FormData();
    formData.append('resume', file);
    return this.http.post<{ resume: Resume; matchesComputed: number }>('/api/resumes/upload', formData);
  }

  uploadResumeText(text: string): Observable<{ resume: Resume; matchesComputed: number }> {
    return this.http.post<{ resume: Resume; matchesComputed: number }>('/api/resumes/upload', { text });
  }

  getSkillGap(resumeId: string, jobId: string): Observable<{ job: Partial<Job>; match: MatchAnalysis }> {
    return this.http.get<{ job: Partial<Job>; match: MatchAnalysis }>(`/api/resumes/${resumeId}/skill-gap/${jobId}`);
  }

  getPublicJobs(params?: { q?: string; skill?: string }): Observable<{ jobs: Job[] }> {
    let httpParams = new HttpParams();
    if (params?.q) httpParams = httpParams.set('q', params.q);
    if (params?.skill) httpParams = httpParams.set('skill', params.skill);
    return this.http.get<{ jobs: Job[] }>('/api/jobs/public', { params: httpParams });
  }

  getJobs(params?: { q?: string; skill?: string; mine?: boolean }): Observable<{ jobs: Job[] }> {
    let httpParams = new HttpParams();
    if (params?.q) httpParams = httpParams.set('q', params.q);
    if (params?.skill) httpParams = httpParams.set('skill', params.skill);
    if (params?.mine) httpParams = httpParams.set('mine', 'true');
    return this.http.get<{ jobs: Job[] }>('/api/jobs', { params: httpParams });
  }

  createJob(payload: {
    title: string;
    company: string;
    location: string;
    jobType: string;
    description: string;
    requiredSkills: string[];
    preferredSkills: string[];
    minExperience: number;
  }): Observable<{ job: Job; matchesComputed: number }> {
    return this.http.post<{ job: Job; matchesComputed: number }>('/api/jobs', payload);
  }

  updateJobStatus(jobId: string, status: 'open' | 'closed'): Observable<{ job: Job }> {
    return this.http.patch<{ job: Job }>(`/api/jobs/${jobId}`, { status });
  }

  applyToJob(jobId: string): Observable<{ application: CandidateApplication; match: MatchAnalysis }> {
    return this.http.post<{ application: CandidateApplication; match: MatchAnalysis }>(`/api/jobs/${jobId}/apply`, {});
  }

  getMyApplications(): Observable<{ applications: CandidateApplication[] }> {
    return this.http.get<{ applications: CandidateApplication[] }>('/api/jobs/applications/me');
  }

  withdrawApplication(applicationId: string): Observable<{ withdrawn: boolean; applicationId: string }> {
    return this.http.delete<{ withdrawn: boolean; applicationId: string }>(
      `/api/jobs/applications/${applicationId}`
    );
  }

  getJobRecommendations(): Observable<{ recommendations: JobRecommendation[]; resumeId: string }> {
    return this.http.get<{ recommendations: JobRecommendation[]; resumeId: string }>('/api/matches/recommendations');
  }

  getJobShortlist(
    jobId: string,
    opts?: { minScore?: number; shortlistedOnly?: boolean }
  ): Observable<{ job: Job; shortlist: ShortlistEntry[] }> {
    let httpParams = new HttpParams();
    if (opts?.minScore) httpParams = httpParams.set('minScore', String(opts.minScore));
    if (opts?.shortlistedOnly) httpParams = httpParams.set('shortlistedOnly', 'true');
    return this.http.get<{ job: Job; shortlist: ShortlistEntry[] }>(`/api/matches/job/${jobId}/shortlist`, {
      params: httpParams,
    });
  }

  recomputeJobShortlist(jobId: string): Observable<{ recomputed: number }> {
    return this.http.post<{ recomputed: number }>(`/api/matches/job/${jobId}/recompute`, {});
  }

  toggleShortlist(matchId: string, shortlisted: boolean): Observable<{ match: MatchAnalysis }> {
    return this.http.patch<{ match: MatchAnalysis }>(`/api/matches/${matchId}/shortlist`, { shortlisted });
  }

  getAnalyticsOverview(): Observable<AnalyticsOverview> {
    return this.http.get<AnalyticsOverview>('/api/analytics/overview');
  }

  getCompanies(params?: { q?: string; industry?: string }): Observable<{ companies: CompanyInfo[] }> {
    let httpParams = new HttpParams();
    if (params?.q) httpParams = httpParams.set('q', params.q);
    if (params?.industry && params.industry !== 'All') httpParams = httpParams.set('industry', params.industry);
    return this.http.get<{ companies: CompanyInfo[] }>('/api/explore/companies', { params: httpParams });
  }

  getHackathons(params?: { q?: string; mode?: string; status?: string }): Observable<{ hackathons: HackathonInfo[] }> {
    let httpParams = new HttpParams();
    if (params?.q) httpParams = httpParams.set('q', params.q);
    if (params?.mode && params.mode !== 'All') httpParams = httpParams.set('mode', params.mode);
    if (params?.status && params.status !== 'All') httpParams = httpParams.set('status', params.status);
    return this.http.get<{ hackathons: HackathonInfo[] }>('/api/explore/hackathons', { params: httpParams });
  }

  registerForHackathon(hackathonId: string): Observable<{
    hackathonId: string;
    isRegistered: boolean;
    registeredCount: number;
  }> {
    return this.http.post<{ hackathonId: string; isRegistered: boolean; registeredCount: number }>(
      `/api/explore/hackathons/${hackathonId}/register`,
      {}
    );
  }
}
