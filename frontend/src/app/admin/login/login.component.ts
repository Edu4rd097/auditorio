import { HttpErrorResponse } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { AuthService } from '../../core/auth.service';

@Component({
  selector: 'app-login-admin',
  imports: [ReactiveFormsModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <form class="tarjeta formulario" [formGroup]="form" (ngSubmit)="enviar()">
      <h1>Panel administrativo</h1>
      <div class="campo">
        <label for="usuario">Usuario</label>
        <input id="usuario" formControlName="usuario" autocomplete="username" />
      </div>
      <div class="campo">
        <label for="contrasena">Contraseña</label>
        <input id="contrasena" type="password" formControlName="contrasena" autocomplete="current-password" />
      </div>
      @if (error()) {
        <p class="alerta" role="alert">{{ error() }}</p>
      }
      <button type="submit" [disabled]="enviando() || form.invalid">
        {{ enviando() ? 'Entrando...' : 'Entrar' }}
      </button>
    </form>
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
