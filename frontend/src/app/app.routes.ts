import { Routes } from '@angular/router';
import { InicioComponent } from './publico/inicio/inicio.component';
import { RegistroEspecialComponent } from './publico/registro-especial/registro-especial.component';
import { RegistroGeneralComponent } from './publico/registro-general/registro-general.component';

export const routes: Routes = [
  { path: '', component: InicioComponent },
  { path: 'registro', component: RegistroGeneralComponent },
  { path: 'registro-especial', component: RegistroEspecialComponent },
];
