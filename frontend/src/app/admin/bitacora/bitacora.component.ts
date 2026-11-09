import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { ApiService } from '../../core/api.service';
import { EntradaAuditoria, Pagina } from '../../core/modelos';
import { PaginadorComponent } from '../../shared/paginador/paginador.component';

@Component({
  selector: 'app-bitacora',
  imports: [PaginadorComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <h1>Bitácora</h1>
    @if (error()) {
      <p class="alerta" role="alert">{{ error() }}</p>
    }
    @if (datos(); as d) {
      <div class="tabla">
        <table>
          <thead>
            <tr><th>Fecha</th><th>Usuario</th><th>Acción</th><th>Objeto</th><th>IP</th></tr>
          </thead>
          <tbody>
            @for (e of d.results; track e.id) {
              <tr>
                <td>{{ e.fecha }}</td>
                <td>{{ e.usuario }}</td>
                <td>{{ e.accion }}</td>
                <td>{{ e.objeto }}</td>
                <td>{{ e.ip }}</td>
              </tr>
            } @empty {
              <tr><td colspan="5">Sin entradas.</td></tr>
            }
          </tbody>
        </table>
      </div>
      <app-paginador [pagina]="pagina()" [total]="d.count" [tamano]="50" (cambia)="cargar($event)" />
    }
  `,
  styles: `.tabla { overflow-x: auto; }`,
})
export class BitacoraComponent {
  private readonly api = inject(ApiService);

  readonly pagina = signal(1);
  readonly datos = signal<Pagina<EntradaAuditoria> | null>(null);
  readonly error = signal('');

  constructor() {
    this.cargar(1);
  }

  cargar(p: number): void {
    this.pagina.set(p);
    this.api.adminAuditoria(p).subscribe({
      next: (d) => {
        this.error.set('');
        this.datos.set(d);
      },
      error: () => this.error.set('No se pudo cargar la bitácora.'),
    });
  }
}
