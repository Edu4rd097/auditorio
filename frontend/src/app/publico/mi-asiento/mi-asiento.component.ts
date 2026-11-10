import { Component, inject, signal } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { HttpErrorResponse } from '@angular/common/http';
import { forkJoin } from 'rxjs';
import { ApiService } from '../../core/api.service';
import { AsientoPlano, MiAsiento } from '../../core/modelos';
import { MapaAuditorioComponent } from '../../shared/mapa-auditorio/mapa-auditorio.component';
import { IconoComponent } from '../../shared/icono/icono.component';

type Estado = 'cargando' | 'listo' | 'no-valido' | 'error';

@Component({
  selector: 'app-mi-asiento',
  imports: [MapaAuditorioComponent, RouterLink, IconoComponent],
  template: `
    <div>
      @switch (estado()) {
        @case ('cargando') {
          <p role="status">Cargando tu asiento...</p>
        }
        @case ('no-valido') {
          <div class="tarjeta">
            <h1>Enlace no válido</h1>
            <p>Revisa que el enlace esté completo o solicita uno nuevo a los organizadores.</p>
            <a class="boton" routerLink="/">Ir al inicio <app-icono nombre="arrow-right" [tamano]="18" /></a>
          </div>
        }
        @case ('error') {
          <div class="tarjeta">
            <p class="alerta" role="alert"><app-icono nombre="circle-alert" />No se pudo cargar la información. Intenta de nuevo.</p>
            <button type="button" class="reintentar" (click)="cargar()"><app-icono nombre="refresh-cw" [tamano]="18" /> Reintentar</button>
          </div>
        }
        @case ('listo') {
          @if (mio(); as m) {
            <div class="tarjeta ficha">
              <h1>{{ m.nombre_completo }}</h1>
              <p class="asiento" [attr.aria-label]="'Asiento ' + m.asiento.etiqueta">{{ m.asiento.etiqueta }}</p>
              <p>Bloque {{ m.asiento.bloque }}, Fila {{ m.asiento.fila }}</p>
              <p>
                Folio: <strong>{{ m.folio }}</strong><br />
                Tipo: {{ m.tipo === 'ESPECIAL' ? 'Invitado especial' : 'General' }}
              </p>
              <a class="boton" [href]="api.comprobanteUrl(token)" download><app-icono nombre="download" [tamano]="18" /> Descargar comprobante (PDF)</a>
            </div>
            @if (plano(); as p) {
              <app-mapa-auditorio modo="privado" [plano]="p" [propio]="m" />
            }
          }
        }
      }
    </div>
  `,
  styles: `
    .ficha { margin-bottom: var(--e-4); }
    .asiento { font-size: 2.6rem; font-weight: 700; color: var(--acento); margin: var(--e-1) 0; letter-spacing: -0.02em; }
  `,
})
export class MiAsientoComponent {
  protected readonly api = inject(ApiService);
  protected readonly token = inject(ActivatedRoute).snapshot.paramMap.get('token') ?? '';

  protected readonly estado = signal<Estado>('cargando');
  protected readonly mio = signal<MiAsiento | null>(null);
  protected readonly plano = signal<AsientoPlano[] | null>(null);

  constructor() {
    this.cargar();
  }

  protected cargar(): void {
    this.estado.set('cargando');
    forkJoin({ plano: this.api.plano(), mio: this.api.miAsiento(this.token) }).subscribe({
      next: ({ plano, mio }) => {
        this.plano.set(plano.asientos);
        this.mio.set(mio);
        this.estado.set('listo');
      },
      error: (err) => {
        this.estado.set(err instanceof HttpErrorResponse && err.status === 404 ? 'no-valido' : 'error');
      },
    });
  }
}
