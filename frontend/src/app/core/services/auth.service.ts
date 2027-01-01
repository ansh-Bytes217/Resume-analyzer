import { Injectable, computed, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Router } from '@angular/router';
import { Observable, tap } from 'rxjs';
import { AuthConfig, AuthResponse, User, UserRole } from '../models/portal.models';

const TOKEN_KEY = 'resume_portal_jwt';
const USER_KEY = 'resume_portal_user';

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly userSignal = signal<User | null>(this.loadStoredUser());

  readonly currentUser = this.userSignal.asReadonly();
  readonly isAuthenticated = computed(() => Boolean(this.userSignal() && this.getToken()));
  readonly userRole = computed<UserRole | null>(() => this.userSignal()?.role ?? null);

  constructor(private readonly http: HttpClient, private readonly router: Router) {}

  getToken(): string | null {
    return localStorage.getItem(TOKEN_KEY);
  }

  getAuthConfig(): Observable<AuthConfig> {
    return this.http.get<AuthConfig>('/api/auth/config');
  }

  loginWithGoogle(credential: string, role: UserRole): Observable<AuthResponse> {
    return this.http
      .post<AuthResponse>('/api/auth/google', { credential, role })
      .pipe(tap((res) => this.storeSession(res)));
  }

  login(email: string, password: string): Observable<AuthResponse> {
    return this.http.post<AuthResponse>('/api/auth/login', { email, password }).pipe(
      tap((res) => this.storeSession(res))
    );
  }

  fetchMe(): Observable<{ user: User }> {
    return this.http.get<{ user: User }>('/api/auth/me').pipe(
      tap((res) => this.updateStoredUser(res.user))
    );
  }

  updateProfile(payload: Partial<User>): Observable<{ user: User }> {
    return this.http.patch<{ user: User }>('/api/auth/me', payload).pipe(
      tap((res) => this.updateStoredUser(res.user))
    );
  }

  register(payload: {
    name: string;
    email: string;
    password: string;
    role: UserRole;
    company?: string;
    headline?: string;
  }): Observable<AuthResponse> {
    return this.http.post<AuthResponse>('/api/auth/register', payload).pipe(
      tap((res) => this.storeSession(res))
    );
  }

  logout(): void {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(USER_KEY);
    this.userSignal.set(null);
    void this.router.navigate(['/auth']);
  }

  navigateToDashboard(): void {
    const role = this.userSignal()?.role;
    if (role === 'recruiter') {
      void this.router.navigate(['/recruiter']);
    } else if (role === 'candidate') {
      void this.router.navigate(['/candidate']);
    } else {
      void this.router.navigate(['/auth']);
    }
  }

  private storeSession(res: AuthResponse): void {
    localStorage.setItem(TOKEN_KEY, res.token);
    localStorage.setItem(USER_KEY, JSON.stringify(res.user));
    this.userSignal.set(res.user);
  }

  private updateStoredUser(user: User): void {
    localStorage.setItem(USER_KEY, JSON.stringify(user));
    this.userSignal.set(user);
  }

  private loadStoredUser(): User | null {
    const raw = localStorage.getItem(USER_KEY);
    const token = localStorage.getItem(TOKEN_KEY);
    if (!raw || !token) return null;
    try {
      return JSON.parse(raw) as User;
    } catch {
      return null;
    }
  }
}
