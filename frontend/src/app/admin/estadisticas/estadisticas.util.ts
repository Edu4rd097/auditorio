import { Estadisticas } from '../../core/modelos';

export const MEXICO = 'México';

/** Paleta de las gráficas (validada con el método de dataviz: contraste y separación para daltonismo). */
export const COLORES = {
  general: '#6b8e23', // verde oliva de la marca
  especial: '#3d5a99', // azul
  tercero: '#b07a12', // ocre
  libre: '#d9dcd2', // gris neutro: lo que falta
  tinta: '#0a0a14',
  texto: '#5d6157',
  rejilla: '#e3e5de',
} as const;

const numero = new Intl.NumberFormat('es-MX');
export const fmt = (n: number) => numero.format(n);
export const pct = (n: number) => `${numero.format(n)} %`;

export interface Hallazgo {
  titulo: string;
  texto: string;
}

/**
 * Lecturas automáticas de los datos: lo que un analista diría al ver el tablero.
 * Solo se generan cuando hay datos que las respalden.
 */
export function hallazgos(d: Estadisticas): Hallazgo[] {
  const t = d.totales;
  const r: Hallazgo[] = [];
  if (!t.registrados) return r;

  const otros = d.por_pais_tipo.filter((f) => f.nombre !== MEXICO);
  r.push({
    titulo: 'Procedencia',
    texto:
      `${pct(round1((t.de_mexico * 100) / t.registrados))} de los asistentes son de México y ` +
      `${pct(round1((t.de_otros_paises * 100) / t.registrados))} de otros países` +
      (otros.length ? ` (${otros.length} países; el principal es ${otros[0].nombre} con ${fmt(otros[0].total)}).` : '.'),
  });

  const estados = d.por_estado_tipo;
  if (estados.length) {
    const top3 = estados.slice(0, 3);
    const suma = top3.reduce((s, f) => s + f.total, 0);
    r.push({
      titulo: 'Estados',
      texto:
        `${top3.map((f) => f.nombre).join(', ')} concentran ${pct(round1((suma * 100) / Math.max(1, t.de_mexico)))} ` +
        `de los asistentes de México. Hay registros de ${t.estados_distintos} de los 32 estados.`,
    });
  }

  const zonas = d.ocupacion.por_zona;
  const esp = zonas.find((z) => z.zona === 'ESPECIAL');
  const gen = zonas.find((z) => z.zona === 'GENERAL');
  if (esp && gen) {
    r.push({
      titulo: 'Ocupación por zona',
      texto:
        `Zona especial (filas 1 a 3): ${pct(esp.porcentaje)} ocupada, quedan ${fmt(esp.libres)} lugares. ` +
        `Zona general: ${pct(gen.porcentaje)}, quedan ${fmt(gen.libres)}.`,
    });
  }

  const bloques = [...d.ocupacion.por_bloque].sort((a, b) => b.porcentaje - a.porcentaje);
  if (bloques.length > 1) {
    const mas = bloques[0];
    const menos = bloques[bloques.length - 1];
    r.push({
      titulo: 'Bloques',
      texto: `El bloque ${mas.bloque} es el más lleno (${pct(mas.porcentaje)}) y el ${menos.bloque} el que tiene más lugares libres (${fmt(menos.libres)}).`,
    });
  }

  const filasLibres = [...d.ocupacion.por_fila].sort((a, b) => b.libres - a.libres || a.fila - b.fila);
  if (filasLibres.length && filasLibres[0].libres > 0) {
    const f = filasLibres[0];
    r.push({
      titulo: 'Dónde acomodar',
      texto: `La fila ${f.fila} es la que tiene más lugares libres (${fmt(f.libres)} de ${fmt(f.total)}).`,
    });
  }

  const tel = d.calidad_telefonos;
  if (tel.no_coinciden > 0) {
    const revisados = tel.coinciden + tel.no_coinciden;
    r.push({
      titulo: 'Teléfonos',
      texto:
        `${fmt(tel.no_coinciden)} de ${fmt(revisados)} teléfonos (${pct(round1((tel.no_coinciden * 100) / revisados))}) ` +
        `tienen una lada distinta a la del país que declararon. Conviene revisarlos antes de enviar avisos por WhatsApp.`,
    });
  }

  const pico = [...d.tiempo.por_hora].sort((a, b) => b.total - a.total)[0];
  if (pico && pico.total > 0) {
    r.push({
      titulo: 'Hora con más registros',
      texto: `Entre las ${dosDigitos(pico.hora)}:00 y las ${dosDigitos(pico.hora)}:59 se hicieron ${fmt(pico.total)} registros.`,
    });
  }

  const v = d.vehiculos;
  if (v && v.total > 0) {
    r.push({
      titulo: 'Estacionamiento',
      texto:
        `Hay ${fmt(v.total)} vehículos registrados: ${fmt(v.por_cada_100)} por cada 100 asistentes. ` +
        (v.por_marca.length ? `La marca más común es ${v.por_marca[0].nombre} y la antigüedad promedio es de ${fmt(v.antiguedad_promedio)} años.` : ''),
    });
  }
  return r;
}

/** Hay variación en el tiempo solo si los registros caen en más de un día o en al menos 3 horas distintas. */
export function hayTendencia(d: Estadisticas): { dias: boolean; horas: boolean } {
  return {
    dias: d.tiempo.por_dia.length > 1,
    horas: d.tiempo.por_hora.filter((h) => h.total > 0).length >= 3,
  };
}

/** Color del mapa de calor: una sola tonalidad (verde oliva), de claro a oscuro según el % ocupado. */
export function colorCalor(porcentaje: number): { fondo: string; texto: string } {
  const pasos = ['#f2f6e9', '#dbe8c0', '#bdd494', '#9cbc63', '#7ea23c', '#5a7a1d', '#3f5714'];
  const i = Math.min(pasos.length - 1, Math.floor((porcentaje / 100) * pasos.length));
  return { fondo: pasos[i], texto: i >= 5 ? '#ffffff' : COLORES.tinta };
}

function round1(n: number): number {
  return Math.round(n * 10) / 10;
}

function dosDigitos(n: number): string {
  return String(n).padStart(2, '0');
}
