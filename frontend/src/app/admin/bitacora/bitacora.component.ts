import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Subject, catchError, map, of, startWith, switchMap } from 'rxjs';
import { ApiService } from '../../core/api.service';
import { EntradaAuditoria, Pagina } from '../../core/modelos';
import { PaginadorComponent } from '../../shared/paginador/paginador.component';
import { IconoComponent } from '../../shared/icono/icono.component';

@Component({
  selector: 'app-bitacora',
  imports: [PaginadorComponent, DatePipe, IconoComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (error()) {
      <p class="alerta" role="alert"><app-icono nombre="circle-alert" />{{ error() }}</p>
    }
    @if (datos(); as d) {
      <div class="tabla" role="region" tabindex="0" aria-label="Tabla de bitácora">
        <table>
          <thead>
            <tr><th>Fecha</th><th>Usuario</th><th>Acción</th><th>Objeto</th><th>IP</th></tr>
          </thead>
          <tbody>
            @for (e of d.results; track e.id) {
              <tr>
                <td class="nowrap">{{ e.fecha | date: 'dd/MM/yyyy HH:mm' }}</td>
                <td>{{ e.usuario }}</td>
                <td>{{ e.accion }}</td>
                <td>{{ e.objeto }}</td>
                <td>{{ e.ip }}</td>
              </tr>
            } @empty {
              <tr><td colspan="5" class="vacio">Sin entradas.</td></tr>
            }
          </tbody>
        </table>
      </div>
      <app-paginador [pagina]="pagina()" [total]="d.count" [tamano]="50" (cambia)="cargar($event)" />
    }
  `,
  styles: `
    .nowrap { white-space: nowrap; }
    .vacio { color: var(--gris-texto); text-align: center; padding: var(--e-4); }
  `,
})
export class BitacoraComponent {
  private readonly api = inject(ApiService);

  readonly pagina = signal(1);
  readonly datos = signal<Pagina<EntradaAuditoria> | null>(null);
  readonly error = signal('');

  private readonly carga$ = new Subject<void>();

  constructor() {
    this.carga$
      .pipe(
        startWith(undefined),
        switchMap(() =>
          this.api.adminAuditoria(this.pagina()).pipe(
            map((d) => ({ d, e: '' })),
            catchError(() => of({ d: null, e: 'No se pudo cargar la bitácora.' })),
          ),
        ),
        takeUntilDestroyed(),
      )
      .subscribe(({ d, e }) => {
        if (d) this.datos.set(d);
        this.error.set(e);
      });
  }

  cargar(p: number): void {
    this.pagina.set(p);
    this.carga$.next();
  }
}
