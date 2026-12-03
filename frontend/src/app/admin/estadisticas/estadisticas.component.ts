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
import { Chart, ChartConfiguration, ChartDataset, registerables, TooltipItem } from 'chart.js';
import { ApiService } from '../../core/api.service';
import { Estadisticas, FilaCruzada } from '../../core/modelos';
import { IconoComponent } from '../../shared/icono/icono.component';
import { COLORES, colorCalor, fmt, hallazgos, hayTendencia, MEXICO, pct } from './estadisticas.util';

Chart.register(...registerables);

Chart.defaults.font.family = "'Inter', system-ui, sans-serif";
Chart.defaults.color = COLORES.texto;
Chart.defaults.borderColor = COLORES.rejilla;

type Grafica = Chart<'bar' | 'doughnut' | 'line'>;

/** Alto de una gráfica de barras horizontales según cuántas categorías tiene (para que no se encimen). */
const altoHorizontal = (n: number) => Math.max(160, n * 26 + 56);

@Component({
  selector: 'app-estadisticas',
  imports: [IconoComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './estadisticas.component.html',
  styleUrl: './estadisticas.component.css',
})
export class EstadisticasComponent {
  private readonly api = inject(ApiService);

  readonly datos = signal<Estadisticas | null>(null);
  readonly error = signal('');

  protected readonly fmt = fmt;
  protected readonly pct = pct;
  protected readonly colores = COLORES;
  protected readonly colorCalor = colorCalor;

  readonly hallazgos = computed(() => {
    const d = this.datos();
    return d ? hallazgos(d) : [];
  });
  readonly tendencia = computed(() => {
    const d = this.datos();
    return d ? hayTendencia(d) : { dias: false, horas: false };
  });
  readonly otrosPaises = computed(() => (this.datos()?.por_pais_tipo ?? []).filter((f) => f.nombre !== MEXICO));
  readonly bloques = computed(() => (this.datos()?.ocupacion.por_bloque ?? []).map((b) => b.bloque));
  /** Mapa de calor como filas: [{fila, celdas por bloque}]. */
  readonly calor = computed(() => {
    const d = this.datos();
    if (!d) return [];
    const porFila = new Map<number, Estadisticas['ocupacion']['mapa_calor']>();
    for (const c of d.ocupacion.mapa_calor) {
      const lista = porFila.get(c.fila) ?? [];
      lista.push(c);
      porFila.set(c.fila, lista);
    }
    const tipos = new Map(d.ocupacion.por_fila.map((f) => [f.fila, f.tipo]));
    return [...porFila.entries()]
      .sort(([a], [b]) => a - b)
      .map(([fila, celdas]) => ({
        fila,
        especial: tipos.get(fila) === 'ESPECIAL',
        celdas: [...celdas].sort((a, b) => a.bloque.localeCompare(b.bloque)),
      }));
  });
  readonly totalCruzado = computed(() => sumar(this.datos()?.por_pais_tipo ?? []));
  readonly totalEstados = computed(() => sumar(this.datos()?.por_estado_tipo ?? []));
  readonly unSoloDia = computed(() => {
    const dias = this.datos()?.tiempo.por_dia ?? [];
    return dias.length === 1 ? dias[0] : null;
  });

  protected readonly alto = {
    otros: computed(() => altoHorizontal(this.otrosPaises().length)),
    estados: computed(() => altoHorizontal(this.datos()?.por_estado_tipo.length ?? 0)),
    modelos: computed(() => altoHorizontal(this.datos()?.vehiculos?.top_modelos.length ?? 0)),
  };

  private readonly lienzoProcedencia = viewChild<ElementRef<HTMLCanvasElement>>('lienzoProcedencia');
  private readonly lienzoOtros = viewChild<ElementRef<HTMLCanvasElement>>('lienzoOtros');
  private readonly lienzoEstados = viewChild<ElementRef<HTMLCanvasElement>>('lienzoEstados');
  private readonly lienzoBloques = viewChild<ElementRef<HTMLCanvasElement>>('lienzoBloques');
  private readonly lienzoFilas = viewChild<ElementRef<HTMLCanvasElement>>('lienzoFilas');
  private readonly lienzoDias = viewChild<ElementRef<HTMLCanvasElement>>('lienzoDias');
  private readonly lienzoHoras = viewChild<ElementRef<HTMLCanvasElement>>('lienzoHoras');
  private readonly lienzoMarcas = viewChild<ElementRef<HTMLCanvasElement>>('lienzoMarcas');
  private readonly lienzoModelos = viewChild<ElementRef<HTMLCanvasElement>>('lienzoModelos');
  private readonly lienzoAnios = viewChild<ElementRef<HTMLCanvasElement>>('lienzoAnios');
  private readonly lienzos = {
    procedencia: this.lienzoProcedencia,
    otros: this.lienzoOtros,
    estados: this.lienzoEstados,
    bloques: this.lienzoBloques,
    filas: this.lienzoFilas,
    dias: this.lienzoDias,
    horas: this.lienzoHoras,
    marcas: this.lienzoMarcas,
    modelos: this.lienzoModelos,
    anios: this.lienzoAnios,
  };

  private graficas: Grafica[] = [];

  constructor() {
    inject(DestroyRef).onDestroy(() => this.destruirGraficas());
    this.api.adminEstadisticas().subscribe({
      next: (d) => this.datos.set(d),
      error: () => this.error.set('No se pudieron cargar las estadísticas.'),
    });
    effect(() => {
      const d = this.datos();
      const l = Object.fromEntries(
        Object.entries(this.lienzos).map(([k, v]) => [k, v()?.nativeElement ?? null]),
      ) as Record<keyof typeof this.lienzos, HTMLCanvasElement | null>;
      if (!d || !l.procedencia) return;
      this.destruirGraficas();
      const crear = (lienzo: HTMLCanvasElement | null, config: () => ChartConfiguration<'bar' | 'doughnut' | 'line'>) => {
        if (!lienzo) return;
        try {
          this.graficas.push(new Chart(lienzo, config()));
        } catch {
          /* sin canvas (pruebas): las tablas siguen mostrando los datos */
        }
      };
      const t = d.totales;
      crear(l.procedencia, () => this.dona(t.de_mexico, t.de_otros_paises));
      crear(l.otros, () => this.barrasPorTipo(this.otrosPaises(), true));
      crear(l.estados, () => this.barrasPorTipo(d.por_estado_tipo, true));
      crear(l.bloques, () =>
        this.ocupadosLibres(
          d.ocupacion.por_bloque.map((b) => `Bloque ${b.bloque}`),
          d.ocupacion.por_bloque.map((b) => b.ocupados),
          d.ocupacion.por_bloque.map((b) => b.libres),
        ),
      );
      crear(l.filas, () =>
        this.ocupadosLibres(
          d.ocupacion.por_fila.map((f) => `${f.fila}`),
          d.ocupacion.por_fila.map((f) => f.ocupados),
          d.ocupacion.por_fila.map((f) => f.libres),
        ),
      );
      crear(l.dias, () => this.lineaDias(d));
      crear(l.horas, () => this.barrasHoras(d));
      const v = d.vehiculos;
      if (v) {
        crear(l.marcas, () => this.barrasSimple(v.por_marca.map((f) => f.nombre), v.por_marca.map((f) => f.total), 'Vehículos', false));
        crear(l.modelos, () => this.barrasSimple(v.top_modelos.map((f) => f.nombre), v.top_modelos.map((f) => f.total), 'Vehículos', true));
        crear(l.anios, () => this.barrasSimple(v.por_anio.map((f) => `${f.anio}`), v.por_anio.map((f) => f.total), 'Vehículos', false));
      }
    });
  }

  private destruirGraficas(): void {
    this.graficas.forEach((g) => g.destroy());
    this.graficas = [];
  }

  // --- configuraciones ---

  private base(horizontal: boolean, apilada: boolean, leyenda: boolean) {
    const eje = { grid: { color: COLORES.rejilla }, border: { display: false }, beginAtZero: true, ticks: { precision: 0 }, stacked: apilada };
    const categorias = { grid: { display: false }, border: { display: false }, stacked: apilada, ticks: { autoSkip: false } };
    return {
      responsive: true,
      maintainAspectRatio: false,
      indexAxis: horizontal ? ('y' as const) : ('x' as const),
      interaction: { mode: 'index' as const, intersect: false },
      plugins: {
        legend: { display: leyenda, position: 'top' as const, align: 'start' as const, labels: { color: COLORES.tinta, usePointStyle: true, boxWidth: 8 } },
        tooltip: { callbacks: { label: (c: TooltipItem<'bar'>) => `${c.dataset.label}: ${fmt(Number(c.raw))}` } },
      },
      scales: horizontal ? { x: eje, y: categorias } : { x: categorias, y: eje },
    };
  }

  private serie(etiqueta: string, datos: number[], color: string, horizontal: boolean): ChartDataset<'bar'> {
    return {
      label: etiqueta,
      data: datos,
      backgroundColor: color,
      borderColor: '#ffffff',
      borderWidth: horizontal ? { right: 2 } : { top: 2 },
      borderRadius: 4,
      borderSkipped: 'start',
      maxBarThickness: 28,
    };
  }

  private barrasPorTipo(filas: FilaCruzada[], horizontal: boolean): ChartConfiguration<'bar'> {
    return {
      type: 'bar',
      data: {
        labels: filas.map((f) => f.nombre),
        datasets: [
          this.serie('General', filas.map((f) => f.general), COLORES.general, horizontal),
          this.serie('Especial', filas.map((f) => f.especial), COLORES.especial, horizontal),
        ],
      },
      options: this.base(horizontal, true, true),
    };
  }

  private ocupadosLibres(etiquetas: string[], ocupados: number[], libres: number[]): ChartConfiguration<'bar'> {
    return {
      type: 'bar',
      data: {
        labels: etiquetas,
        datasets: [
          this.serie('Ocupados', ocupados, COLORES.general, false),
          this.serie('Libres', libres, COLORES.libre, false),
        ],
      },
      options: this.base(false, true, true),
    };
  }

  private barrasSimple(etiquetas: string[], datos: number[], etiqueta: string, horizontal: boolean): ChartConfiguration<'bar'> {
    return {
      type: 'bar',
      data: { labels: etiquetas, datasets: [this.serie(etiqueta, datos, COLORES.general, horizontal)] },
      options: this.base(horizontal, false, false),
    };
  }

  private dona(mexico: number, otros: number): ChartConfiguration<'doughnut'> {
    const total = mexico + otros;
    return {
      type: 'doughnut',
      data: {
        labels: [MEXICO, 'Otros países'],
        datasets: [{ data: [mexico, otros], backgroundColor: [COLORES.general, COLORES.especial], borderColor: '#ffffff', borderWidth: 2 }],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        cutout: '66%',
        plugins: {
          legend: { position: 'bottom', labels: { color: COLORES.tinta, usePointStyle: true, boxWidth: 8 } },
          tooltip: {
            callbacks: {
              label: (c) => `${c.label}: ${fmt(Number(c.raw))} (${pct(total ? Math.round((Number(c.raw) * 1000) / total) / 10 : 0)})`,
            },
          },
        },
      },
    };
  }

  private lineaDias(d: Estadisticas): ChartConfiguration<'line'> {
    const dias = d.tiempo.por_dia;
    const linea = (etiqueta: string, datos: number[], color: string) => ({
      label: etiqueta,
      data: datos,
      borderColor: color,
      backgroundColor: color,
      borderWidth: 2,
      pointRadius: 4,
      pointBorderColor: '#ffffff',
      pointBorderWidth: 2,
      tension: 0.25,
    });
    return {
      type: 'line',
      data: {
        labels: dias.map((x) => fechaCorta(x.fecha)),
        datasets: [linea('General', dias.map((x) => x.general), COLORES.general), linea('Especial', dias.map((x) => x.especial), COLORES.especial)],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        interaction: { mode: 'index', intersect: false },
        plugins: { legend: { position: 'top', align: 'start', labels: { color: COLORES.tinta, usePointStyle: true, boxWidth: 8 } } },
        scales: { x: { grid: { display: false } }, y: { beginAtZero: true, ticks: { precision: 0 }, grid: { color: COLORES.rejilla }, border: { display: false } } },
      },
    };
  }

  private barrasHoras(d: Estadisticas): ChartConfiguration<'bar'> {
    const horas = d.tiempo.por_hora;
    return {
      type: 'bar',
      data: {
        labels: horas.map((h) => `${String(h.hora).padStart(2, '0')}:00`),
        datasets: [
          this.serie('General', horas.map((h) => h.general), COLORES.general, false),
          this.serie('Especial', horas.map((h) => h.especial), COLORES.especial, false),
        ],
      },
      options: this.base(false, true, true),
    };
  }

  protected porcentaje(parte: number, total: number): number {
    return total ? Math.round((parte * 1000) / total) / 10 : 0;
  }

  protected fechaLarga(iso: string): string {
    const [a, m, d] = iso.split('-').map(Number);
    return new Date(a, m - 1, d).toLocaleDateString('es-MX', { day: 'numeric', month: 'long', year: 'numeric' });
  }
}

function sumar(filas: FilaCruzada[]) {
  return filas.reduce(
    (s, f) => ({ general: s.general + f.general, especial: s.especial + f.especial, total: s.total + f.total }),
    { general: 0, especial: 0, total: 0 },
  );
}

function fechaCorta(iso: string): string {
  const [a, m, d] = iso.split('-').map(Number);
  return new Date(a, m - 1, d).toLocaleDateString('es-MX', { day: 'numeric', month: 'short' });
}
