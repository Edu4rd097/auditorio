import {
  AfterViewInit,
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
import { agruparPorFila } from './mapa-auditorio.util';

@Component({
  selector: 'app-mapa-auditorio',
  templateUrl: './mapa-auditorio.component.html',
  styleUrl: './mapa-auditorio.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class MapaAuditorioComponent implements AfterViewInit {
  /** Dimensiones naturales del salon (px) para dimensionar el contenedor al hacer zoom. */
  readonly anchoBase = 1872;
  readonly altoBase = 1130;
  readonly bloquesLetras = ['A', 'B', 'C', 'D', 'E'];

  readonly modo = input.required<'privado' | 'admin'>();
  readonly plano = input.required<AsientoPlano[]>();
  readonly propio = input<MiAsiento | null>(null);
  readonly ocupacion = input<AsientoAdmin[] | null>(null);
  readonly seleccion = output<AsientoAdmin>();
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
    if (Number.isFinite(n)) this.zoom.set(Math.min(150, Math.max(40, n)));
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
