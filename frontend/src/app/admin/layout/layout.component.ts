import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  Injector,
  afterNextRender,
  computed,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { filter, map } from 'rxjs';
import { AuthService } from '../../core/auth.service';
import { SECCIONES } from '../../core/guards';
import { IconoComponent } from '../../shared/icono/icono.component';
import { LogoComponent } from '../../shared/logo/logo.component';

/** Debajo de este ancho la barra lateral es un cajon modal. */
const CONSULTA_CAJON = '(max-width: 1023px)';

@Component({
  selector: 'app-layout-admin',
  imports: [RouterOutlet, RouterLink, RouterLinkActive, IconoComponent, LogoComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './layout.component.html',
  styleUrl: './layout.component.css',
  host: { '(document:keydown.escape)': 'alEscape()' },
})
export class LayoutComponent {
  protected readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly injector = inject(Injector);

  private readonly botonMenu = viewChild.required<ElementRef<HTMLButtonElement>>('botonMenu');
  private readonly botonCerrar = viewChild.required<ElementRef<HTMLButtonElement>>('botonCerrar');

  readonly menuAbierto = signal(false);
  /** Sin matchMedia (pruebas) se asume pantalla chica. */
  readonly esCajon = signal(true);

  readonly secciones = computed(() => {
    this.auth.yo();
    return SECCIONES.filter((s) => this.auth.tiene(s.permiso));
  });

  private readonly url = toSignal(
    this.router.events.pipe(
      filter((e): e is NavigationEnd => e instanceof NavigationEnd),
      map((e) => e.urlAfterRedirects),
    ),
    { initialValue: this.router.url },
  );

  /** Titulo de la barra superior: la seccion activa o el nombre del panel. */
  readonly titulo = computed(() => {
    const ruta = this.url().split(/[?#]/)[0].split('/')[2];
    return SECCIONES.find((s) => s.ruta === ruta)?.etiqueta ?? 'Panel administrativo';
  });

  constructor() {
    if (typeof window !== 'undefined' && typeof window.matchMedia === 'function') {
      const consulta = window.matchMedia(CONSULTA_CAJON);
      this.esCajon.set(consulta.matches);
      const alCambiar = (e: MediaQueryListEvent) => {
        this.esCajon.set(e.matches);
        if (!e.matches) this.menuAbierto.set(false);
      };
      consulta.addEventListener('change', alCambiar);
      inject(DestroyRef).onDestroy(() => consulta.removeEventListener('change', alCambiar));
    }
  }

  alternarMenu(): void {
    if (this.menuAbierto()) {
      this.cerrarMenu();
    } else {
      this.abrirMenu();
    }
  }

  abrirMenu(): void {
    this.menuAbierto.set(true);
    afterNextRender(() => this.botonCerrar().nativeElement.focus(), { injector: this.injector });
  }

  /** Cierra el cajon y devuelve el foco al boton de menu (solo si estaba abierto). */
  cerrarMenu(): void {
    if (!this.menuAbierto()) return;
    this.menuAbierto.set(false);
    // Tras el render: mientras el cajon estaba abierto el boton era inerte.
    afterNextRender(() => this.botonMenu().nativeElement.focus(), { injector: this.injector });
  }

  protected alEscape(): void {
    if (this.menuAbierto()) this.cerrarMenu();
  }

  async salir(): Promise<void> {
    try {
      await this.auth.logout();
    } catch {
      // Aunque falle el cierre en el servidor, se sale de todos modos.
    } finally {
      await this.router.navigate(['/admin/login']);
    }
  }
}
