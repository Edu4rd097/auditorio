export type TipoAsiento = 'GENERAL' | 'ESPECIAL';

export interface Pais {
  id: number;
  nombre: string;
  iso2: string;
}

export interface Estado {
  id: number;
  nombre: string;
}

export interface AsientoPlano {
  numero: number;
  etiqueta: string;
  fila: number;
  bloque: string;
  posicion: number;
  tipo: TipoAsiento;
}

export interface PlanoAuditorio {
  bloques: string[];
  filas: number;
  sillas_por_bloque: number;
  asientos: AsientoPlano[];
}

export interface AsientoDatos {
  etiqueta: string;
  numero: number;
  fila: number;
  bloque: string;
  posicion: number;
}

export interface RegistroGeneralEntrada {
  nombres: string;
  apellido_paterno: string;
  apellido_materno: string;
  telefono: string;
  pais: number;
  estado?: number;
}

export interface RegistroEspecialEntrada {
  nombres: string;
  apellido_paterno: string;
  apellido_materno: string;
  correo: string;
  telefono: string;
  pais: number;
  estado?: number;
}

export interface RespuestaRegistro {
  folio: string;
  nombre_completo: string;
  tipo: TipoAsiento;
  asiento: AsientoDatos;
  token: string;
  url_privada: string;
}

export interface MiAsiento {
  folio: string;
  nombre_completo: string;
  tipo: TipoAsiento;
  asiento: AsientoDatos;
}

/** Vehículo relacionado con un asistente por su teléfono. */
export interface VehiculoRelacionado {
  id: number;
  placas: string;
  marca: string;
  modelo: string;
  anio: number;
}

/** Asistente relacionado con un vehículo por su teléfono. */
export interface AsistenteRelacionado {
  nombre_completo: string;
  folio: string;
  tipo: TipoAsiento;
  asiento: string;
  asiento_numero: number;
}

export interface RegistroAsiento {
  nombre_completo: string;
  folio: string;
  tipo: TipoAsiento;
  telefono: string;
  /** null si el rol no puede ver vehículos. */
  vehiculos?: VehiculoRelacionado[] | null;
}

export interface AsientoAdmin extends AsientoPlano {
  ocupado: boolean;
  registro: RegistroAsiento | null;
}

export interface Pagina<T> {
  count: number;
  next: string | null;
  previous: string | null;
  results: T[];
}

export interface RegistroGeneralAdmin {
  id: number;
  nombre_completo: string;
  asiento: string;
  asiento_numero?: number;
  vehiculos?: VehiculoRelacionado[] | null;
  folio: string;
  telefono: string;
  pais: string;
  estado: string | null;
  creado: string;
}

export interface RegistroEspecialAdmin {
  id: number;
  nombre_completo: string;
  correo: string;
  asiento: string;
  asiento_numero?: number;
  vehiculos?: VehiculoRelacionado[] | null;
  folio: string;
  telefono: string;
  pais: string;
  estado: string | null;
  creado: string;
}

export interface EnlaceReemitido {
  token: string;
  url_privada: string;
}

export interface VehiculoEntrada {
  propietario: string;
  marca: string;
  modelo: string;
  anio: number;
  placas: string;
  telefono: string;
  foto: File;
}

export interface VehiculoCreado {
  placas: string;
  propietario: string;
}

export interface Vehiculo {
  id: number;
  propietario: string;
  marca: string;
  modelo: string;
  anio: number;
  placas: string;
  telefono: string;
  whatsapp: string;
  llamada: string;
  foto_url: string;
  creado: string;
  /** null si el rol no puede ver asistentes. */
  asistentes?: AsistenteRelacionado[] | null;
}

export interface PaginaVehiculos {
  count: number;
  next: string | null;
  previous: string | null;
  resultados: Vehiculo[];
}

export interface FilaEstadistica {
  nombre: string;
  total: number;
  porcentaje: number;
}

/** Fila de una tabla cruzada (pais o estado) por tipo de registro. */
export interface FilaCruzada {
  nombre: string;
  general: number;
  especial: number;
  total: number;
  /** % dentro del grupo (todos los paises, o todos los registros de Mexico con estado). */
  porcentaje: number;
  /** % sobre el total de registrados del evento. */
  porcentaje_evento: number;
  /** % de especiales dentro de la fila. */
  porcentaje_especial: number;
}

export interface FilaOcupacion {
  ocupados: number;
  total: number;
  libres: number;
  porcentaje: number;
}

export interface Ocupacion {
  por_bloque: (FilaOcupacion & { bloque: string })[];
  por_fila: (FilaOcupacion & { fila: number; tipo: TipoAsiento })[];
  por_zona: (FilaOcupacion & { zona: TipoAsiento })[];
  mapa_calor: (FilaOcupacion & { fila: number; bloque: string })[];
}

export interface RegistrosEnElTiempo {
  por_dia: { fecha: string; general: number; especial: number; total: number }[];
  por_hora: { hora: number; general: number; especial: number; total: number }[];
}

export interface CalidadTelefonos {
  coinciden: number;
  no_coinciden: number;
  sin_referencia: number;
  porcentaje_coinciden: number;
  detalle: {
    pais: string;
    lada: string | null;
    total: number;
    coinciden: number | null;
    no_coinciden: number | null;
    porcentaje_coinciden: number | null;
  }[];
}

export interface EstadisticasVehiculos {
  total: number;
  por_cada_100: number;
  antiguedad_promedio: number;
  por_marca: FilaEstadistica[];
  top_modelos: FilaEstadistica[];
  por_anio: { anio: number; total: number }[];
}

export interface Estadisticas {
  totales: {
    registrados: number;
    especiales: number;
    generales: number;
    ocupados: number;
    disponibles: number;
    capacidad: number;
    capacidad_general: number;
    capacidad_especial: number;
    porcentaje_ocupacion: number;
    de_mexico: number;
    de_otros_paises: number;
    paises_distintos: number;
    estados_distintos: number;
    vehiculos?: number;
  };
  por_pais: FilaEstadistica[];
  por_estado: FilaEstadistica[];
  por_pais_tipo: FilaCruzada[];
  por_estado_tipo: FilaCruzada[];
  ocupacion: Ocupacion;
  tiempo: RegistrosEnElTiempo;
  calidad_telefonos: CalidadTelefonos;
  vehiculos?: EstadisticasVehiculos;
}

export interface EntradaAuditoria {
  id: number;
  usuario: string | null;
  accion: string;
  objeto: string;
  ip: string | null;
  detalle: Record<string, unknown> | null;
  fecha: string;
}

export type Permiso =
  | 'ver_asientos'
  | 'ver_asistentes'
  | 'gestionar_asistentes'
  | 'ver_vehiculos'
  | 'ver_estadisticas'
  | 'generar_pulseras'
  | 'ver_auditoria';

export interface Yo {
  usuario: string;
  rol: string;
  permisos: Permiso[];
}

export interface ErrorNegocio {
  codigo: 'duplicado' | 'cupo_lleno' | 'reintentar';
  detalle: string;
}
