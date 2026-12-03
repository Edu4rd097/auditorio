import { ChangeDetectionStrategy, Component, DestroyRef, ElementRef, inject, signal, viewChild } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Subject, catchError, debounceTime, of, startWith, switchMap } from 'rxjs';
import { ApiService } from '../../core/api.service';
import { PaginaVehiculos, Vehiculo } from '../../core/modelos';
import { PaginadorComponent } from '../../shared/paginador/paginador.component';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { IconoComponent } from '../../shared/icono/icono.component';

@Component({
  selector: 'app-vehiculos',
  imports: [PaginadorComponent, IconoComponent, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './vehiculos.component.html',
  styleUrl: './vehiculos.component.css',
})
export class VehiculosComponent {
  private readonly api = inject(ApiService);

  readonly q = signal('');
  readonly pagina = signal(1);
  readonly datos = signal<PaginaVehiculos | null>(null);
  readonly error = signal('');
  /** Vehículo cuya foto se muestra ampliada. */
  readonly ampliada = signal<Vehiculo | null>(null);
  private readonly visor = viewChild<ElementRef<HTMLDialogElement>>('visor');

  private readonly busqueda$ = new Subject<string>();
  private readonly recarga$ = new Subject<void>();

  constructor() {
    const destruccion = inject(DestroyRef);
    // Desde Registros o el mapa se llega con ?q=<placas> para filtrar directamente.
    const inicial = inject(ActivatedRoute, { optional: true })?.snapshot.queryParamMap.get('q');
    if (inicial) this.q.set(inicial.slice(0, 40));
    this.busqueda$.pipe(debounceTime(300), takeUntilDestroyed(destruccion)).subscribe((v) => {
      this.q.set(v);
      this.pagina.set(1);
      this.recarga$.next();
    });
    this.recarga$
      .pipe(
        startWith(undefined),
        switchMap(() =>
          this.api.adminVehiculos(this.q() || undefined, this.pagina()).pipe(
            catchError(() => {
              this.error.set('No se pudieron cargar los vehículos.');
              return of(null);
            }),
          ),
        ),
        takeUntilDestroyed(destruccion),
      )
      .subscribe((d) => {
        if (d) this.error.set('');
        this.datos.set(d);
      });
  }

  buscar(valor: string): void {
    this.busqueda$.next(valor);
  }

  ampliar(v: Vehiculo): void {
    this.ampliada.set(v);
    const d = this.visor()?.nativeElement;
    if (d && !d.open) {
      if (typeof d.showModal === 'function') d.showModal();
      else d.setAttribute('open', '');
    }
  }

  cerrar(): void {
    const d = this.visor()?.nativeElement;
    if (d?.open) {
      if (typeof d.close === 'function') d.close();
      else d.removeAttribute('open');
    }
    this.ampliada.set(null);
  }

  /** Un clic fuera de la foto (en el fondo oscuro) cierra el visor. */
  clicFondo(ev: MouseEvent): void {
    const objetivo = ev.target as HTMLElement;
    if (objetivo === ev.currentTarget || objetivo.tagName === 'FIGURE') this.cerrar();
  }

  irAPagina(p: number): void {
    this.pagina.set(p);
    this.recarga$.next();
  }
}
