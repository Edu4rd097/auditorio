import { Routes } from '@angular/router';
import { InicioComponent } from './publico/inicio/inicio.component';
import { MiAsientoComponent } from './publico/mi-asiento/mi-asiento.component';
import { RegistroEspecialComponent } from './publico/registro-especial/registro-especial.component';
import { RegistroGeneralComponent } from './publico/registro-general/registro-general.component';
import { RegistroVehiculoComponent } from './publico/registro-vehiculo/registro-vehiculo.component';

export const routes: Routes = [
  { path: '', component: InicioComponent },
  { path: 'registro', component: RegistroGeneralComponent },
  { path: 'registro-especial', component: RegistroEspecialComponent },
  { path: 'mi-asiento/:token', component: MiAsientoComponent },
  { path: 'vehiculos/registro', component: RegistroVehiculoComponent },
  { path: 'admin', loadChildren: () => import('./admin/admin.routes').then((m) => m.adminRoutes) },
  { path: '**', redirectTo: '' },
];
