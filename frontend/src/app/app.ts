import { Component, DOCUMENT, ElementRef, Injector, afterNextRender, inject, signal, viewChild } from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { SwUpdate } from '@angular/service-worker';
import { NavigationEnd, Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { filter, map } from 'rxjs';
import { IconoComponent } from './shared/icono/icono.component';
import { LogoComponent } from './shared/logo/logo.component';

/** Solo '/admin' y '/admin/...' (con o sin query o fragmento); no '/administrador'. */
export function esRutaAdmin(url: string): boolean {
  const ruta = url.split(/[?#]/)[0];
  return ruta === '/admin' || ruta.startsWith('/admin/');
}

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, RouterLink, RouterLinkActive, IconoComponent, LogoComponent],
  templateUrl: './app.html',
  styleUrl: './app.css',
  host: {
    '(window:online)': 'enLinea.set(true)',
    '(window:offline)': 'enLinea.set(false)',
    '(document:keydown.escape)': 'alEscape()',
  },
})
export class App {
  protected readonly enLinea = signal(typeof navigator === 'undefined' ? true : navigator.onLine);
  protected readonly menuAbierto = signal(false);
  protected readonly anio = new Date().getFullYear();
  private readonly sw = inject(SwUpdate, { optional: true });
  private readonly router = inject(Router);
  private readonly injector = inject(Injector);
  private readonly botonMenu = viewChild<ElementRef<HTMLButtonElement>>('botonMenu');

  /**
   * El panel administrativo tiene su propio armazon: aqui se oculta el encabezado publico.
   * El valor inicial sale de la URL del documento porque al arrancar router.url aun es '/'.
   */
  protected readonly enAdmin = toSignal(
    this.router.events.pipe(
      filter((e): e is NavigationEnd => e instanceof NavigationEnd),
      map((e) => esRutaAdmin(e.urlAfterRedirects)),
    ),
    { initialValue: esRutaAdmin(inject(DOCUMENT).location?.pathname ?? this.router.url) },
  );

  constructor() {
    this.router.events
      .pipe(
        filter((e) => e instanceof NavigationEnd),
        takeUntilDestroyed(),
      )
      .subscribe(() => this.menuAbierto.set(false));

    const sw = this.sw;
    if (!sw?.isEnabled) return;
    sw.versionUpdates.pipe(takeUntilDestroyed()).subscribe((e) => {
      if (e.type === 'VERSION_READY') {
        void sw.activateUpdate().then(() => this.recargar());
      }
    });
    sw.unrecoverable.pipe(takeUntilDestroyed()).subscribe(() => this.recargar());
  }

  protected alternarMenu(): void {
    this.menuAbierto.update((v) => !v);
  }

  protected cerrarMenu(): void {
    this.menuAbierto.set(false);
  }

  protected alEscape(): void {
    if (!this.menuAbierto()) return;
    this.menuAbierto.set(false);
    afterNextRender(() => this.botonMenu()?.nativeElement.focus(), { injector: this.injector });
  }

  private recargar(): void {
    document.location.reload();
  }
}
