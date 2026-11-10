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

export interface Municipio {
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
  pais: number;
  estado?: number;
  municipio?: number;
}

export interface RegistroEspecialEntrada {
  nombre_completo: string;
  correo: string;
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

export interface RegistroAsiento {
  nombre_completo: string;
  folio: string;
  tipo: TipoAsiento;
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
  folio: string;
  pais: string;
  estado: string | null;
  municipio: string | null;
  creado: string;
}

export interface RegistroEspecialAdmin {
  id: number;
  nombre_completo: string;
  correo: string;
  asiento: string;
  folio: string;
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

export interface Estadisticas {
  totales: {
    registrados: number;
    especiales: number;
    generales: number;
    ocupados: number;
    disponibles: number;
    vehiculos?: number;
  };
  por_pais: FilaEstadistica[];
  por_estado: FilaEstadistica[];
  por_municipio: FilaEstadistica[];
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
