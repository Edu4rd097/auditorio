import { AsientoPlano } from '../../core/modelos';

/** Plano completo de 1125 asientos para pruebas. */
export function planoDePrueba(): AsientoPlano[] {
  const r: AsientoPlano[] = [];
  let n = 0;
  for (let fila = 1; fila <= 25; fila++) {
    for (const bloque of 'ABCDE') {
      for (let posicion = 1; posicion <= 9; posicion++) {
        n++;
        r.push({ numero: n, etiqueta: `P${n}`, fila, bloque, posicion, tipo: fila <= 3 ? 'ESPECIAL' : 'GENERAL' });
      }
    }
  }
  return r;
}
