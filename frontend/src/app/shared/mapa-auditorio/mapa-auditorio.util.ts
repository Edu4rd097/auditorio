import { AsientoPlano } from '../../core/modelos';

export interface BloqueFila<T extends AsientoPlano = AsientoPlano> {
  bloque: string;
  asientos: T[];
}

export interface FilaAuditorio<T extends AsientoPlano = AsientoPlano> {
  fila: number;
  bloques: BloqueFila<T>[];
}

/* Medidas del mapa en px (deben coincidir con mapa-auditorio.component.css). */
export const ANCHO_ASIENTO = 34;
export const SEPARACION_ASIENTO = 4;
export const ANCHO_PASILLO = 34;
export const ASIENTOS_POR_BLOQUE = 9;
export const ANCHO_BLOQUE = ASIENTOS_POR_BLOQUE * ANCHO_ASIENTO + (ASIENTOS_POR_BLOQUE - 1) * SEPARACION_ASIENTO;
export const ANCHO_ETIQUETA_FILA = 64;
export const ALTO_FILA = 40;
/** Radio del arco de la primera fila; cada fila siguiente se aleja un poco más del escenario. */
export const RADIO_INICIAL = 2300;

export interface Arco {
  /** Desplazamiento vertical en px (el centro de la fila queda más lejos del escenario). */
  dy: number;
  /** Giro en grados para que el asiento mire hacia el escenario. */
  giro: number;
}

export interface CurvaMapa {
  asientos: Map<number, Arco>;
  /** Por fila: arco de la etiqueta izquierda y derecha. */
  etiquetas: Map<number, { izquierda: Arco; derecha: Arco }>;
  /** Arco para la cabecera de cada bloque (según la primera fila). */
  cabeceras: Map<string, Arco>;
  /** Espacio extra que ocupa la curva por debajo de la última fila. */
  caidaMaxima: number;
}

function arco(x: number, radio: number, caidaBorde: number): Arco {
  const r = Math.max(radio, Math.abs(x) + 1);
  const caida = r - Math.sqrt(r * r - x * x);
  const giro = -(Math.asin(x / r) * 180) / Math.PI;
  return { dy: Math.round((caidaBorde - caida) * 10) / 10, giro: Math.round(giro * 10) / 10 };
}

/**
 * Calcula, para cada asiento, cuánto bajarlo y girarlo para que la fila forme un arco
 * alrededor del escenario. Solo cambia la presentación: el orden, los números y las filas no cambian.
 */
export function calcularCurva<T extends AsientoPlano>(filas: readonly FilaAuditorio<T>[]): CurvaMapa {
  const asientos = new Map<number, Arco>();
  const etiquetas = new Map<number, { izquierda: Arco; derecha: Arco }>();
  const cabeceras = new Map<string, Arco>();
  let caidaMaxima = 0;
  filas.forEach((f, indice) => {
    const anchos = f.bloques.map((b) => b.asientos.length * ANCHO_ASIENTO + Math.max(0, b.asientos.length - 1) * SEPARACION_ASIENTO);
    const total = anchos.reduce((s, a) => s + a, 0) + ANCHO_PASILLO * Math.max(0, f.bloques.length - 1);
    const radio = RADIO_INICIAL + indice * ALTO_FILA;
    const borde = total / 2 + ANCHO_ETIQUETA_FILA / 2;
    const caidaBorde = radio - Math.sqrt(radio * radio - borde * borde);
    caidaMaxima = Math.max(caidaMaxima, caidaBorde);
    let x = -total / 2;
    f.bloques.forEach((b, i) => {
      if (i > 0) x += ANCHO_PASILLO;
      if (indice === 0) cabeceras.set(b.bloque, arco(x + anchos[i] / 2, radio, caidaBorde));
      b.asientos.forEach((a, j) => {
        asientos.set(a.numero, arco(x + ANCHO_ASIENTO / 2, radio, caidaBorde));
        x += ANCHO_ASIENTO + (j < b.asientos.length - 1 ? SEPARACION_ASIENTO : 0);
      });
    });
    etiquetas.set(f.fila, { izquierda: arco(-borde, radio, caidaBorde), derecha: arco(borde, radio, caidaBorde) });
  });
  return { asientos, etiquetas, cabeceras, caidaMaxima: Math.ceil(caidaMaxima) };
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
