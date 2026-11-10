import { HttpErrorResponse } from '@angular/common/http';
import { AbstractControl, ValidationErrors, ValidatorFn, Validators } from '@angular/forms';

export const MENSAJE_SIN_CONEXION = 'Sin conexión. Tu registro no se guardó.';

export const MENSAJE_REVISAR = 'Revisa los datos e intenta de nuevo.';

export interface ErrorTraducido {
  /** Mensajes por campo (primer mensaje de cada uno). */
  campos: Record<string, string>;
  /** Aviso general para mostrar arriba del formulario. */
  alerta: string;
}

/** Valida que el texto, ya sin espacios en los extremos, no este vacio y no pase de `max`. */
export function textoRequerido(max: number): ValidatorFn {
  return (c: AbstractControl): ValidationErrors | null => {
    const v = String(c.value ?? '').trim();
    if (!v) return { required: true };
    return v.length > max ? { maxlength: true } : null;
  };
}

/** Correo: se valida sin espacios en los extremos. */
export function correoValido(max: number): ValidatorFn {
  return (c: AbstractControl): ValidationErrors | null => {
    const v = String(c.value ?? '').trim();
    if (!v) return { required: true };
    if (v.length > max) return { maxlength: true };
    return Validators.email({ value: v } as AbstractControl);
  };
}

export const MENSAJE_TELEFONO = 'Escribe un teléfono válido (10 dígitos o formato internacional con +).';

/** Teléfono: se quitan espacios, guiones, puntos y paréntesis; es válido con + y 8 a 15 dígitos, 10 dígitos, o 52 más 10 dígitos (igual que el servidor). */
export function telefonoValido(): ValidatorFn {
  return (c: AbstractControl): ValidationErrors | null => {
    const v = String(c.value ?? '').trim();
    if (!v) return { required: true };
    const limpio = v.replace(/[\s\-.()]/g, '');
    const t = /^\+\d{8,15}$/.test(limpio) || /^\d{10}$/.test(limpio) || /^52\d{10}$/.test(limpio);
    return t ? null : { telefono: true };
  };
}

export function traducirError(err: unknown, camposConocidos: string[]): ErrorTraducido {
  const campos: Record<string, string> = {};
  if (!(err instanceof HttpErrorResponse)) {
    return { campos, alerta: 'Ocurrió un error inesperado. Intenta de nuevo.' };
  }
  if (err.status === 0 || (typeof navigator !== 'undefined' && navigator.onLine === false)) {
    return { campos, alerta: MENSAJE_SIN_CONEXION };
  }
  const cuerpo = err.error as Record<string, unknown> | null;
  if (err.status === 400 && cuerpo && typeof cuerpo === 'object') {
    const otros: string[] = [];
    for (const [clave, valor] of Object.entries(cuerpo)) {
      const mensaje = Array.isArray(valor) ? String(valor[0] ?? '') : String(valor ?? '');
      if (!mensaje) continue;
      if (camposConocidos.includes(clave)) campos[clave] = mensaje;
      else otros.push(mensaje);
    }
    const alerta = otros.join(' ') || (Object.keys(campos).length ? '' : MENSAJE_REVISAR);
    return { campos, alerta };
  }
  if (err.status === 400) return { campos, alerta: MENSAJE_REVISAR };
  if ((err.status === 409 || err.status === 503) && cuerpo && typeof cuerpo['detalle'] === 'string') {
    return { campos, alerta: cuerpo['detalle'] };
  }
  return { campos, alerta: 'No se pudo completar el registro. Intenta de nuevo.' };
}
