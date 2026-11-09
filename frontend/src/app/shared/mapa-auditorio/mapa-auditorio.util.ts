import { AsientoPlano } from '../../core/modelos';

export interface BloqueFila<T extends AsientoPlano = AsientoPlano> {
  bloque: string;
  asientos: T[];
}

export interface FilaAuditorio<T extends AsientoPlano = AsientoPlano> {
  fila: number;
  bloques: BloqueFila<T>[];
}

/** Agrupa el plano por fila y bloque; cada bloque queda ordenado por posicion. */
export function agruparPorFila<T extends AsientoPlano>(plano: readonly T[]): FilaAuditorio<T>[] {
  const porFila = new Map<number, Map<string, T[]>>();
  for (const a of plano) {
    let bloques = porFila.get(a.fila);
    if (!bloques) {
      bloques = new Map();
      porFila.set(a.fila, bloques);
    }
    const lista = bloques.get(a.bloque);
    if (lista) lista.push(a);
    else bloques.set(a.bloque, [a]);
  }
  return [...porFila.keys()]
    .sort((x, y) => x - y)
    .map((fila) => ({
      fila,
      bloques: [...porFila.get(fila)!.entries()]
        .sort(([x], [y]) => x.localeCompare(y))
        .map(([bloque, asientos]) => ({
          bloque,
          asientos: asientos.sort((x, y) => x.posicion - y.posicion),
        })),
    }));
}
