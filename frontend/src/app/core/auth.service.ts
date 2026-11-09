import { Injectable, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { ApiService } from './api.service';
import { Yo } from './modelos';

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
    } catch {
      this.yo.set(null);
    }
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
    }
  }

  tiene(permiso: string): boolean {
    return this.yo()?.permisos.includes(permiso) ?? false;
  }
}
