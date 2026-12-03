import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { UbicacionAuditorioComponent } from './ubicacion-auditorio.component';
import { DatosHoteles, DatosRutas } from './ubicacion.util';

const HOTELES: DatosHoteles = {
  fuente: 'OpenStreetMap',
  licencia: 'ODbL',
  consultado: '2026-12-03',
  aeropuerto: { nombre: 'Aeropuerto Internacional de Monterrey', lat: 25.7785, lon: -100.1069, distancia_km: 15.85 },
  hoteles: [
    { nombre: 'Mi casa', tipo: 'casa', lat: 25.83, lon: -100.23, distancia_km: 3.25 },
    { nombre: 'Hotel Uno', tipo: 'hotel', lat: 25.79, lon: -100.18, distancia_km: 8.67 },
    { nombre: 'Hotel Dos', tipo: 'hotel', lat: 25.78, lon: -100.11, distancia_km: 12.3 },
  ],
};

const RUTAS: DatosRutas = {
  fuente: 'OpenStreetMap',
  licencia: 'ODbL',
  consultado: '2026-07-24',
  paradas: [
    { nombre: 'Parada lejana', lat: 25.80, lon: -100.23, distancia_km: 2.9 },
    { nombre: 'Avenida del Lago', lat: 25.84, lon: -100.25, distancia_km: 2.64 },
  ],
  rutas: [],
};

describe('UbicacionAuditorioComponent', () => {
  let http: HttpTestingController;
  let el: HTMLElement;
  let comp: UbicacionAuditorioComponent;
  let fixture: ReturnType<typeof TestBed.createComponent<UbicacionAuditorioComponent>>;

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [UbicacionAuditorioComponent],
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(UbicacionAuditorioComponent);
    comp = fixture.componentInstance;
    el = fixture.nativeElement;
    fixture.detectChanges();
  });

  const vista = (texto: string) => {
    const b = Array.from(el.querySelectorAll<HTMLButtonElement>('.vista')).find((x) => x.textContent!.includes(texto))!;
    b.click();
    fixture.detectChanges();
  };

  const cargarDatos = () => {
    http.expectOne('/datos/hoteles.json').flush(HOTELES);
    http.expectOne('/datos/rutas.json').flush(RUTAS);
    fixture.detectChanges();
  };

  it('muestra un mapa de Google incrustado con el auditorio, sin OpenStreetMap', () => {
    const iframe = el.querySelector('iframe')!;
    expect(iframe.getAttribute('src')).toContain('https://maps.google.com/maps?');
    expect(iframe.getAttribute('src')).toContain('output=embed');
    expect(el.innerHTML).not.toContain('openstreetmap');
  });

  it('Como llegar abre Google Maps hacia el auditorio sin pedir la ubicacion en la pagina', () => {
    const enlace = Array.from(el.querySelectorAll('a')).find((a) => a.textContent!.includes('Cómo llegar'))!;
    expect(enlace.getAttribute('href')).toContain('https://www.google.com/maps/dir/?api=1&destination=25.8202972,-100.2582161');
    expect(enlace.getAttribute('href')).not.toContain('origin=');
    expect(enlace.target).toBe('_blank');
  });

  it('hoteles se muestran como tarjetas y al elegir uno el mapa muestra la ruta hasta el auditorio', () => {
    vista('Hoteles');
    cargarDatos();
    const tarjetas = el.querySelectorAll('.tarjeta-lugar');
    // Solo hoteles (sin la casa de huespedes) mas la opcion del aeropuerto.
    expect(Array.from(tarjetas).map((t) => t.querySelector('.lugar-nombre')!.textContent)).toEqual([
      'Hotel Uno',
      'Hotel Dos',
      'Desde el aeropuerto',
    ]);
    (tarjetas[0] as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(comp.urlMapaTexto()).toContain('saddr=Hotel+Uno');
    expect(comp.urlMapaTexto()).toContain('daddr=25.8202972%2C-100.2582161');
    expect(el.querySelector('.ruta-activa')?.textContent).toContain('Hotel Uno');
    (el.querySelector('.ruta-activa .quitar') as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(el.querySelector('.ruta-activa')).toBeNull();
  });

  it('rutas muestra la ruta corta de la parada mas cercana a la entrada, con su enlace, y Moovit', () => {
    vista('Transporte');
    cargarDatos();
    const ruta = el.querySelector('.ruta-corta')!;
    expect(ruta.textContent).toContain('Avenida del Lago');
    expect(ruta.textContent).not.toContain('Parada lejana');
    expect(ruta.textContent).toContain('de la parada del camión a la entrada del auditorio');
    const enlace = Array.from(ruta.querySelectorAll('a')).find((a) => a.textContent!.includes('ruta a pie'))!;
    expect(enlace.getAttribute('href')).toContain('origin=25.84%2C-100.25');
    expect(enlace.getAttribute('href')).toContain('travelmode=walking');
    expect(enlace.target).toBe('_blank');
    const moovit = Array.from(el.querySelectorAll('a')).find((a) => a.textContent!.includes('Moovit'))!;
    expect(moovit.getAttribute('href')).toContain('moovitapp.com');
    (ruta.querySelector('button') as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(comp.urlMapaTexto()).toContain('dirflg=w');
    expect(el.querySelector('.ruta-activa')?.textContent).toContain('Entrada del auditorio');
  });

  it('Airbnb explica con amabilidad y abre la busqueda del area', () => {
    vista('Airbnb');
    const enlace = Array.from(el.querySelectorAll('a')).find((a) => a.textContent!.includes('Airbnb'))!;
    expect(enlace.getAttribute('href')).toContain('https://www.airbnb.mx/s/homes?');
    expect(el.querySelector('.aviso-airbnb')?.textContent).toContain('Con gusto');
  });
});
