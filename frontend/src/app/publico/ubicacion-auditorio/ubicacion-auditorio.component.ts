import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { DomSanitizer, SafeResourceUrl } from '@angular/platform-browser';
import { IconoComponent } from '../../shared/icono/icono.component';
import {
  DatosHoteles,
  DatosRutas,
  RADIO_AIRBNB_KM,
  URL_COMO_LLEGAR,
  URL_GOOGLE_MAPS,
  URL_MOOVIT_188,
  URL_TRANSPORTE_PUBLICO,
  embedBusqueda,
  embedRuta,
  embedUbicacion,
  formatoDistancia,
  urlAirbnb,
  urlRuta,
} from './ubicacion.util';

export type Vista = 'ubicacion' | 'hoteles' | 'airbnb' | 'rutas';

/** Lugar que se puede elegir para ver su ruta hasta el auditorio. */
export interface Opcion {
  id: string;
  nombre: string;
  detalle: string;
  /** Texto o coordenadas que Google Maps usa como origen de la ruta. */
  origen: string;
  modo: 'auto' | 'caminando';
}

@Component({
  selector: 'app-ubicacion-auditorio',
  imports: [IconoComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="ubicacion" aria-labelledby="ubicacion-titulo">
      <div class="cabecera">
        <div>
          <h2 id="ubicacion-titulo"><app-icono nombre="map-pin" [tamano]="18" /> ¿Cómo llegar al Auditorio Moisés?</h2>
          <p class="intro">Te esperamos con gusto. Planea tu llegada con calma.</p>
        </div>
        <div class="acciones">
          <a class="boton" [href]="urlComoLlegar" target="_blank" rel="noopener">
            <app-icono nombre="navigation" [tamano]="18" /> Cómo llegar
          </a>
          <a class="boton secundario" [href]="urlGoogleMaps" target="_blank" rel="noopener" aria-label="Abrir el auditorio en Google Maps">
            <app-icono nombre="external-link" [tamano]="16" /> Google Maps
          </a>
        </div>
      </div>

      <div class="vistas" role="tablist" aria-label="Qué ver en el mapa">
        @for (v of vistas; track v.id) {
          <button type="button" role="tab" class="vista" [class.activa]="vista() === v.id" [attr.aria-selected]="vista() === v.id" (click)="cambiarVista(v.id)">
            <app-icono [nombre]="v.icono" [tamano]="16" /> {{ v.texto }}
          </button>
        }
      </div>

      <div class="marco-mapa">
        <iframe
          [src]="urlMapa()"
          [title]="tituloMapa()"
          loading="lazy"
          referrerpolicy="no-referrer-when-downgrade"
          allowfullscreen
        ></iframe>
        @if (elegida(); as e) {
          <div class="ruta-activa">
            @if (e.modo === 'caminando') {
              <span><strong>Parada del camión</strong> → Entrada del auditorio · a pie</span>
            } @else {
              <span><strong>{{ e.nombre }}</strong> → Auditorio · en auto</span>
            }
            <a [href]="urlRutaElegida()" target="_blank" rel="noopener">Abrir ruta <app-icono nombre="external-link" [tamano]="14" /></a>
            <button type="button" class="quitar" aria-label="Volver a la ubicación del auditorio" (click)="elegir(null)"><app-icono nombre="x" [tamano]="16" /></button>
          </div>
        }
      </div>

      @switch (vista()) {
        @case ('hoteles') {
          <p class="ayuda">Del más cercano al más lejano. Elige uno para ver en el mapa la ruta, la distancia y el tiempo hasta el auditorio.</p>
          <div class="carrusel" role="list">
            @for (o of hoteles(); track o.id) {
              <button type="button" role="listitem" class="tarjeta-lugar" [class.sel]="elegida()?.id === o.id" [attr.aria-pressed]="elegida()?.id === o.id" (click)="elegir(o)">
                <app-icono [nombre]="o.id === 'aeropuerto' ? 'navigation' : 'bed'" [tamano]="18" />
                <span class="lugar-nombre">{{ o.nombre }}</span>
                <span class="lugar-detalle">{{ o.detalle }}</span>
              </button>
            } @empty {
              <p class="ayuda">Cargando hoteles…</p>
            }
          </div>
        }
        @case ('airbnb') {
          <div class="aviso-airbnb">
            <p>
              Airbnb no comparte sus anuncios para mostrarlos en otros sitios. Con gusto te abrimos su búsqueda
              en un radio de {{ radioAirbnb }} km alrededor del auditorio.
            </p>
            <a class="boton" [href]="urlAirbnb" target="_blank" rel="noopener"><app-icono nombre="house" [tamano]="18" /> Ver hospedaje en Airbnb</a>
          </div>
        }
        @case ('rutas') {
          <div class="aviso-rutas">
            <a class="boton" [href]="urlMoovit" target="_blank" rel="noopener"><app-icono nombre="bus" [tamano]="18" /> Ruta 188 en Moovit</a>
            <a class="boton secundario" [href]="urlTransporte" target="_blank" rel="noopener"><app-icono nombre="navigation" [tamano]="16" /> Transporte público desde tu ubicación</a>
          </div>
          @if (paradas()[0]; as p) {
            <div class="ruta-corta">
              <div class="ruta-corta-pasos" aria-label="Ruta corta a pie">
                <span class="paso"><app-icono nombre="bus" [tamano]="18" /><span><small>Bajas del camión en</small><strong>{{ p.nombre }}</strong></span></span>
                <span class="flecha" aria-hidden="true">→</span>
                <span class="paso"><app-icono nombre="map-pin" [tamano]="18" /><span><small>Caminas hasta</small><strong>la entrada del Auditorio Moisés</strong></span></span>
              </div>
              <p class="ruta-corta-detalle">Ruta corta a pie de la parada del camión a la entrada del auditorio · {{ p.detalle }}.</p>
              <div class="ruta-corta-acciones">
                <button type="button" class="boton secundario" [attr.aria-pressed]="elegida()?.id === p.id" (click)="elegir(p)">
                  <app-icono nombre="map-pin" [tamano]="16" /> Ver en el mapa
                </button>
                <a class="boton" [href]="urlRutaCorta()" target="_blank" rel="noopener">
                  <app-icono nombre="navigation" [tamano]="16" /> Abrir ruta a pie en Google Maps
                </a>
              </div>
            </div>
          }
        }
      }
    </section>
  `,
  styles: `
    .ubicacion {
      background: var(--fondo); border: 1px solid var(--gris-borde); border-radius: var(--radio-tarjeta);
      padding: 16px 18px; margin-bottom: var(--e-3); box-shadow: var(--sombra);
    }
    .cabecera { display: flex; flex-wrap: wrap; align-items: flex-start; justify-content: space-between; gap: 12px; margin-bottom: 12px; }
    h2 { display: flex; align-items: center; gap: var(--e-2); font-size: 1rem; margin: 0 0 2px; }
    h2 app-icono { color: var(--marca); }
    .intro { margin: 0; color: var(--gris-texto); font-size: 0.9rem; }
    .acciones { display: flex; flex-wrap: wrap; gap: 8px; }
    .acciones .boton { padding: 8px 14px; }

    .vistas {
      display: flex; flex-wrap: wrap; gap: 4px; padding: 4px; margin-bottom: 12px;
      border-radius: 14px; background: var(--gris-suave); border: 1px solid var(--gris-borde);
    }
    .vista {
      flex: 1 1 auto; display: inline-flex; align-items: center; justify-content: center; gap: 6px;
      padding: 9px 10px; border: 0; border-radius: 10px; background: transparent; color: var(--tinta);
      font: inherit; font-size: 0.86rem; font-weight: 600; cursor: pointer; white-space: nowrap;
    }
    .vista:hover { background: var(--fondo); }
    .vista.activa { background: var(--acento); color: #fff; box-shadow: 0 2px 6px rgba(90, 122, 29, 0.35); }
    .vista:focus-visible { outline: 3px solid var(--acento); outline-offset: 2px; }

    .marco-mapa { position: relative; border-radius: var(--radio-tarjeta); overflow: hidden; border: 1px solid var(--gris-borde); background: var(--gris-suave); }
    iframe { display: block; width: 100%; height: 300px; border: 0; }
    @media (min-width: 768px) { iframe { height: 400px; } }
    .ruta-activa {
      position: absolute; left: 10px; right: 10px; bottom: 10px; display: flex; align-items: center; gap: 10px; flex-wrap: wrap;
      padding: 8px 12px; border-radius: var(--radio); background: rgba(9, 15, 32, 0.88); color: #fff; font-size: 0.85rem;
      box-shadow: 0 6px 18px rgba(0, 0, 0, 0.25);
    }
    .ruta-activa span { flex: 1; min-width: 10rem; }
    .ruta-activa a { color: #dbe8b8; font-weight: 600; display: inline-flex; align-items: center; gap: 4px; }
    .quitar { display: inline-flex; padding: 4px; border: 0; border-radius: 999px; background: rgba(255, 255, 255, 0.15); color: #fff; cursor: pointer; }

    .ayuda { margin: 12px 0 8px; font-size: 0.85rem; color: var(--gris-texto); }
    .carrusel {
      display: grid; grid-auto-flow: column; grid-auto-columns: minmax(180px, 220px); gap: 10px;
      overflow-x: auto; scroll-snap-type: x mandatory; padding: 2px 2px 8px; margin: 0 -2px;
    }
    .tarjeta-lugar {
      scroll-snap-align: start; display: flex; flex-direction: column; align-items: flex-start; gap: 4px; text-align: left;
      padding: 12px; border: 1px solid var(--gris-borde); border-radius: var(--radio-tarjeta); background: var(--fondo);
      color: var(--tinta); font: inherit; cursor: pointer; transition: border-color 0.15s, box-shadow 0.15s;
    }
    .tarjeta-lugar app-icono { color: var(--marca); }
    .tarjeta-lugar:hover { border-color: var(--marca); }
    .tarjeta-lugar.sel { border-color: var(--acento); box-shadow: 0 0 0 2px var(--acento) inset; background: var(--acento-suave); }
    .tarjeta-lugar:focus-visible { outline: 3px solid var(--acento); outline-offset: 2px; }
    .lugar-nombre { font-weight: 600; font-size: 0.9rem; line-height: 1.3; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; }
    .lugar-detalle { font-size: 0.8rem; color: var(--gris-texto); }

    .aviso-airbnb, .aviso-rutas { display: flex; flex-wrap: wrap; align-items: center; gap: 10px 14px; margin-top: 12px; }
    .ruta-corta {
      margin-top: 12px; padding: 12px 14px; border-radius: var(--radio-tarjeta);
      border: 1px solid var(--gris-borde); border-left: 4px solid var(--marca); background: var(--acento-suave);
    }
    .ruta-corta-pasos { display: flex; flex-wrap: wrap; align-items: center; gap: 8px 12px; }
    .paso { display: inline-flex; align-items: flex-start; gap: 8px; flex: 1 1 200px; }
    .paso app-icono { color: var(--marca); margin-top: 2px; }
    .paso > span { display: flex; flex-direction: column; line-height: 1.3; }
    .paso small { color: var(--gris-texto); font-size: 0.78rem; }
    .paso strong { font-size: 0.9rem; }
    .flecha { color: var(--marca); font-weight: 700; font-size: 1.2rem; }
    .ruta-corta-detalle { margin: 8px 0 10px; font-size: 0.85rem; color: var(--gris-texto); }
    .ruta-corta-acciones { display: flex; flex-wrap: wrap; gap: 8px; }
    .ruta-corta-acciones .boton { padding: 8px 14px; }
    .aviso-airbnb p { flex: 1 1 260px; margin: 0; font-size: 0.9rem; color: var(--gris-texto); }
  `,
})
export class UbicacionAuditorioComponent {
  private readonly http = inject(HttpClient);
  private readonly sanitizador = inject(DomSanitizer);

  readonly urlComoLlegar = URL_COMO_LLEGAR;
  readonly urlGoogleMaps = URL_GOOGLE_MAPS;
  readonly urlMoovit = URL_MOOVIT_188;
  readonly urlTransporte = URL_TRANSPORTE_PUBLICO;
  readonly urlAirbnb = urlAirbnb();
  readonly radioAirbnb = RADIO_AIRBNB_KM;

  readonly vistas = [
    { id: 'ubicacion', texto: 'Ubicación', icono: 'map-pin' },
    { id: 'hoteles', texto: 'Hoteles y moteles', icono: 'bed' },
    { id: 'airbnb', texto: 'Airbnb', icono: 'house' },
    { id: 'rutas', texto: 'Transporte', icono: 'bus' },
  ] as const;

  readonly vista = signal<Vista>('ubicacion');
  readonly elegida = signal<Opcion | null>(null);
  readonly hoteles = signal<Opcion[]>([]);
  readonly paradas = signal<Opcion[]>([]);
  private datosPedidos = false;

  /** URL "cruda" del mapa (se expone para pruebas). */
  readonly urlMapaTexto = computed(() => {
    const e = this.elegida();
    if (e) return embedRuta(e.origen, e.modo);
    switch (this.vista()) {
      case 'hoteles':
        return embedBusqueda('hoteles y moteles', 13);
      case 'airbnb':
        return embedBusqueda('hospedaje', 14);
      case 'rutas':
        return embedBusqueda('parada de camión', 15);
      default:
        return embedUbicacion();
    }
  });

  readonly urlMapa = computed<SafeResourceUrl>(() =>
    // La URL se arma solo con constantes y datos propios (nunca con texto del usuario).
    this.sanitizador.bypassSecurityTrustResourceUrl(this.urlMapaTexto()),
  );

  readonly tituloMapa = computed(() => {
    const e = this.elegida();
    return e ? `Ruta desde ${e.nombre} hasta el Auditorio Moisés` : 'Mapa de Google con la ubicación del Auditorio Moisés';
  });

  readonly urlRutaElegida = computed(() => {
    const e = this.elegida();
    return e ? urlRuta(e.origen, e.modo) : '';
  });

  /** Ruta corta a pie: de la parada de camión más cercana a la entrada del auditorio. */
  readonly urlRutaCorta = computed(() => {
    const p = this.paradas()[0];
    return p ? urlRuta(p.origen, 'caminando') : '';
  });

  cambiarVista(v: Vista): void {
    this.vista.set(v);
    this.elegida.set(null);
    if (v === 'hoteles' || v === 'rutas') this.cargarDatos();
  }

  elegir(o: Opcion | null): void {
    this.elegida.set(o);
  }

  private cargarDatos(): void {
    if (this.datosPedidos) return;
    this.datosPedidos = true;
    this.http.get<DatosHoteles>('/datos/hoteles.json').subscribe({
      next: (d) => {
        const hoteles: Opcion[] = d.hoteles
          .filter((h) => h.tipo === 'hotel' || h.tipo === 'motel')
          .map((h, i) => ({
            id: `hotel-${i}`,
            nombre: h.nombre,
            detalle: `${h.tipo === 'motel' ? 'Motel' : 'Hotel'} · ${formatoDistancia(h.distancia_km)} en línea recta`,
            origen: `${h.nombre}, Nuevo León`,
            modo: 'auto' as const,
          }));
        hoteles.push({
          id: 'aeropuerto',
          nombre: 'Desde el aeropuerto',
          detalle: `${d.aeropuerto.nombre} · ${formatoDistancia(d.aeropuerto.distancia_km)}`,
          origen: d.aeropuerto.nombre,
          modo: 'auto',
        });
        this.hoteles.set(hoteles);
      },
      error: () => (this.datosPedidos = false),
    });
    this.http.get<DatosRutas>('/datos/rutas.json').subscribe({
      next: (d) =>
        this.paradas.set(
          // Solo la parada más cercana al auditorio.
          [...d.paradas].sort((a, b) => a.distancia_km - b.distancia_km).slice(0, 1).map((p, i) => ({
            id: `parada-${i}`,
            nombre: p.nombre,
            detalle: `${formatoDistancia(p.distancia_km)} en línea recta`,
            origen: `${p.lat},${p.lon}`,
            modo: 'caminando' as const,
          })),
        ),
    });
  }
}
