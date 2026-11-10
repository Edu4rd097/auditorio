import { Component } from '@angular/core';
import { IconoComponent } from '../../shared/icono/icono.component';

@Component({
  selector: 'app-sin-secciones',
  imports: [IconoComponent],
  template: `<p class="alerta alerta-info"><app-icono nombre="info" />Tu cuenta no tiene secciones asignadas.</p>`,
})
export class SinSeccionesComponent {}
