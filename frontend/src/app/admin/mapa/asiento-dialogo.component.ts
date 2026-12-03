import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { AsientoAdmin } from '../../core/modelos';
import { DialogoModalDirective } from '../../shared/dialogo/dialogo-modal.directive';
import { IconoComponent } from '../../shared/icono/icono.component';
import { RouterLink } from '@angular/router';

@Component({
  selector: 'app-asiento-dialogo',
  imports: [IconoComponent, DialogoModalDirective, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="fondo" (click)="cerrar.emit()"></div>
    <div
      appDialogoModal
      (cerrarDialogo)="cerrar.emit()"
      class="dialogo"
      role="dialog"
      aria-modal="true"
      aria-labelledby="asiento-titulo"
      tabindex="-1"
    >
      <button type="button" class="fantasma solo-icono equis" aria-label="Cerrar ventana" (click)="cerrar.emit()">
        <app-icono nombre="x" />
      </button>
      <h2 id="asiento-titulo" class="asiento">Asiento {{ asiento().etiqueta }}</h2>
      <p class="ubicacion">Bloque {{ asiento().bloque }} · Fila {{ asiento().fila }}</p>
      <p class="etiquetas">
        <span class="insignia" [class.insignia-gris]="asiento().tipo !== 'ESPECIAL'">
          {{ asiento().tipo === 'ESPECIAL' ? 'Especial' : 'General' }}
        </span>
        <span class="insignia" [class.insignia-gris]="!asiento().ocupado">{{ asiento().ocupado ? 'Ocupado' : 'Libre' }}</span>
      </p>

      @if (asiento().registro; as r) {
        <dl>
          <dt>Nombre</dt><dd>{{ r.nombre_completo }}</dd>
          <dt>Folio</dt><dd>{{ r.folio }}</dd>
          <dt>Teléfono</dt>
          <dd>
            @if (r.telefono) {
              <a class="telefono" [href]="'tel:' + r.telefono"><app-icono nombre="phone" [tamano]="16" />{{ r.telefono }}</a>
            } @else {
              <span class="suave">No registrado</span>
            }
          </dd>
          <dt>Tipo de registro</dt><dd>{{ r.tipo === 'ESPECIAL' ? 'Especial' : 'General' }}</dd>
          @if (r.vehiculos) {
            <dt>Vehículo</dt>
            <dd>
              @for (v of r.vehiculos; track v.id) {
                <a class="vehiculo" [routerLink]="['/admin/vehiculos']" [queryParams]="{ q: v.placas }" (click)="cerrar.emit()">
                  <app-icono nombre="car" [tamano]="16" />{{ v.marca }} {{ v.modelo }} · {{ v.placas }}
                </a>
              } @empty {
                <span class="suave">Sin vehículo registrado</span>
              }
            </dd>
          }
        </dl>
      } @else {
        <p class="libre">Asiento libre</p>
      }

      <button type="button" class="fantasma cerrar" (click)="cerrar.emit()">
        <app-icono nombre="x" [tamano]="18" />
        Cerrar
      </button>
    </div>
  `,
  styles: `
    .vehiculo { display: inline-flex; align-items: center; gap: 6px; font-weight: 600; margin-right: 8px; }
    :host { position: fixed; inset: 0; z-index: 100; display: flex; align-items: center; justify-content: center; padding: 16px; }
    .fondo { position: absolute; inset: 0; background: rgba(15, 23, 42, 0.5); }
    .dialogo {
      position: relative; background: var(--fondo); border-radius: var(--radio-tarjeta); box-shadow: var(--sombra-elevada);
      padding: var(--e-5) var(--e-4) var(--e-4); width: 100%; max-width: 440px; max-height: 100%; overflow-y: auto;
    }
    .dialogo:focus { outline: none; }
    .equis { position: absolute; top: var(--e-2); right: var(--e-2); color: var(--gris-texto); }
    .asiento { font-size: 2.4rem; font-weight: 700; color: var(--acento); margin: 0; line-height: 1.1; }
    .ubicacion { font-size: 1.05rem; margin: 6px 0 8px; }
    .etiquetas { display: flex; gap: 8px; margin: 0 0 var(--e-3); }
    dl { margin: 0 0 var(--e-3); }
    dt { font-size: 0.75rem; color: var(--gris-texto); text-transform: uppercase; margin-top: 10px; }
    dd { margin: 0; font-weight: 500; }
    .telefono { display: inline-flex; align-items: center; gap: 6px; color: var(--acento); }
    .suave { color: var(--gris-texto); font-weight: 400; }
    .libre { font-size: 1.1rem; font-weight: 600; color: var(--exito); margin: 0 0 var(--e-3); }
    .cerrar { width: 100%; padding: 12px 18px; display: inline-flex; align-items: center; justify-content: center; gap: 8px; }
  `,
})
export class AsientoDialogoComponent {
  readonly asiento = input.required<AsientoAdmin>();
  readonly cerrar = output<void>();
}
