import { Routes } from '@angular/router';
import { irAPrimeraSeccion, requierePermiso, requiereSesion, sinSesion } from '../core/guards';

export const adminRoutes: Routes = [
  {
    path: 'login',
    canActivate: [sinSesion()],
    loadComponent: () => import('./login/login.component').then((m) => m.LoginComponent),
  },
  {
    path: '',
    canActivate: [requiereSesion()],
    loadComponent: () => import('./layout/layout.component').then((m) => m.LayoutComponent),
    children: [
      {
        path: '',
        pathMatch: 'full',
        canActivate: [irAPrimeraSeccion()],
        loadComponent: () => import('./layout/sin-secciones.component').then((m) => m.SinSeccionesComponent),
      },
      {
        path: 'mapa',
        canActivate: [requierePermiso('ver_asientos')],
        loadComponent: () => import('./mapa/mapa.component').then((m) => m.MapaAdminComponent),
      },
      {
        path: 'registros',
        canActivate: [requierePermiso('ver_asistentes')],
        loadComponent: () => import('./registros/registros.component').then((m) => m.RegistrosComponent),
      },
      {
        path: 'vehiculos',
        canActivate: [requierePermiso('ver_vehiculos')],
        loadComponent: () => import('./vehiculos/vehiculos.component').then((m) => m.VehiculosComponent),
      },
      {
        path: 'estadisticas',
        canActivate: [requierePermiso('ver_estadisticas')],
        loadComponent: () => import('./estadisticas/estadisticas.component').then((m) => m.EstadisticasComponent),
      },
      {
        path: 'pulseras',
        canActivate: [requierePermiso('generar_pulseras')],
        loadComponent: () => import('./pulseras/pulseras.component').then((m) => m.PulserasComponent),
      },
      {
        path: 'bitacora',
        canActivate: [requierePermiso('ver_auditoria')],
        loadComponent: () => import('./bitacora/bitacora.component').then((m) => m.BitacoraComponent),
      },
    ],
  },
];
