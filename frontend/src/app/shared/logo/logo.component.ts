import { ChangeDetectionStrategy, Component, input } from '@angular/core';

/** Marca Auditorio Moisés: trompeta blanca en cuadro verde oliva; la variante completa agrega el nombre y el subtitulo. */
@Component({
  selector: 'app-logo',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '[attr.aria-hidden]': 'decorativo() ? "true" : null' },
  template: `
    <svg class="monograma" [style.width.px]="tamano()" [style.height.px]="tamano()" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48" aria-hidden="true" focusable="false">
      <rect width="48" height="48" rx="11" fill="#5a7a1d" />
      <g class="trompeta" fill="#ffffff">
        <rect x="6" y="22.4" width="3.4" height="4.2" rx="1.2" />
        <rect x="8.6" y="23.4" width="23" height="2.4" rx="1.2" />
        <path d="M30.6 23.6 L40.6 17.2 Q42.6 24.6 40.6 32 L30.6 25.6 Z" />
        <rect x="15.6" y="17.2" width="2.6" height="6.8" rx="0.8" />
        <rect x="19.9" y="17.2" width="2.6" height="6.8" rx="0.8" />
        <rect x="24.2" y="17.2" width="2.6" height="6.8" rx="0.8" />
        <rect x="15" y="15.2" width="3.8" height="2.2" rx="1.1" />
        <rect x="19.3" y="15.2" width="3.8" height="2.2" rx="1.1" />
        <rect x="23.6" y="15.2" width="3.8" height="2.2" rx="1.1" />
      </g>
      <path class="trompeta-vuelta" d="M13.6 25.4 V29.6 A2.2 2.2 0 0 0 15.8 31.8 H26.4 A2.2 2.2 0 0 0 28.6 29.6 V25.4" fill="none" stroke="#ffffff" stroke-width="2.2" />
    </svg>
    @if (variante() === 'completo') {
      <span class="textos">
        <span class="marca">Auditorio Moisés</span>
        <span class="subtitulo">Registro de evento</span>
      </span>
    } @else if (!decorativo()) {
      <span class="sr-solo">Auditorio Moisés</span>
    }
  `,
  styles: `
    :host { display: inline-flex; align-items: center; gap: 10px; color: var(--tinta); }
    .monograma { flex: none; display: block; }
    .textos { display: flex; flex-direction: column; line-height: 1.15; }
    .marca { font-weight: 700; font-size: 1.05rem; letter-spacing: 0.01em; color: var(--tinta); white-space: nowrap; }
    .subtitulo { font-size: 0.8rem; color: var(--gris-texto); font-weight: 500; }
  `,
})
export class LogoComponent {
  readonly variante = input<'completo' | 'compacto'>('completo');
  readonly tamano = input(40);
  /** Compacto junto al nombre visible: sin nombre accesible propio para no repetirlo. */
  readonly decorativo = input(false);
}
