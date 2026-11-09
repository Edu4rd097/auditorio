import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  computed,
  effect,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { Chart, ChartConfiguration, registerables } from 'chart.js';
import { ApiService } from '../../core/api.service';
import { Estadisticas, FilaEstadistica } from '../../core/modelos';
import { TarjetaKpiComponent } from '../../shared/tarjeta-kpi/tarjeta-kpi.component';

Chart.register(...registerables);

const ACENTO = '#1f4e8c';
const SUAVE = '#9fb8d6';

@Component({
  selector: 'app-estadisticas',
  imports: [TarjetaKpiComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './estadisticas.component.html',
  styleUrl: './estadisticas.component.css',
})
export class EstadisticasComponent {
  private readonly api = inject(ApiService);

  readonly datos = signal<Estadisticas | null>(null);
  readonly error = signal('');

  readonly lienzoPais = viewChild<ElementRef<HTMLCanvasElement>>('lienzoPais');
  readonly lienzoEstado = viewChild<ElementRef<HTMLCanvasElement>>('lienzoEstado');
  readonly lienzoProcedencia = viewChild<ElementRef<HTMLCanvasElement>>('lienzoProcedencia');

  readonly municipios = computed(() => (this.datos()?.por_municipio ?? []).slice(0, 50));

  private graficas: Chart[] = [];

  constructor() {
    inject(DestroyRef).onDestroy(() => this.destruirGraficas());
    this.api.adminEstadisticas().subscribe({
      next: (d) => this.datos.set(d),
      error: () => this.error.set('No se pudieron cargar las estadísticas.'),
    });
    effect(() => {
      const d = this.datos();
      const pais = this.lienzoPais()?.nativeElement;
      const estado = this.lienzoEstado()?.nativeElement;
      const procedencia = this.lienzoProcedencia()?.nativeElement;
      if (!d || !pais || !estado || !procedencia) return;
      this.destruirGraficas();
      this.graficas = [
        new Chart(pais, this.barras('Registros por país', d.por_pais.slice(0, 10))),
        new Chart(estado, this.barras('Registros por estado', d.por_estado.slice(0, 10))),
        new Chart(procedencia, this.dona(d.por_pais)),
      ];
    });
  }

  private destruirGraficas(): void {
    this.graficas.forEach((g) => g.destroy());
    this.graficas = [];
  }

  private barras(etiqueta: string, filas: FilaEstadistica[]): ChartConfiguration {
    return {
      type: 'bar',
      data: {
        labels: filas.map((f) => f.nombre),
        datasets: [{ label: etiqueta, data: filas.map((f) => f.total), backgroundColor: ACENTO }],
      },
      options: { responsive: true, plugins: { legend: { display: false } }, scales: { y: { beginAtZero: true } } },
    };
  }

  private dona(porPais: FilaEstadistica[]): ChartConfiguration {
    const mexico = porPais.filter((f) => f.nombre === 'México').reduce((s, f) => s + f.total, 0);
    const extranjero = porPais.filter((f) => f.nombre !== 'México').reduce((s, f) => s + f.total, 0);
    return {
      type: 'doughnut',
      data: {
        labels: ['México', 'Extranjero'],
        datasets: [{ data: [mexico, extranjero], backgroundColor: [ACENTO, SUAVE] }],
      },
      options: { responsive: true },
    };
  }
}
