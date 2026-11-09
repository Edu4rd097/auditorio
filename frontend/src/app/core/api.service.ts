import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import {
  AsientoAdmin,
  EntradaAuditoria,
  EnlaceReemitido,
  Estadisticas,
  Estado,
  MiAsiento,
  Municipio,
  Pagina,
  PaginaVehiculos,
  Pais,
  PlanoAuditorio,
  RegistroEspecialAdmin,
  RegistroEspecialEntrada,
  RegistroGeneralAdmin,
  RegistroGeneralEntrada,
  RespuestaRegistro,
  VehiculoCreado,
  VehiculoEntrada,
  Yo,
} from './modelos';

const BASE = '/api';

export interface ParamsPulseras {
  tipo?: 'general' | 'especial' | 'todos';
  folios?: string[];
}

function paramsLista(q?: string, pagina?: number, nombrePagina = 'pagina'): HttpParams {
  let p = new HttpParams();
  if (q) p = p.set('q', q);
  if (pagina) p = p.set(nombrePagina, pagina);
  return p;
}

@Injectable({ providedIn: 'root' })
export class ApiService {
  private readonly http = inject(HttpClient);

  // Publico
  paises(): Observable<Pais[]> {
    return this.http.get<Pais[]>(`${BASE}/catalogos/paises/`);
  }

  estados(): Observable<Estado[]> {
    return this.http.get<Estado[]>(`${BASE}/catalogos/estados/`);
  }

  municipios(estadoId: number): Observable<Municipio[]> {
    return this.http.get<Municipio[]>(`${BASE}/catalogos/estados/${estadoId}/municipios/`);
  }

  plano(): Observable<PlanoAuditorio> {
    return this.http.get<PlanoAuditorio>(`${BASE}/auditorio/plano/`);
  }

  registrarGeneral(datos: RegistroGeneralEntrada): Observable<RespuestaRegistro> {
    return this.http.post<RespuestaRegistro>(`${BASE}/registros/general/`, datos);
  }

  registrarEspecial(datos: RegistroEspecialEntrada): Observable<RespuestaRegistro> {
    return this.http.post<RespuestaRegistro>(`${BASE}/registros/especial/`, datos);
  }

  miAsiento(token: string): Observable<MiAsiento> {
    return this.http.get<MiAsiento>(`${BASE}/mi-asiento/${encodeURIComponent(token)}/`);
  }

  comprobanteUrl(token: string): string {
    return `${BASE}/mi-asiento/${encodeURIComponent(token)}/comprobante.pdf`;
  }

  registrarVehiculo(datos: VehiculoEntrada): Observable<VehiculoCreado> {
    const f = new FormData();
    f.append('propietario', datos.propietario);
    f.append('marca', datos.marca);
    f.append('modelo', datos.modelo);
    f.append('anio', String(datos.anio));
    f.append('placas', datos.placas);
    f.append('telefono', datos.telefono);
    f.append('foto', datos.foto);
    return this.http.post<VehiculoCreado>(`${BASE}/vehiculos/`, f);
  }

  // Autenticacion
  csrf(): Observable<unknown> {
    return this.http.get(`${BASE}/auth/csrf/`);
  }

  login(usuario: string, contrasena: string): Observable<Yo> {
    return this.http.post<Yo>(`${BASE}/auth/login/`, { usuario, contrasena });
  }

  logout(): Observable<void> {
    return this.http.post<void>(`${BASE}/auth/logout/`, {});
  }

  yo(): Observable<Yo> {
    return this.http.get<Yo>(`${BASE}/auth/yo/`);
  }

  // Administracion
  adminAsientos(): Observable<AsientoAdmin[]> {
    return this.http.get<AsientoAdmin[]>(`${BASE}/admin/asientos/`);
  }

  adminGenerales(q?: string, pagina?: number): Observable<Pagina<RegistroGeneralAdmin>> {
    return this.http.get<Pagina<RegistroGeneralAdmin>>(`${BASE}/admin/registros/generales/`, {
      params: paramsLista(q, pagina),
    });
  }

  adminEspeciales(q?: string, pagina?: number): Observable<Pagina<RegistroEspecialAdmin>> {
    return this.http.get<Pagina<RegistroEspecialAdmin>>(`${BASE}/admin/registros/especiales/`, {
      params: paramsLista(q, pagina),
    });
  }

  reemitirEnlace(tipo: 'general' | 'especial', id: number): Observable<EnlaceReemitido> {
    return this.http.post<EnlaceReemitido>(
      `${BASE}/admin/registros/${tipo}/${id}/reemitir-enlace/`,
      {},
    );
  }

  adminVehiculos(q?: string, pagina?: number): Observable<PaginaVehiculos> {
    return this.http.get<PaginaVehiculos>(`${BASE}/admin/vehiculos/`, {
      params: paramsLista(q, pagina),
    });
  }

  adminEstadisticas(): Observable<Estadisticas> {
    return this.http.get<Estadisticas>(`${BASE}/admin/estadisticas/`);
  }

  pulserasUrl(params: ParamsPulseras = {}): string {
    const q = new URLSearchParams();
    q.set('tipo', params.tipo ?? 'todos');
    if (params.folios?.length) q.set('folios', params.folios.join(','));
    return `${BASE}/admin/pulseras.pdf?${q.toString()}`;
  }

  pulserasPdf(params: ParamsPulseras = {}): Observable<Blob> {
    return this.http.get(this.pulserasUrl(params), { responseType: 'blob' });
  }

  adminAuditoria(pagina?: number): Observable<Pagina<EntradaAuditoria>> {
    return this.http.get<Pagina<EntradaAuditoria>>(`${BASE}/admin/auditoria/`, {
      params: paramsLista(undefined, pagina, 'page'),
    });
  }
}
