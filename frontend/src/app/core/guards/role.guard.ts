import { inject } from '@angular/core';
import { CanActivateChildFn, Router } from '@angular/router';
import { AuthService } from '../services/auth.service';

export function roleGuard(role: string): CanActivateChildFn {
	return () => {
		const auth = inject(AuthService);
		return auth.getRole() === role
			? true
			: inject(Router).createUrlTree([auth.isAuthenticated() ? auth.getRoleRoute() : '/login']);
	};
}
