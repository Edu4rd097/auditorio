import { ChangeDetectionStrategy, Component, DestroyRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Subject, catchError, debounceTime, of, startWith, switchMap } from 'rxjs';
import { ApiService } from '../../core/api.service';
import { PaginaVehiculos } from '../../core/modelos';
import { PaginadorComponent } from '../../shared/paginador/paginador.component';
import { IconoComponent } from '../../shared/icono/icono.component';

@Component({
  selector: 'app-vehiculos',
  imports: [PaginadorComponent, IconoComponent],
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

  private readonly busqueda$ = new Subject<string>();
  private readonly recarga$ = new Subject<void>();

  constructor() {
    const destruccion = inject(DestroyRef);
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

  irAPagina(p: number): void {
    this.pagina.set(p);
    this.recarga$.next();
  }
}
