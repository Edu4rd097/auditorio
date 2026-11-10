import { HttpErrorResponse } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { AuthService } from '../../core/auth.service';
import { IconoComponent } from '../../shared/icono/icono.component';
import { LogoComponent } from '../../shared/logo/logo.component';

@Component({
  selector: 'app-login-admin',
  imports: [ReactiveFormsModule, IconoComponent, LogoComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <main class="pantalla">
      <form class="tarjeta acceso" [formGroup]="form" (ngSubmit)="enviar()">
        <app-logo variante="completo" />
        <div class="encabezado-pagina">
          <h1>Panel administrativo</h1>
          <p>Inicia sesión para continuar.</p>
        </div>
        <div class="campo">
          <label for="usuario">Usuario</label>
          <input id="usuario" formControlName="usuario" autocomplete="username" />
        </div>
        <div class="campo">
          <label for="contrasena">Contraseña</label>
          <input id="contrasena" type="password" formControlName="contrasena" autocomplete="current-password" />
        </div>
        @if (error()) {
          <p class="alerta" role="alert"><app-icono nombre="circle-alert" />{{ error() }}</p>
        }
        <button type="submit" [disabled]="enviando() || form.invalid">
          <app-icono nombre="log-in" [tamano]="18" />
          {{ enviando() ? 'Entrando...' : 'Entrar' }}
        </button>
      </form>
    </main>
  `,
  styles: `
    :host { display: block; }
    .pantalla { display: flex; align-items: center; justify-content: center; min-height: 100vh; padding: var(--e-3); background: var(--gris-suave); }
    .acceso { width: 100%; max-width: 400px; padding: var(--e-5) var(--e-4); }
    .encabezado-pagina { margin: var(--e-4) 0 var(--e-3); }
    .encabezado-pagina h1 { font-size: 1.35rem; }
    button[type='submit'] { width: 100%; padding: 12px 18px; margin-top: var(--e-2); }
  `,
})
export class LoginComponent {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);

  readonly enviando = signal(false);
  readonly error = signal('');
  readonly form = inject(FormBuilder).nonNullable.group({
    usuario: ['', Validators.required],
    contrasena: ['', Validators.required],
  });

  async enviar(): Promise<void> {
    if (this.form.invalid || this.enviando()) return;
    this.enviando.set(true);
    this.error.set('');
    const { usuario, contrasena } = this.form.getRawValue();
    try {
      await this.auth.login(usuario, contrasena);
      await this.router.navigate(['/admin']);
    } catch (e) {
      this.error.set(this.mensaje(e));
    } finally {
      this.enviando.set(false);
    }
  }

  private mensaje(e: unknown): string {
    if (e instanceof HttpErrorResponse) {
      if (e.status === 429) return 'Demasiados intentos. Espera un minuto.';
      if (e.status === 400 && typeof e.error?.detalle === 'string') return e.error.detalle;
    }
    return 'No se pudo iniciar sesión. Inténtalo de nuevo.';
  }
}
