import {
  AUDITORIO,
  URL_COMO_LLEGAR,
  URL_MOOVIT_188,
  distanciaAlAuditorio,
  distanciaKm,
  formatoDistancia,
  urlAirbnb,
} from './ubicacion.util';

describe('utilidades de ubicacion', () => {
  it('la distancia a si mismo es cero', () => {
    expect(distanciaKm(AUDITORIO.lat, AUDITORIO.lon, AUDITORIO.lat, AUDITORIO.lon)).toBe(0);
  });

  it('un grado de latitud mide unos 111 km', () => {
    expect(distanciaKm(25, -100, 26, -100)).toBeCloseTo(111.2, 0);
  });

  it('el aeropuerto de Monterrey queda a unos 16 km del auditorio', () => {
    expect(distanciaAlAuditorio(25.7785, -100.1069)).toBeGreaterThan(15);
    expect(distanciaAlAuditorio(25.7785, -100.1069)).toBeLessThan(17);
  });

  it('formatea en metros por debajo de 1 km y en km con un decimal desde 1 km', () => {
    expect(formatoDistancia(0.734)).toBe('730 m');
    expect(formatoDistancia(0.05)).toBe('50 m');
    expect(formatoDistancia(3.25)).toBe('3.3 km');
    expect(formatoDistancia(12)).toBe('12.0 km');
  });

  it('Como llegar usa la ruta de Google Maps hacia el pin sin pedir el origen', () => {
    expect(URL_COMO_LLEGAR).toBe('https://www.google.com/maps/dir/?api=1&destination=25.8202972,-100.2582161&travelmode=driving');
    expect(URL_COMO_LLEGAR).not.toContain('origin');
  });

  it('la busqueda de Airbnb cubre un recuadro alrededor del auditorio', () => {
    const url = new URL(urlAirbnb(3));
    expect(url.origin + url.pathname).toBe('https://www.airbnb.mx/s/homes');
    const ne = [Number(url.searchParams.get('ne_lat')), Number(url.searchParams.get('ne_lng'))];
    const sw = [Number(url.searchParams.get('sw_lat')), Number(url.searchParams.get('sw_lng'))];
    expect(ne[0]).toBeGreaterThan(AUDITORIO.lat);
    expect(sw[0]).toBeLessThan(AUDITORIO.lat);
    expect(ne[1]).toBeGreaterThan(AUDITORIO.lon);
    expect(sw[1]).toBeLessThan(AUDITORIO.lon);
    expect(distanciaKm(AUDITORIO.lat, AUDITORIO.lon, ne[0], AUDITORIO.lon)).toBeCloseTo(3, 1);
    expect(url.searchParams.get('search_by_map')).toBe('true');
  });

  it('el enlace de Moovit apunta a la Ruta 188', () => {
    expect(URL_MOOVIT_188).toContain('moovitapp.com');
    expect(URL_MOOVIT_188).toContain('line-188');
  });
});
