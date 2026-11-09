import { ChangeDetectionStrategy, Component, input } from '@angular/core';

@Component({
  selector: 'app-tarjeta-kpi',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="valor">{{ valor() }}</div>
    <div class="titulo">{{ titulo() }}</div>
  `,
  styles: `
    :host { display: block; background: var(--fondo); border: 1px solid var(--gris-borde); border-radius: var(--radio); padding: 16px; }
    .valor { font-size: 1.8rem; font-weight: 600; color: var(--acento); line-height: 1.1; }
    .titulo { font-size: 0.8rem; color: var(--texto-suave); margin-top: 4px; }
  `,
})
export class TarjetaKpiComponent {
  readonly titulo = input.required<string>();
  readonly valor = input.required<number | string>();
}
