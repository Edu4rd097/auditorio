import { ChangeDetectionStrategy, Component, input } from '@angular/core';

/** Marca E.M: monograma en cuadro azul; la variante completa agrega el nombre y el subtitulo. */
@Component({
  selector: 'app-logo',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '[attr.aria-hidden]': 'decorativo() ? "true" : null' },
  template: `
    <svg class="monograma" [style.width.px]="tamano()" [style.height.px]="tamano()" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48" aria-hidden="true" focusable="false">
      <rect width="48" height="48" rx="11" fill="#1e3a8a" />
      <text
        x="24"
        y="24.5"
        fill="#ffffff"
        font-family="Inter, 'Segoe UI', Arial, sans-serif"
        font-size="17"
        font-weight="700"
        letter-spacing="0.6"
        text-anchor="middle"
        dominant-baseline="central"
      >E.M</text>
    </svg>
    @if (variante() === 'completo') {
      <span class="textos">
        <span class="marca">E.M</span>
        <span class="subtitulo">Registro de evento</span>
      </span>
    } @else if (!decorativo()) {
      <span class="sr-solo">E.M</span>
    }
  `,
  styles: `
    :host { display: inline-flex; align-items: center; gap: 10px; color: var(--tinta); }
    .monograma { flex: none; display: block; }
    .textos { display: flex; flex-direction: column; line-height: 1.15; }
    .marca { font-weight: 700; font-size: 1.05rem; letter-spacing: 0.06em; color: var(--tinta); }
    .subtitulo { font-size: 0.8rem; color: var(--gris-texto); font-weight: 500; }
  `,
})
export class LogoComponent {
  readonly variante = input<'completo' | 'compacto'>('completo');
  readonly tamano = input(40);
  /** Compacto junto a un "E.M" visible: sin nombre accesible propio para no repetirlo. */
  readonly decorativo = input(false);
}
