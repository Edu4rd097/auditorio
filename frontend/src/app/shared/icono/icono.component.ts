import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { ICONOS, NodoIcono, NombreIcono } from './iconos';

/**
 * Icono SVG de linea (Lucide, licencia ISC). Siempre es decorativo (aria-hidden):
 * si el boton o enlace no tiene texto visible, el aria-label va en ese elemento.
 */
@Component({
  selector: 'app-icono',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'icono' },
  template: `<svg
    xmlns="http://www.w3.org/2000/svg"
    viewBox="0 0 24 24"
    [attr.width]="tamano()"
    [attr.height]="tamano()"
    fill="none"
    stroke="currentColor"
    stroke-width="2"
    stroke-linecap="round"
    stroke-linejoin="round"
    aria-hidden="true"
    focusable="false"
  >@for (n of nodos(); track $index) {@switch (n[0]) {@case ('path') {<svg:path [attr.d]="$any(n[1]).d" />}@case ('circle') {<svg:circle [attr.cx]="$any(n[1]).cx" [attr.cy]="$any(n[1]).cy" [attr.r]="$any(n[1]).r" />}@case ('rect') {<svg:rect [attr.width]="$any(n[1]).width" [attr.height]="$any(n[1]).height" [attr.x]="$any(n[1]).x" [attr.y]="$any(n[1]).y" [attr.rx]="$any(n[1]).rx" [attr.ry]="$any(n[1]).ry" />}@case ('line') {<svg:line [attr.x1]="$any(n[1]).x1" [attr.x2]="$any(n[1]).x2" [attr.y1]="$any(n[1]).y1" [attr.y2]="$any(n[1]).y2" />}}}</svg>`,
  styles: `
    :host { display: inline-flex; flex: none; line-height: 0; }
    svg { display: block; }
  `,
})
export class IconoComponent {
  readonly nombre = input.required<NombreIcono>();
  readonly tamano = input(20);

  protected readonly nodos = computed<NodoIcono[]>(() => ICONOS[this.nombre()]);
}
