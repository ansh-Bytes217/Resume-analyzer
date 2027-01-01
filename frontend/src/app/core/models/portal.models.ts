export type UserRole = 'candidate' | 'recruiter';

export interface User {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  authProvider?: 'local' | 'google';
  avatarUrl?: string;
  company?: string;
  headline?: string;
  phone?: string;
  location?: string;
  college?: string;
  degree?: string;
  graduationYear?: string;
  bio?: string;
  linkedinUrl?: string;
  githubUrl?: string;
  portfolioUrl?: string;
}

export interface AuthConfig {
  googleEnabled: boolean;
  googleClientId: string;
}

export interface AuthResponse {
  token: string;
  user: User;
}

export interface SkillItem {
  name: string;
  category: string;
}

export interface Resume {
  _id: string;
  candidateId: string;
  fileName: string;
  rawText: string;
  parsedData: {
    skills: string[];
    skillsDetailed: SkillItem[];
    categoryBreakdown: Record<string, number>;
    experienceYears: number;
    education: string[];
    sections: string[];
    wordCount: number;
    email?: string | null;
    phone?: string | null;
  };
  updatedAt: string;
}

export interface Job {
  _id: string;
  title: string;
  company: string;
  location: string;
  jobType: 'Full-Time' | 'Internship' | 'Contract' | 'Part-Time';
  description: string;
  requiredSkills: string[];
  preferredSkills: string[];
  minExperience: number;
  status: 'open' | 'closed';
  createdAt: string;
}

export interface MatchAnalysis {
  _id?: string;
  overallScore: number;
  semanticScore: number;
  bertScore: number;
  sentenceTransformerScore: number;
  tfidfScore: number;
  skillScore: number;
  matchedSkills: string[];
  missingSkills: string[];
  missingRequiredSkills: string[];
  missingPreferredSkills: string[];
  extraSkills: string[];
  recommendations: string[];
  shortlisted: boolean;
}

export interface JobRecommendation extends MatchAnalysis {
  rank: number;
  jobId: string;
  title: string;
  company: string;
  location: string;
  alreadyApplied: boolean;
  recommendationScore: number;
}

export interface ShortlistEntry extends MatchAnalysis {
  rank: number;
  matchId: string;
  candidate: {
    _id: string;
    name: string;
    email: string;
    headline?: string;
  };
  resume: {
    _id: string;
    fileName: string;
    parsedData?: {
      experienceYears: number;
      education: string[];
      skills: string[];
    };
  };
  applicationStatus: string;
}

export interface CandidateApplication {
  _id: string;
  status: 'applied' | 'shortlisted' | 'reviewed' | 'rejected';
  createdAt: string;
  matchSummary?: {
    overallScore: number;
    bertScore: number;
    skillScore: number;
  } | null;
  jobId: {
    _id: string;
    title: string;
    company: string;
    location: string;
    jobType: string;
    status: string;
  };
}

export interface AnalyticsOverview {
  kpis: {
    totalJobs: number;
    openJobs: number;
    totalResumes: number;
    totalApplications: number;
    shortlistedCount: number;
    avgMatchScore: number;
  };
  scoreDistribution: { label: string; count: number }[];
  roleAnalytics: {
    jobId: string;
    title: string;
    company: string;
    avgScore: number;
    shortlistedCount: number;
    evaluatedCount: number;
    topCandidates: {
      candidateName: string;
      candidateEmail: string;
      overallScore: number;
      bertScore: number;
      skillScore: number;
      shortlisted: boolean;
    }[];
  }[];
  topDemandedSkills: { skill: string; count: number }[];
  topMissingSkills: { skill: string; count: number }[];
}

export interface CompanyInfo {
  _id: string;
  name: string;
  tagline: string;
  industry: string;
  location: string;
  size: string;
  foundedYear: number;
  website: string;
  description: string;
  techStack: string[];
  cultureHighlights: string[];
  hiringStatus: 'Actively Hiring' | 'Campus Partner' | 'Open Roles';
  logoInitials: string;
  brandColor: string;
  openRolesCount: number;
  openJobs: Partial<Job>[];
}

export interface HackathonInfo {
  _id: string;
  title: string;
  organizer: string;
  mode: 'Online' | 'Hybrid' | 'In-Person';
  location: string;
  theme: string;
  prizePool: string;
  registrationDeadline: string;
  startDate: string;
  endDate: string;
  teamSize: string;
  eligibility: string;
  requiredSkills: string[];
  description: string;
  status: 'Open' | 'Closing Soon' | 'Upcoming';
  registeredCount: number;
  isRegistered: boolean;
  matchedSkills: string[];
  missingSkills: string[];
  skillFitScore: number | null;
}
