import { agruparPorFila } from './mapa-auditorio.util';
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
