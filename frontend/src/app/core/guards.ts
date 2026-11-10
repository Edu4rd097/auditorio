import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { AuthService } from './auth.service';
import { Permiso } from './modelos';
import { NombreIcono } from '../shared/icono/iconos';

/** Secciones del panel en orden de prioridad para la redireccion inicial. */
export const SECCIONES: { ruta: string; etiqueta: string; permiso: Permiso; icono: NombreIcono }[] = [
  { ruta: 'mapa', etiqueta: 'Mapa', permiso: 'ver_asientos', icono: 'map' },
  { ruta: 'registros', etiqueta: 'Registros', permiso: 'ver_asistentes', icono: 'users' },
  { ruta: 'vehiculos', etiqueta: 'Vehículos', permiso: 'ver_vehiculos', icono: 'car' },
  { ruta: 'estadisticas', etiqueta: 'Estadísticas', permiso: 'ver_estadisticas', icono: 'chart-column' },
  { ruta: 'pulseras', etiqueta: 'Pulseras', permiso: 'generar_pulseras', icono: 'ticket' },
  { ruta: 'bitacora', etiqueta: 'Bitácora', permiso: 'ver_auditoria', icono: 'history' },
];

/** Exige sesion iniciada; si no, envia a /admin/login. */
export function requiereSesion(): CanActivateFn {
  return async () => {
    const auth = inject(AuthService);
    const router = inject(Router);
    await auth.cargar();
    return auth.yo() ? true : router.createUrlTree(['/admin/login']);
  };
}

/**
 * Exige un permiso. Sin sesion va a /admin/login; sin permiso va a la primera seccion
 * permitida (o a /admin si no tiene ninguna, donde se muestra el aviso, sin ciclo).
 */
export function requierePermiso(permiso: Permiso): CanActivateFn {
  return async () => {
    const auth = inject(AuthService);
    const router = inject(Router);
    await auth.cargar();
    if (!auth.yo()) return router.createUrlTree(['/admin/login']);
    if (auth.tiene(permiso)) return true;
    return router.createUrlTree(['/admin']);
  };
}

/** Ruta '' del panel: redirige a la primera seccion permitida; si no hay, deja pasar al aviso. */
export function irAPrimeraSeccion(): CanActivateFn {
  return async () => {
    const auth = inject(AuthService);
    const router = inject(Router);
    await auth.cargar();
    if (!auth.yo()) return router.createUrlTree(['/admin/login']);
    const primera = SECCIONES.find((s) => auth.tiene(s.permiso));
    return primera ? router.createUrlTree(['/admin', primera.ruta]) : true;
  };
}

/** Login: si ya hay sesion, vuelve al panel. */
export function sinSesion(): CanActivateFn {
  return async () => {
    const auth = inject(AuthService);
    const router = inject(Router);
    await auth.cargar();
    return auth.yo() ? router.createUrlTree(['/admin']) : true;
  };
}
