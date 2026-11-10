import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { IconoComponent } from '../icono/icono.component';
import { NombreIcono } from '../icono/iconos';

@Component({
  selector: 'app-tarjeta-kpi',
  imports: [IconoComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (icono(); as i) {
      <span class="icono-kpi"><app-icono [nombre]="i" /></span>
    }
    <div>
      <div class="valor">{{ valor() }}</div>
      <div class="titulo">{{ titulo() }}</div>
    </div>
  `,
  styles: `
    :host {
      display: flex;
      align-items: center;
      gap: var(--e-3);
      background: var(--fondo);
      border: 1px solid var(--gris-borde);
      border-radius: var(--radio-tarjeta);
      box-shadow: var(--sombra);
      padding: var(--e-3);
    }
    .icono-kpi {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      width: 40px;
      height: 40px;
      flex: none;
      border-radius: var(--radio);
      background: var(--acento-suave);
      color: var(--acento);
    }
    .valor { font-size: 1.6rem; font-weight: 700; color: var(--tinta); line-height: 1.1; }
    .titulo { font-size: 0.8rem; color: var(--gris-texto); margin-top: var(--e-1); font-weight: 500; }
  `,
})
export class TarjetaKpiComponent {
  readonly titulo = input.required<string>();
  readonly valor = input.required<number | string>();
  readonly icono = input<NombreIcono | null>(null);
}
