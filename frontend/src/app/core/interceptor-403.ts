import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { catchError, throwError } from 'rxjs';
import { AuthService } from './auth.service';

/** Si la API administrativa responde 403 (sesion vencida o sin permiso), cierra la sesion local y va al login. */
export const interceptor403: HttpInterceptorFn = (req, next) => {
  const auth = inject(AuthService);
  const router = inject(Router);
  return next(req).pipe(
    catchError((e: unknown) => {
      if (e instanceof HttpErrorResponse && e.status === 403 && req.url.startsWith('/api/admin/')) {
        auth.reiniciarSesion();
        void router.navigate(['/admin/login']);
      }
      return throwError(() => e);
    }),
  );
};
