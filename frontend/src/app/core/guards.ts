import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { AuthService } from './auth.service';

export function requierePermiso(permiso: string): CanActivateFn {
  return async () => {
    const auth = inject(AuthService);
    const router = inject(Router);
    await auth.cargar();
    if (!auth.yo()) return router.createUrlTree(['/admin/login']);
    if (!auth.tiene(permiso)) return router.createUrlTree(['/admin']);
    return true;
  };
}
