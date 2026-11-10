import {
  AfterViewInit,
  OnDestroy,
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  computed,
  input,
  output,
  signal,
  viewChild,
} from '@angular/core';
import { AsientoAdmin, AsientoPlano, MiAsiento } from '../../core/modelos';
import { IconoComponent } from '../icono/icono.component';
import { agruparPorFila } from './mapa-auditorio.util';

export const ZOOM_MIN = 30;
export const ZOOM_MAX = 150;
const PASO_ZOOM = 10;
const RELLENO_VISOR = 32;

@Component({
  selector: 'app-mapa-auditorio',
  imports: [IconoComponent],
  host: { '[class.completo]': 'completo()' },
  templateUrl: './mapa-auditorio.component.html',
  styleUrl: './mapa-auditorio.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class MapaAuditorioComponent implements AfterViewInit, OnDestroy {
  /** Dimensiones de respaldo del salon (px); se usan las medidas reales cuando estan disponibles. */
  readonly anchoBase = 1872;
  readonly altoBase = 1130;
  readonly zoomMin = ZOOM_MIN;
  readonly zoomMax = ZOOM_MAX;
  readonly bloquesLetras = ['A', 'B', 'C', 'D', 'E'];

  readonly modo = input.required<'privado' | 'admin'>();
  readonly plano = input.required<AsientoPlano[]>();
  readonly propio = input<MiAsiento | null>(null);
  readonly ocupacion = input<AsientoAdmin[] | null>(null);
  /** El visor llena el alto de su contenedor. */
  readonly completo = input(false);
  /** Al medir el visor, el zoom inicial se ajusta al ancho. */
  readonly ajusteInicial = input(false);
  readonly seleccion = output<AsientoAdmin>();
  private readonly visor = viewChild<ElementRef<HTMLElement>>('visor');
  private readonly sala = viewChild<ElementRef<HTMLElement>>('sala');
  private observador: ResizeObserver | null = null;
  private ajustado = false;
  /** Tamano natural medido del salon (sin zoom). */
  readonly medidaSala = signal({ ancho: this.anchoBase, alto: this.altoBase });
  private readonly finMapa = viewChild<ElementRef<HTMLElement>>('finMapa');

  readonly zoom = signal(this.zoomInicial());
  readonly globoAbierto = signal(false);
  readonly escala = computed(() => this.zoom() / 100);

  private readonly propioBtn = viewChild<ElementRef<HTMLElement>>('propioBtn');

  readonly filas = computed(() => {
    const porNumero = new Map<number, AsientoAdmin>();
    for (const o of this.ocupacion() ?? []) porNumero.set(o.numero, o);
    const vista: AsientoAdmin[] = this.plano().map(
      (a) => porNumero.get(a.numero) ?? { ...a, ocupado: false, registro: null },
    );
    return agruparPorFila(vista);
  });

  ngAfterViewInit(): void {
    this.medirSala();
    if (this.ajusteInicial()) this.ajustarInicial();
    const visor = this.visor()?.nativeElement;
    if (visor && typeof ResizeObserver !== 'undefined') {
      this.observador = new ResizeObserver(() => {
        this.medirSala();
        if (this.ajusteInicial() && !this.ajustado) this.ajustarInicial();
      });
      this.observador.observe(visor);
    }
    const el = this.propioBtn()?.nativeElement;
    if (el && typeof el.scrollIntoView === 'function') {
      el.scrollIntoView({ block: 'center', inline: 'center' });
    }
  }

  esPropio(a: AsientoPlano): boolean {
    return this.propio()?.asiento.numero === a.numero;
  }

  titulo(a: AsientoAdmin): string {
    return `${a.etiqueta} - ${a.ocupado ? (a.registro?.nombre_completo ?? 'Ocupado') : 'Libre'}`;
  }

  cambiarZoom(valor: string): void {
    const n = Number(valor);
    if (Number.isFinite(n)) this.fijarZoom(n);
  }

  fijarZoom(n: number): void {
    this.zoom.set(Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, Math.round(n))));
  }

  acercar(): void {
    this.fijarZoom(this.zoom() + PASO_ZOOM);
  }

  alejar(): void {
    this.fijarZoom(this.zoom() - PASO_ZOOM);
  }

  /** Ajusta el zoom para que el salon quepa a lo ancho del visor. Devuelve false si no hay medida. */
  ajustar(): boolean {
    const visor = this.visor()?.nativeElement;
    if (!visor || visor.clientWidth <= 0) return false;
    this.medirSala();
    const disponible = visor.clientWidth - RELLENO_VISOR;
    this.fijarZoom(Math.floor((disponible / this.medidaSala().ancho) * 100));
    return true;
  }

  ngOnDestroy(): void {
    this.observador?.disconnect();
  }

  private ajustarInicial(): void {
    if (this.ajustar()) this.ajustado = true;
  }

  private medirSala(): void {
    const sala = this.sala()?.nativeElement;
    if (!sala || sala.offsetWidth <= 0 || sala.offsetHeight <= 0) return;
    const m = this.medidaSala();
    if (m.ancho !== sala.offsetWidth || m.alto !== sala.offsetHeight) {
      this.medidaSala.set({ ancho: sala.offsetWidth, alto: sala.offsetHeight });
    }
  }

  saltarMapa(ev: Event): void {
    ev.preventDefault();
    this.finMapa()?.nativeElement.focus();
  }

  alternarGlobo(): void {
    this.globoAbierto.update((v) => !v);
  }

  private zoomInicial(): number {
    try {
      if (typeof matchMedia === 'function' && matchMedia('(max-width: 768px)').matches) return 60;
    } catch {
      /* sin matchMedia */
    }
    return 100;
  }
}
