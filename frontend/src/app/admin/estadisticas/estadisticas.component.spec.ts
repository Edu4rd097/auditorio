import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { Estadisticas } from '../../core/modelos';
import { EstadisticasComponent } from './estadisticas.component';
import { colorCalor, hallazgos, hayTendencia } from './estadisticas.util';

function datos(extra: Partial<Estadisticas> = {}): Estadisticas {
  const bloques = ['A', 'B'].map((bloque, i) => ({ bloque, ocupados: 8 - i * 4, total: 10, libres: 2 + i * 4, porcentaje: 80 - i * 40 }));
  return {
    totales: {
      registrados: 12, especiales: 2, generales: 10, ocupados: 12, disponibles: 8, capacidad: 20,
      capacidad_general: 16, capacidad_especial: 4, porcentaje_ocupacion: 60, de_mexico: 9,
      de_otros_paises: 3, paises_distintos: 3, estados_distintos: 2,
    },
    por_pais: [],
    por_estado: [],
    por_pais_tipo: [
      { nombre: 'México', general: 8, especial: 1, total: 9, porcentaje: 75, porcentaje_evento: 75, porcentaje_especial: 11.1 },
      { nombre: 'Guatemala', general: 2, especial: 0, total: 2, porcentaje: 16.7, porcentaje_evento: 16.7, porcentaje_especial: 0 },
      { nombre: 'España', general: 0, especial: 1, total: 1, porcentaje: 8.3, porcentaje_evento: 8.3, porcentaje_especial: 100 },
    ],
    por_estado_tipo: [
      { nombre: 'Nuevo León', general: 6, especial: 1, total: 7, porcentaje: 77.8, porcentaje_evento: 58.3, porcentaje_especial: 14.3 },
      { nombre: 'Coahuila', general: 2, especial: 0, total: 2, porcentaje: 22.2, porcentaje_evento: 16.7, porcentaje_especial: 0 },
    ],
    ocupacion: {
      por_bloque: bloques,
      por_fila: [
        { fila: 1, tipo: 'ESPECIAL', ocupados: 2, total: 4, libres: 2, porcentaje: 50 },
        { fila: 2, tipo: 'GENERAL', ocupados: 10, total: 16, libres: 6, porcentaje: 62.5 },
      ],
      por_zona: [
        { zona: 'ESPECIAL', ocupados: 2, total: 4, libres: 2, porcentaje: 50 },
        { zona: 'GENERAL', ocupados: 10, total: 16, libres: 6, porcentaje: 62.5 },
      ],
      mapa_calor: [
        { fila: 1, bloque: 'A', ocupados: 2, total: 2, libres: 0, porcentaje: 100 },
        { fila: 1, bloque: 'B', ocupados: 0, total: 2, libres: 2, porcentaje: 0 },
        { fila: 2, bloque: 'A', ocupados: 6, total: 8, libres: 2, porcentaje: 75 },
        { fila: 2, bloque: 'B', ocupados: 4, total: 8, libres: 4, porcentaje: 50 },
      ],
    },
    tiempo: {
      por_dia: [{ fecha: '2026-11-09', general: 10, especial: 2, total: 12 }],
      por_hora: Array.from({ length: 24 }, (_, hora) => ({ hora, general: hora === 19 ? 10 : 0, especial: hora === 19 ? 2 : 0, total: hora === 19 ? 12 : 0 })),
    },
    calidad_telefonos: {
      coinciden: 10, no_coinciden: 2, sin_referencia: 0, porcentaje_coinciden: 83.3,
      detalle: [
        { pais: 'Guatemala', lada: '+502', total: 2, coinciden: 0, no_coinciden: 2, porcentaje_coinciden: 0 },
        { pais: 'México', lada: '+52', total: 9, coinciden: 9, no_coinciden: 0, porcentaje_coinciden: 100 },
      ],
    },
    ...extra,
  };
}

