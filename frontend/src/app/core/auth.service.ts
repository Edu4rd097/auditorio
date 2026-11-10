import { HttpErrorResponse } from '@angular/common/http';
import { Injectable, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { ApiService } from './api.service';
import { Permiso, Yo } from './modelos';

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly api = inject(ApiService);

  readonly yo = signal<Yo | null>(null);
  private carga: Promise<void> | null = null;

  /** Obtiene la cookie CSRF y la sesion actual. Nunca lanza: sin sesion, yo queda en null. */
  cargar(): Promise<void> {
    this.carga ??= this.cargarSesion();
    return this.carga;
  }

  private async cargarSesion(): Promise<void> {
    try {
      await firstValueFrom(this.api.csrf());
      this.yo.set(await firstValueFrom(this.api.yo()));
    } catch (e) {
      this.yo.set(null);
      // Solo 403 (sin sesion) se memoiza; con otros errores la siguiente llamada reintenta.
      if (!(e instanceof HttpErrorResponse && e.status === 403)) this.carga = null;
    }
  }

  /** Olvida la sesion local (por ejemplo tras un 403): queda memoizado como "sin sesion". */
  reiniciarSesion(): void {
    this.yo.set(null);
    this.carga = Promise.resolve();
  }

  async login(usuario: string, contrasena: string): Promise<Yo> {
    await firstValueFrom(this.api.csrf());
    const yo = await firstValueFrom(this.api.login(usuario, contrasena));
    this.yo.set(yo);
    this.carga = Promise.resolve();
    return yo;
  }

  async logout(): Promise<void> {
    try {
      await firstValueFrom(this.api.logout());
    } finally {
      this.yo.set(null);
      this.carga = Promise.resolve();
    }
  }

  tiene(permiso: Permiso): boolean {
    return this.yo()?.permisos.includes(permiso) ?? false;
  }
}
