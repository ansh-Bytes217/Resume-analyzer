import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { UserRole } from '../models/portal.models';
import { AuthService } from '../services/auth.service';

export const authGuard: CanActivateFn = () => {
  const auth = inject(AuthService);
  const router = inject(Router);
  if (!auth.isAuthenticated()) {
    return router.createUrlTree(['/auth']);
  }
  return true;
};

export function roleGuard(expectedRole: UserRole): CanActivateFn {
  return () => {
    const auth = inject(AuthService);
    const router = inject(Router);
    if (!auth.isAuthenticated()) {
      return router.createUrlTree(['/auth']);
    }
    if (auth.userRole() !== expectedRole) {
      return router.createUrlTree([auth.userRole() === 'recruiter' ? '/recruiter' : '/candidate']);
    }
    return true;
  };
}

export const guestGuard: CanActivateFn = () => {
  const auth = inject(AuthService);
  const router = inject(Router);
  if (auth.isAuthenticated()) {
    return router.createUrlTree([auth.userRole() === 'recruiter' ? '/recruiter' : '/candidate']);
  }
  return true;
};
