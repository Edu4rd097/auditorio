import { signal } from '@angular/core';
import { FormGroup } from '@angular/forms';
import { Observable } from 'rxjs';
import { RespuestaRegistro } from '../core/modelos';
import { MENSAJE_SIN_CONEXION, traducirError } from './errores-registro';

/** Flujo comun de envio, errores y cierre del modal de los formularios de registro. */
export abstract class RegistroBase<D> {
  abstract readonly form: FormGroup;
  protected abstract readonly camposServidor: string[];
  protected abstract construirDatos(): D;
  protected abstract llamarApi(datos: D): Observable<RespuestaRegistro>;
  protected abstract valoresIniciales(): Record<string, unknown>;

  protected readonly enviando = signal(false);
  protected readonly alerta = signal('');
  protected readonly respuesta = signal<RespuestaRegistro | null>(null);
  protected readonly erroresServidor = signal<Record<string, string>>({});

  protected enviar(): void {
    if (this.enviando() || this.respuesta()) return;
    this.alerta.set('');
    this.erroresServidor.set({});
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      this.alerta.set(MENSAJE_SIN_CONEXION);
      return;
    }
    this.enviando.set(true);
    this.llamarApi(this.construirDatos()).subscribe({
      next: (r) => {
        this.enviando.set(false);
        this.respuesta.set(r);
      },
      error: (err) => {
        this.enviando.set(false);
        const t = traducirError(err, this.camposServidor);
        this.erroresServidor.set(t.campos);
        this.alerta.set(t.alerta);
      },
    });
  }

  protected cerrarModal(): void {
    this.respuesta.set(null);
    this.alerta.set('');
    this.erroresServidor.set({});
    this.form.reset(this.valoresIniciales());
  }
}
