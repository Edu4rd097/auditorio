import {
  AfterViewInit,
  OnDestroy,
  afterRenderEffect,
  untracked,
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  computed,
  effect,
  input,
  output,
  signal,
  viewChild,
} from '@angular/core';
import { AsientoAdmin, AsientoPlano, MiAsiento } from '../../core/modelos';
import { IconoComponent } from '../icono/icono.component';
import { agruparPorFila, ANCHO_BLOQUE, Arco, calcularCurva } from './mapa-auditorio.util';

export const ZOOM_MIN = 15;
export const ZOOM_MAX = 150;
const PASO_ZOOM = 10;
/** Zoom mínimo al resaltar un asiento, para que se lea su número. */
const ZOOM_RESALTADO = 90;
const RELLENO_VISOR = 32;
/** Medida de respaldo (px) solo hasta que el salón se mida en el DOM (p. ej. sin layout). */
const SALA_RESPALDO = { ancho: 1872, alto: 1130 };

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
  /** Número de asiento a resaltar (por ejemplo, el resultado de una búsqueda). */
  readonly resaltado = input<number | null>(null);
  readonly seleccion = output<AsientoAdmin>();
  private readonly visor = viewChild<ElementRef<HTMLElement>>('visor');
  private readonly sala = viewChild<ElementRef<HTMLElement>>('sala');
  private observador: ResizeObserver | null = null;
  /** Mientras el usuario no cambie el zoom a mano, el mapa se reajusta al ancho al cambiar el visor. */
  private zoomManual = false;
  /** Tamano natural medido del salon (sin zoom). */
  readonly medidaSala = signal({ ...SALA_RESPALDO });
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

  /** Curvatura de cada fila: los asientos siguen un arco alrededor del escenario. */
  readonly curva = computed(() => calcularCurva(this.filas()));
  readonly anchoBloque = ANCHO_BLOQUE;

  constructor() {
    // Al resaltar un asiento: acerca la vista lo suficiente para leerlo y lo centra en el visor.
    effect(() => {
      const n = this.resaltado();
      if (n == null) return;
      untracked(() => {
        if (this.zoom() < ZOOM_RESALTADO) {
          this.zoomManual = true;
          this.fijarZoom(ZOOM_RESALTADO);
        }
        setTimeout(() => this.centrarAsiento(n), 150);
      });
    });
    // Vuelve a medir cuando cambia el plano o la ocupación (cambia el contenido del salón).
    afterRenderEffect(() => {
      this.filas();
      untracked(() => {
        this.medirSala();
        if (this.debeAjustar()) this.ajustar();
      });
    });
  }

  ngAfterViewInit(): void {
    this.medirSala();
    if (this.debeAjustar()) this.ajustar();
    const visor = this.visor()?.nativeElement;
    if (visor && typeof ResizeObserver !== 'undefined') {
      this.observador = new ResizeObserver(() => {
        this.medirSala();
        if (this.debeAjustar()) this.ajustar();
      });
      this.observador.observe(visor);
    }
    const el = this.propioBtn()?.nativeElement;
    if (el && typeof el.scrollIntoView === 'function') {
      el.scrollIntoView({ block: 'center', inline: 'center' });
    }
  }

  mover(a: Arco | undefined): string | null {
    return a ? `translateY(${a.dy}px) rotate(${a.giro}deg)` : null;
  }

  bajar(a: Arco | undefined): string | null {
    return a ? `translateY(${a.dy}px)` : null;
  }

  girar(a: Arco | undefined): string | null {
    return a ? `rotate(${a.giro}deg)` : null;
  }

  esPropio(a: AsientoPlano): boolean {
    return this.propio()?.asiento.numero === a.numero;
  }

  titulo(a: AsientoAdmin): string {
    return `${a.etiqueta} - ${a.ocupado ? (a.registro?.nombre_completo ?? 'Ocupado') : 'Libre'}`;
  }

  cambiarZoom(valor: string): void {
    const n = Number(valor);
    if (!Number.isFinite(n)) return;
    this.zoomManual = true;
    this.fijarZoom(n);
  }

  fijarZoom(n: number): void {
    this.zoom.set(Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, Math.round(n))));
  }

  acercar(): void {
    this.zoomManual = true;
    this.fijarZoom(this.zoom() + PASO_ZOOM);
  }

  alejar(): void {
    this.zoomManual = true;
    this.fijarZoom(this.zoom() - PASO_ZOOM);
  }

  /** Ajusta el zoom para que el salon quepa a lo ancho del visor. Devuelve false si no hay medida. */
  ajustar(): boolean {
    const visor = this.visor()?.nativeElement;
    if (!visor || visor.clientWidth <= 0) return false;
    this.zoomManual = false;
    this.medirSala();
    const disponible = visor.clientWidth - RELLENO_VISOR;
    this.fijarZoom(Math.floor((disponible / this.medidaSala().ancho) * 100));
    return true;
  }

  ngOnDestroy(): void {
    this.observador?.disconnect();
  }

  private medirSala(): void {
    const sala = this.sala()?.nativeElement;
    if (!sala || sala.offsetWidth <= 0 || sala.offsetHeight <= 0) return;
    const m = this.medidaSala();
    if (m.ancho !== sala.offsetWidth || m.alto !== sala.offsetHeight) {
      this.medidaSala.set({ ancho: sala.offsetWidth, alto: sala.offsetHeight });
    }
  }

  /** El ajuste automático al ancho no aplica si el usuario movió el zoom o hay un asiento resaltado. */
  private debeAjustar(): boolean {
    return this.ajusteInicial() && !this.zoomManual && this.resaltado() == null;
  }

  /** Desplaza el visor para que el asiento quede al centro. */
  centrarAsiento(numero: number): void {
    const visor = this.visor()?.nativeElement;
    const el = visor?.querySelector<HTMLElement>(`[data-numero="${numero}"]`);
    if (!visor || !el) return;
    const v = visor.getBoundingClientRect();
    const a = el.getBoundingClientRect();
    const izquierda = visor.scrollLeft + (a.left - v.left) - (visor.clientWidth - a.width) / 2;
    const arriba = visor.scrollTop + (a.top - v.top) - (visor.clientHeight - a.height) / 2;
    if (typeof visor.scrollTo === 'function') visor.scrollTo({ left: izquierda, top: arriba, behavior: 'smooth' });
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
