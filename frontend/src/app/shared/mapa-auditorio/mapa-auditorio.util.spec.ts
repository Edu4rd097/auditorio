import { agruparPorFila, calcularCurva } from './mapa-auditorio.util';
import { planoDePrueba } from './mapa-auditorio.testing';

describe('agruparPorFila', () => {
  it('da 25 filas x 5 bloques x 9 sillas', () => {
    const filas = agruparPorFila(planoDePrueba());
    expect(filas.length).toBe(25);
    expect(filas.map((f) => f.fila)).toEqual(Array.from({ length: 25 }, (_, i) => i + 1));
    for (const f of filas) {
      expect(f.bloques.map((b) => b.bloque)).toEqual(['A', 'B', 'C', 'D', 'E']);
      for (const b of f.bloques) expect(b.asientos.length).toBe(9);
    }
  });

  it('ordena por posicion aunque el plano llegue desordenado', () => {
    const filas = agruparPorFila(planoDePrueba().reverse());
    expect(filas[0].fila).toBe(1);
    expect(filas[0].bloques[0].asientos.map((a) => a.posicion)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9]);
    expect(filas[24].bloques[4].asientos[8].etiqueta).toBe('P1125');
  });
});

describe('calcularCurva', () => {
  const plano = [1, 2].flatMap((fila) =>
    ['A', 'B'].flatMap((bloque) =>
      [1, 2, 3].map((posicion) => ({
        numero: (fila - 1) * 6 + (bloque === 'A' ? 0 : 3) + posicion,
        etiqueta: 'P',
        fila,
        bloque,
        posicion,
        tipo: 'GENERAL' as const,
      })),
    ),
  );
  const curva = calcularCurva(agruparPorFila(plano));

  it('da un arco a cada asiento: el centro baja mas que los extremos y los lados giran hacia el escenario', () => {
    expect(curva.asientos.size).toBe(12);
    const izquierda = curva.asientos.get(1)!;
    const centro = curva.asientos.get(3)!;
    const derecha = curva.asientos.get(6)!;
    expect(centro.dy).toBeGreaterThan(izquierda.dy);
    expect(izquierda.dy).toBeCloseTo(derecha.dy, 5);
    expect(izquierda.giro).toBeGreaterThan(0);
    expect(derecha.giro).toBeLessThan(0);
    expect(curva.caidaMaxima).toBeGreaterThanOrEqual(centro.dy);
  });

  it('las etiquetas de fila y las cabeceras de bloque tambien siguen el arco', () => {
    expect(curva.etiquetas.get(1)!.izquierda.dy).toBeCloseTo(0, 5);
    expect(curva.cabeceras.size).toBe(2);
  });
});