describe('EstadisticasComponent', () => {
  let http: HttpTestingController;

  function crear(d: Estadisticas) {
    TestBed.configureTestingModule({
      imports: [EstadisticasComponent],
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    http = TestBed.inject(HttpTestingController);
    const fixture = TestBed.createComponent(EstadisticasComponent);
    fixture.detectChanges();
    http.expectOne('/api/admin/estadisticas/').flush(d);
    fixture.detectChanges();
    return fixture.nativeElement as HTMLElement;
  }

  it('la dona compara México con otros países, no "Extranjero"', () => {
    const el = crear(datos());
    expect(el.textContent).toContain('México y otros países');
    expect(el.textContent).not.toContain('Extranjero');
  });

  it('muestra los indicadores clave con ocupación y zonas', () => {
    const el = crear(datos());
    const kpis = el.querySelector('.kpis')!.textContent!;
    expect(kpis).toContain('60 %');
    expect(kpis).toContain('12 de 20 lugares');
    expect(kpis).toContain('de 4 lugares (filas 1 a 3)');
    expect(kpis).toContain('2 países');
    expect(kpis).not.toContain('Vehículos');
  });

  it('la tabla país por tipo incluye todos los países y una fila de totales', () => {
    const el = crear(datos());
    const tabla = el.querySelectorAll('.tabla-tarjeta')[0];
    expect(tabla.querySelectorAll('tbody tr').length).toBe(3);
    const total = tabla.querySelector('tfoot')!.textContent!;
    expect(total).toContain('12');
    expect(total).toContain('16.7 %');
  });

  it('las tablas se apilan en celular: cada celda trae su etiqueta', () => {
    const el = crear(datos());
    const celdas = el.querySelectorAll('.tabla.apilable tbody td');
    expect(celdas.length).toBeGreaterThan(0);
    celdas.forEach((c) => expect(c.getAttribute('data-etiqueta') ?? c.classList.contains('vacio')).toBeTruthy());
  });

  it('mapa de calor: una fila por fila del auditorio y las de zona especial marcadas', () => {
    const el = crear(datos());
    const filas = el.querySelectorAll('table.calor tbody tr');
    expect(filas.length).toBe(2);
    expect(filas[0].classList.contains('fila-especial')).toBe(true);
    expect(filas[1].querySelectorAll('td').length).toBe(2);
  });

  it('con un solo día explica que aún no hay tendencia en lugar de una gráfica vacía', () => {
    const el = crear(datos());
    expect(el.querySelector('.nota-tiempo')!.textContent).toContain('9 de noviembre de 2026');
    expect(el.querySelector('canvas[aria-label="Registros por día"]')).toBeNull();
  });

  it('muestra hallazgos y la sección de vehículos solo si vienen en la respuesta', () => {
    const el = crear(
      datos({
        vehiculos: {
          total: 3, por_cada_100: 25, antiguedad_promedio: 4.5,
          por_marca: [{ nombre: 'Nissan', total: 3, porcentaje: 100 }],
          top_modelos: [{ nombre: 'Nissan Versa', total: 3, porcentaje: 100 }],
          por_anio: [{ anio: 2022, total: 3 }],
        },
      }),
    );
    expect(el.querySelector('.hallazgos')!.textContent).toContain('Estacionamiento');
    expect(el.textContent).toContain('Vehículos por marca');
    expect(el.textContent).toContain('25 por cada 100 asistentes');
  });

  it('si falla la carga muestra el aviso', () => {
    TestBed.configureTestingModule({
      imports: [EstadisticasComponent],
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    http = TestBed.inject(HttpTestingController);
    const fixture = TestBed.createComponent(EstadisticasComponent);
    fixture.detectChanges();
    http.expectOne('/api/admin/estadisticas/').flush('x', { status: 500, statusText: 'Error' });
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('No se pudieron cargar las estadísticas.');
  });
});

describe('utilidades de estadísticas', () => {
  it('hallazgos resumen procedencia, zonas, bloques, teléfonos y hora pico', () => {
    const h = hallazgos(datos());
    const texto = h.map((x) => `${x.titulo}: ${x.texto}`).join('\n');
    expect(texto).toContain('75 % de los asistentes son de México');
    expect(texto).toContain('el principal es Guatemala');
    expect(texto).toContain('El bloque A es el más lleno');
    expect(texto).toContain('2 de 12 teléfonos');
    expect(texto).toContain('19:00');
    expect(h.find((x) => x.titulo === 'Estacionamiento')).toBeUndefined();
  });

  it('sin registros no inventa hallazgos', () => {
    const d = datos();
    d.totales.registrados = 0;
    expect(hallazgos(d)).toEqual([]);
  });

  it('hayTendencia distingue un solo día de varios días', () => {
    expect(hayTendencia(datos())).toEqual({ dias: false, horas: false });
    const d = datos();
    d.tiempo.por_dia.push({ fecha: '2026-11-10', general: 1, especial: 0, total: 1 });
    expect(hayTendencia(d).dias).toBe(true);
  });

  it('el mapa de calor va de claro a oscuro y usa texto blanco solo en tonos oscuros', () => {
    expect(colorCalor(0).fondo).toBe('#f2f6e9');
    expect(colorCalor(100).fondo).toBe('#3f5714');
    expect(colorCalor(0).texto).not.toBe('#ffffff');
    expect(colorCalor(100).texto).toBe('#ffffff');
  });
});
