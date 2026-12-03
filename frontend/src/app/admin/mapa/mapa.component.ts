import { ChangeDetectionStrategy, Component, ElementRef, computed, inject, signal } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { forkJoin } from 'rxjs';
import { ApiService } from '../../core/api.service';
import { AsientoAdmin, AsientoPlano } from '../../core/modelos';
import { MapaAuditorioComponent } from '../../shared/mapa-auditorio/mapa-auditorio.component';
import { IconoComponent } from '../../shared/icono/icono.component';
import { AsientoDialogoComponent } from './asiento-dialogo.component';

@Component({
  selector: 'app-mapa-admin',
  imports: [MapaAuditorioComponent, IconoComponent, AsientoDialogoComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './mapa.component.html',
  styleUrl: './mapa.component.css',
})
export class MapaAdminComponent {
  private readonly api = inject(ApiService);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);

  readonly plano = signal<AsientoPlano[]>([]);
  readonly asientos = signal<AsientoAdmin[]>([]);
  readonly seleccionado = signal<AsientoAdmin | null>(null);
  readonly cargando = signal(true);
  readonly error = signal('');

  /** Texto del buscador y asiento ubicado (resaltado en el mapa). */
  readonly termino = signal('');
  readonly ubicado = signal<AsientoAdmin | null>(null);
  readonly resultados = computed(() => buscarAsientos(this.asientos(), this.termino()));
  private readonly ruta = inject(ActivatedRoute, { optional: true });

  readonly ocupados = computed(() => this.asientos().filter((a) => a.ocupado).length);
  readonly libres = computed(() => this.asientos().length - this.ocupados());

  constructor() {
    forkJoin({ plano: this.api.plano(), asientos: this.api.adminAsientos() }).subscribe({
      next: ({ plano, asientos }) => {
        this.plano.set(plano.asientos);
        this.asientos.set(asientos);
        this.cargando.set(false);
        // Desde Registros se llega con ?asiento=<número> para ubicarlo directamente.
        const n = Number(this.ruta?.snapshot.queryParamMap.get('asiento'));
        const a = Number.isInteger(n) ? asientos.find((x) => x.numero === n) : undefined;
        if (a) this.ubicado.set(a);
      },
      error: () => {
        this.error.set('No se pudo cargar el mapa.');
        this.cargando.set(false);
      },
    });
  }

  buscar(valor: string): void {
    this.termino.set(valor);
  }

  ubicar(a: AsientoAdmin): void {
    this.ubicado.set(a);
    this.termino.set('');
  }

  elegirPrimero(ev: Event): void {
    ev.preventDefault();
    const primero = this.resultados()[0];
    if (primero) this.ubicar(primero);
  }

  limpiarBusqueda(): void {
    this.termino.set('');
  }

  quitarResaltado(): void {
    this.ubicado.set(null);
  }

  elegir(a: AsientoAdmin): void {
    this.seleccionado.set(a);
  }

  /** Cierra la ventana y devuelve el foco al asiento que la abrió. */
  cerrarDialogo(): void {
    const a = this.seleccionado();
    this.seleccionado.set(null);
    if (!a) return;
    this.host.nativeElement.querySelector<HTMLElement>(`button.asiento[data-numero="${a.numero}"]`)?.focus();
  }
}

const normalizar = (t: string) =>
  t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();

/** Busca asientos ocupados por nombre o folio (sin acentos ni mayúsculas) o por etiqueta exacta (P123). */
export function buscarAsientos(asientos: AsientoAdmin[], termino: string, limite = 8): AsientoAdmin[] {
  const q = normalizar(termino);
  if (q.length < 2) return [];
  const palabras = q.split(/\s+/);
  const exacto = asientos.filter((a) => normalizar(a.etiqueta) === q);
  const coincidencias = asientos.filter((a) => {
    if (!a.registro) return false;
    const texto = normalizar(`${a.registro.nombre_completo} ${a.registro.folio}`);
    return palabras.every((p) => texto.includes(p));
  });
  return [...exacto, ...coincidencias.filter((a) => !exacto.includes(a))].slice(0, limite);
}
