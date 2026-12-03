/** Ubicación del Auditorio "Moisés" (pin de Google Maps compartido por la organización). */
export const AUDITORIO = { nombre: 'Auditorio Moisés', lat: 25.8202972, lon: -100.2582161 } as const;

/** Ruta para llegar en Google Maps: Google usa la ubicación del usuario como origen (la app no la pide). */
export const URL_COMO_LLEGAR =
  `https://www.google.com/maps/dir/?api=1&destination=${AUDITORIO.lat},${AUDITORIO.lon}&travelmode=driving`;

/** Ficha del lugar en Google Maps. */
export const URL_GOOGLE_MAPS =
  'https://www.google.com/maps/place/Auditorio+%22Mois%C3%A9s%22/@25.8210215,-100.2593319,17z/data=!4m6!3m5!1s0x8662ed2a98070243:0x8b05d9c9e34a164a!8m2!3d25.8202972!4d-100.2582161!16s%2Fg%2F11f04qf81n';

/** Ruta 188 de transporte público en Moovit. */
export const URL_MOOVIT_188 =
  'https://moovitapp.com/index/es-419/transporte_p%C3%BAblico-line-188-Monterrey-3081-2019447-300517496-0';

/** Radio (km) del área que se marca para buscar hospedaje en Airbnb. */
export const RADIO_AIRBNB_KM = 3;

/** Búsqueda de Airbnb limitada al área alrededor del auditorio. */
export function urlAirbnb(radioKm = RADIO_AIRBNB_KM): string {
  const dLat = radioKm / 111.32;
  const dLon = radioKm / (111.32 * Math.cos((AUDITORIO.lat * Math.PI) / 180));
  const p = new URLSearchParams({
    ne_lat: (AUDITORIO.lat + dLat).toFixed(5),
    ne_lng: (AUDITORIO.lon + dLon).toFixed(5),
    sw_lat: (AUDITORIO.lat - dLat).toFixed(5),
    sw_lng: (AUDITORIO.lon - dLon).toFixed(5),
    search_by_map: 'true',
    search_type: 'user_map_move',
    zoom: '14',
  });
  return `https://www.airbnb.mx/s/homes?${p.toString()}`;
}

/** Distancia en línea recta (fórmula de haversine), en kilómetros. */
export function distanciaKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371.0088;
  const rad = Math.PI / 180;
  const dLat = (lat2 - lat1) * rad;
  const dLon = (lon2 - lon1) * rad;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(lat1 * rad) * Math.cos(lat2 * rad) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
}

/** Distancia desde el auditorio. */
export function distanciaAlAuditorio(lat: number, lon: number): number {
  return distanciaKm(AUDITORIO.lat, AUDITORIO.lon, lat, lon);
}

/** "850 m" por debajo de 1 km; "3.2 km" a partir de 1 km. */
export function formatoDistancia(km: number): string {
  if (km < 1) return `${Math.round((km * 1000) / 10) * 10} m`;
  return `${km.toLocaleString('es-MX', { minimumFractionDigits: 1, maximumFractionDigits: 1 })} km`;
}

/* Datos públicos guardados en /datos (OpenStreetMap, ODbL). */
export interface Lugar {
  nombre: string;
  lat: number;
  lon: number;
  distancia_km: number;
}

export interface Hospedaje extends Lugar {
  tipo: 'hotel' | 'motel' | 'casa';
  estrellas?: string;
  sitio?: string;
}

export interface DatosHoteles {
  fuente: string;
  licencia: string;
  consultado: string;
  aeropuerto: Lugar;
  hoteles: Hospedaje[];
}

export interface RutaBus {
  ref: string;
  nombre: string;
}

export interface DatosRutas {
  fuente: string;
  licencia: string;
  consultado: string;
  paradas: Lugar[];
  rutas: RutaBus[];
}

/* Mapas de Google incrustados (sin clave de API; Google los muestra dentro de un iframe). */
const BASE_EMBED = 'https://maps.google.com/maps';
const DESTINO = `${AUDITORIO.lat},${AUDITORIO.lon}`;

/** Identificador del lugar en Google Maps (cid), tomado del enlace compartido (0x8b05d9c9e34a164a). */
export const CID_AUDITORIO = '10017652407280473674';

/** Mapa con la ficha del Auditorio Moisés marcada. */
export function embedUbicacion(zoom = 16): string {
  const p = new URLSearchParams({ cid: CID_AUDITORIO, ll: DESTINO, z: String(zoom), hl: 'es', output: 'embed' });
  return `${BASE_EMBED}?${p.toString()}`;
}

/** Búsqueda de Google Maps (por ejemplo "hoteles") alrededor del auditorio. */
export function embedBusqueda(termino: string, zoom = 13): string {
  const p = new URLSearchParams({ q: termino, ll: DESTINO, z: String(zoom), hl: 'es', output: 'embed' });
  return `${BASE_EMBED}?${p.toString()}`;
}

/** Ruta de Google Maps desde un origen hasta el auditorio; Google muestra distancia y tiempo. */
export function embedRuta(origen: string, modo: 'auto' | 'caminando' = 'auto'): string {
  const p = new URLSearchParams({
    saddr: origen,
    daddr: DESTINO,
    dirflg: modo === 'caminando' ? 'w' : 'd',
    hl: 'es',
    output: 'embed',
  });
  return `${BASE_EMBED}?${p.toString()}`;
}

/** Abrir la misma ruta en Google Maps (pestaña nueva). */
export function urlRuta(origen: string, modo: 'auto' | 'caminando' = 'auto'): string {
  const p = new URLSearchParams({
    api: '1',
    origin: origen,
    destination: DESTINO,
    travelmode: modo === 'caminando' ? 'walking' : 'driving',
  });
  return `https://www.google.com/maps/dir/?${p.toString()}`;
}

/** Ruta en transporte público desde la ubicación del usuario (Google la toma como origen). */
export const URL_TRANSPORTE_PUBLICO =
  `https://www.google.com/maps/dir/?api=1&destination=${DESTINO}&travelmode=transit`;
