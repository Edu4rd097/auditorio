import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { filter, map } from 'rxjs';
import { AuthService } from '../../core/auth.service';
import { SECCIONES } from '../../core/guards';
import { IconoComponent } from '../../shared/icono/icono.component';
import { LogoComponent } from '../../shared/logo/logo.component';

@Component({
  selector: 'app-layout-admin',
  imports: [RouterOutlet, RouterLink, RouterLinkActive, IconoComponent, LogoComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './layout.component.html',
  styleUrl: './layout.component.css',
  host: { '(document:keydown.escape)': 'cerrarMenu()' },
})
export class LayoutComponent {
  protected readonly auth = inject(AuthService);
  private readonly router = inject(Router);

  readonly menuAbierto = signal(false);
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

  alternarMenu(): void {
    this.menuAbierto.update((v) => !v);
  }

  cerrarMenu(): void {
    this.menuAbierto.set(false);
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
