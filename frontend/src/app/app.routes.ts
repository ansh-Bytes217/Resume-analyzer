import { Routes } from '@angular/router';
import { authGuard, guestGuard, roleGuard } from './core/guards/role.guard';
import { LandingComponent } from './features/landing/landing.component';
import { AuthComponent } from './features/auth/auth.component';
import { CandidateDashboardComponent } from './features/candidate/candidate-dashboard.component';
import { RecruiterDashboardComponent } from './features/recruiter/recruiter-dashboard.component';
import { ProfilePortalComponent } from './features/profile/profile-portal.component';

export const routes: Routes = [
  {
    path: '',
    pathMatch: 'full',
    component: LandingComponent,
    title: 'TalentLens AI | Intelligent Resume Analyzer & Job Match Portal',
  },
  {
    path: 'auth',
    component: AuthComponent,
    canActivate: [guestGuard],
    title: 'Sign In | TalentLens AI',
  },
  {
    path: 'candidate',
    component: CandidateDashboardComponent,
    canActivate: [roleGuard('candidate')],
    title: 'Candidate Portal | TalentLens AI',
  },
  {
    path: 'recruiter',
    component: RecruiterDashboardComponent,
    canActivate: [roleGuard('recruiter')],
    title: 'Recruiter Analytics & Shortlists | TalentLens AI',
  },
  {
    path: 'profile',
    component: ProfilePortalComponent,
    canActivate: [authGuard],
    title: 'My Profile & Portal | TalentShala AI',
  },
  { path: '**', redirectTo: '' },
];
