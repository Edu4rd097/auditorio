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

export const MENSAJE_TELEFONO =
  'Escribe un teléfono válido: 10 dígitos si es de México, o con la lada de tu país (+ o 00), hasta 15 dígitos.';
export const AYUDA_TELEFONO = 'Si no es de México, inclúyele la lada de tu país, por ejemplo +1 555 123 4567.';
/** Largo máximo del campo: 15 dígitos (norma E.164) más espacios, guiones o paréntesis. */
export const MAX_TELEFONO = 25;

/**
 * Teléfono (misma regla que el servidor, norma internacional E.164):
 * se quitan espacios, guiones, puntos, diagonales y paréntesis; con + o 00 al inicio lleva la lada del país;
 * 10 dígitos sin lada es de México; de 11 a 15 dígitos sin + se entiende que ya incluye la lada.
 * En total, de 7 a 15 dígitos y la lada no empieza con 0.
 */
export function telefonoValido(): ValidatorFn {
  return (c: AbstractControl): ValidationErrors | null => {
    const v = String(c.value ?? '').trim();
    if (!v) return { required: true };
    const limpio = v.replace(/[\s\-.()/]/g, '');
    let digitos = '';
    if (limpio.startsWith('+')) digitos = limpio.slice(1);
    else if (limpio.startsWith('00')) digitos = limpio.slice(2);
    else if (limpio.length === 10) digitos = '52' + limpio;
    else if (limpio.length > 10) digitos = limpio;
    return /^[1-9][0-9]{6,14}$/.test(digitos) ? null : { telefono: true };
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
