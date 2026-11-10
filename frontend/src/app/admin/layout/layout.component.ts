import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { AuthService } from '../../core/auth.service';
import { SECCIONES } from '../../core/guards';

@Component({
  selector: 'app-layout-admin',
  imports: [RouterOutlet, RouterLink, RouterLinkActive],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './layout.component.html',
  styleUrl: './layout.component.css',
})
export class LayoutComponent {
  protected readonly auth = inject(AuthService);
  private readonly router = inject(Router);

  readonly menuAbierto = signal(false);
  readonly secciones = computed(() => {
    this.auth.yo();
    return SECCIONES.filter((s) => this.auth.tiene(s.permiso));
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
