import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, DestroyRef, ElementRef, effect, inject, signal, viewChild } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Observable, Subject, catchError, debounceTime, map, of, startWith, switchMap } from 'rxjs';
import { ApiService } from '../../core/api.service';
import { AuthService } from '../../core/auth.service';
import { Pagina, RegistroEspecialAdmin, RegistroGeneralAdmin } from '../../core/modelos';
import { PaginadorComponent } from '../../shared/paginador/paginador.component';

type Tipo = 'general' | 'especial';
type Fila = RegistroGeneralAdmin | RegistroEspecialAdmin;

@Component({
  selector: 'app-registros',
  imports: [PaginadorComponent, DatePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './registros.component.html',
  styleUrl: './registros.component.css',
})
export class RegistrosComponent {
  private readonly api = inject(ApiService);
  protected readonly auth = inject(AuthService);

  readonly tipo = signal<Tipo>('general');
  readonly q = signal('');
  readonly pagina = signal(1);
  readonly datos = signal<Pagina<Fila> | null>(null);
  readonly error = signal('');
  readonly enlace = signal<string | null>(null);
  readonly copiado = signal(false);

  private readonly busqueda$ = new Subject<string>();
  private readonly recarga$ = new Subject<void>();

  private readonly dialogo = viewChild<ElementRef<HTMLElement>>('dialogo');
  private focoPrevio: HTMLElement | null = null;

  constructor() {
    effect(() => {
      const d = this.dialogo();
      if (d) {
        this.focoPrevio ??= document.activeElement as HTMLElement | null;
        d.nativeElement.focus();
      }
    });
    const destruccion = inject(DestroyRef);
    this.busqueda$.pipe(debounceTime(300), takeUntilDestroyed(destruccion)).subscribe((v) => {
      this.q.set(v);
      this.pagina.set(1);
      this.recarga$.next();
    });
    this.recarga$
      .pipe(
        startWith(undefined),
        switchMap(() => {
          const q = this.q() || undefined;
          const obs: Observable<Pagina<Fila>> =
            this.tipo() === 'general'
              ? this.api.adminGenerales(q, this.pagina())
              : this.api.adminEspeciales(q, this.pagina());
          return obs.pipe(
            map((d) => ({ d, e: '' })),
            catchError(() => of({ d: null, e: 'No se pudieron cargar los registros.' })),
          );
        }),
        takeUntilDestroyed(destruccion),
      )
      .subscribe(({ d, e }) => {
        this.datos.set(d);
        this.error.set(e);
      });
  }

  buscar(valor: string): void {
    this.busqueda$.next(valor);
  }

  cambiarTipo(t: Tipo): void {
    if (t === this.tipo()) return;
    this.tipo.set(t);
    this.pagina.set(1);
    this.recarga$.next();
  }

  irAPagina(p: number): void {
    this.pagina.set(p);
    this.recarga$.next();
  }

  reemitir(fila: Fila): void {
    if (!confirm('Se invalidará el enlace anterior. ¿Continuar?')) return;
    this.api.reemitirEnlace(this.tipo(), fila.id).subscribe({
      next: (r) => {
        this.copiado.set(false);
        this.enlace.set(r.url_privada);
      },
      error: () => this.error.set('No se pudo reemitir el enlace.'),
    });
  }

  async copiar(): Promise<void> {
    const url = this.enlace();
    if (!url) return;
    try {
      await navigator.clipboard.writeText(url);
      this.copiado.set(true);
    } catch {
      this.copiado.set(false);
    }
  }

  cerrarEnlace(): void {
    this.enlace.set(null);
    this.focoPrevio?.focus();
    this.focoPrevio = null;
  }

  correo(f: Fila): string {
    return 'correo' in f ? f.correo : '';
  }

  municipio(f: Fila): string {
    return 'municipio' in f ? (f.municipio ?? '') : '';
  }
}
