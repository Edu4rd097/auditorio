import { AfterViewInit, Component, OnDestroy, ElementRef, HostListener, inject, input, output, signal, viewChild } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ApiService } from '../../core/api.service';
import { RespuestaRegistro } from '../../core/modelos';

@Component({
  selector: 'app-modal-confirmacion',
  imports: [RouterLink],
  template: `
    <div class="fondo"></div>
    <div
      #dialogo
      class="dialogo"
      role="dialog"
      aria-modal="true"
      aria-labelledby="modal-titulo"
      tabindex="-1"
    >
      <h2 id="modal-titulo">Registro confirmado</h2>
      <p class="nombre">{{ respuesta().nombre_completo }}</p>
      <p class="asiento" aria-label="Asiento {{ respuesta().asiento.etiqueta }}">
        {{ respuesta().asiento.etiqueta }}
      </p>
      <p class="ubicacion">
        Bloque {{ respuesta().asiento.bloque }}, Fila {{ respuesta().asiento.fila }}
      </p>
      <p class="datos">
        Folio: <strong>{{ respuesta().folio }}</strong><br />
        Tipo: {{ respuesta().tipo === 'ESPECIAL' ? 'Invitado especial' : 'General' }}
      </p>

      <div class="acciones">
        <a class="boton" [href]="api.comprobanteUrl(respuesta().token)" download>
          Descargar comprobante (PDF)
        </a>
        <a class="boton secundario" [routerLink]="['/mi-asiento', respuesta().token]">
          Ver mi lugar en el mapa
        </a>
      </div>

      <div class="campo">
        <label for="url-privada">Tu enlace privado</label>
        <div class="enlace">
          <input id="url-privada" type="text" readonly [value]="respuesta().url_privada" />
          <button type="button" class="secundario" (click)="copiar()">Copiar enlace</button>
        </div>
        @if (mensajeCopia()) {
          <div class="pista" role="status">{{ mensajeCopia() }}</div>
        }
      </div>

      <p class="aviso">Guarda este enlace: es la única forma de consultar tu asiento.</p>
      @if (respuesta().tipo === 'ESPECIAL') {
        <p class="aviso">También te enviamos esta información por correo.</p>
      }

      <button type="button" class="cerrar" (click)="cerrar.emit()">Cerrar</button>
    </div>
  `,
  styles: `
    :host { position: fixed; inset: 0; z-index: 100; display: flex; align-items: center; justify-content: center; padding: 16px; }
    .fondo { position: absolute; inset: 0; background: rgba(17, 24, 39, 0.5); }
    .dialogo {
      position: relative;
      background: var(--fondo);
      border-radius: var(--radio);
      padding: 24px;
      width: 100%;
      max-width: 520px;
      max-height: 100%;
      overflow-y: auto;
      text-align: center;
    }
    .dialogo:focus { outline: none; }
    .nombre { font-size: 1.1rem; font-weight: 600; margin: 0 0 8px; }
    .asiento { font-size: 3rem; font-weight: 700; color: var(--acento); margin: 0; line-height: 1.1; }
    .ubicacion { font-size: 1.1rem; margin: 4px 0 12px; }
    .datos { color: var(--texto-suave); }
    .acciones { display: flex; flex-direction: column; gap: 10px; margin: 16px 0; }
    .acciones .boton { padding: 13px 18px; }
    .campo { text-align: left; }
    .enlace { display: flex; gap: 8px; }
    .enlace button { white-space: nowrap; }
    .aviso { font-weight: 500; margin: 8px 0; }
    .cerrar { width: 100%; padding: 13px 18px; margin-top: 8px; }
  `,
})
export class ModalConfirmacionComponent implements AfterViewInit, OnDestroy {
  protected readonly api = inject(ApiService);

  readonly respuesta = input.required<RespuestaRegistro>();
  readonly cerrar = output<void>();

  protected readonly mensajeCopia = signal('');
  private readonly dialogo = viewChild.required<ElementRef<HTMLElement>>('dialogo');
  private readonly previo = document.activeElement as HTMLElement | null;

  ngAfterViewInit(): void {
    this.dialogo().nativeElement.focus();
  }

  @HostListener('document:keydown.escape')
  protected alEscape(): void {
    this.cerrar.emit();
  }

  @HostListener('document:keydown', ['$event'])
  protected alTab(e: KeyboardEvent): void {
    if (e.key !== 'Tab') return;
    const dialogo = this.dialogo().nativeElement;
    const f = Array.from(
      dialogo.querySelectorAll<HTMLElement>('a[href], button:not([disabled]), input:not([disabled])'),
    );
    if (!f.length) return;
    const primero = f[0];
    const ultimo = f[f.length - 1];
    const activo = document.activeElement;
    if (!dialogo.contains(activo) || activo === dialogo) {
      e.preventDefault();
      (e.shiftKey ? ultimo : primero).focus();
    } else if (e.shiftKey && activo === primero) {
      e.preventDefault();
      ultimo.focus();
    } else if (!e.shiftKey && activo === ultimo) {
      e.preventDefault();
      primero.focus();
    }
  }

  protected async copiar(): Promise<void> {
    try {
      await navigator.clipboard.writeText(this.respuesta().url_privada);
      this.mensajeCopia.set('Enlace copiado.');
    } catch {
      this.mensajeCopia.set('No se pudo copiar. Selecciona el enlace y cópialo manualmente.');
    }
  }

  ngOnDestroy(): void {
    this.previo?.focus?.();
  }
}
