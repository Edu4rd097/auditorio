import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { forkJoin } from 'rxjs';
import { ApiService } from '../../core/api.service';
import { AsientoAdmin, AsientoPlano } from '../../core/modelos';
import { MapaAuditorioComponent } from '../../shared/mapa-auditorio/mapa-auditorio.component';
import { IconoComponent } from '../../shared/icono/icono.component';

@Component({
  selector: 'app-mapa-admin',
  imports: [MapaAuditorioComponent, IconoComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './mapa.component.html',
  styleUrl: './mapa.component.css',
})
export class MapaAdminComponent {
  private readonly api = inject(ApiService);

  readonly plano = signal<AsientoPlano[]>([]);
  readonly asientos = signal<AsientoAdmin[]>([]);
  readonly seleccionado = signal<AsientoAdmin | null>(null);
  readonly cargando = signal(true);
  readonly error = signal('');

  readonly ocupados = computed(() => this.asientos().filter((a) => a.ocupado).length);
  readonly libres = computed(() => this.asientos().length - this.ocupados());

  constructor() {
    forkJoin({ plano: this.api.plano(), asientos: this.api.adminAsientos() }).subscribe({
      next: ({ plano, asientos }) => {
        this.plano.set(plano.asientos);
        this.asientos.set(asientos);
        this.cargando.set(false);
      },
      error: () => {
        this.error.set('No se pudo cargar el mapa.');
        this.cargando.set(false);
      },
    });
  }

  elegir(a: AsientoAdmin): void {
    this.seleccionado.set(a);
  }
}
