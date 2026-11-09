import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ActivatedRoute, provideRouter } from '@angular/router';
import { MiAsientoComponent } from './mi-asiento.component';
import { planoDePrueba } from '../../shared/mapa-auditorio/mapa-auditorio.testing';

const MIO = {
  folio: 'F-001',
  nombre_completo: 'Ana Perez',
  tipo: 'GENERAL',
  asiento: { etiqueta: 'P140', numero: 140, fila: 4, bloque: 'A', posicion: 5 },
};

describe('MiAsientoComponent', () => {
  let http: HttpTestingController;
  let fixture: ReturnType<typeof TestBed.createComponent<MiAsientoComponent>>;
  let el: HTMLElement;

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [MiAsientoComponent],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        { provide: ActivatedRoute, useValue: { snapshot: { paramMap: new Map([['token', 'tok123']]) } } },
      ],
    });
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(MiAsientoComponent);
    el = fixture.nativeElement;
    fixture.detectChanges();
  });

  const plano = () => ({ bloques: ['A', 'B', 'C', 'D', 'E'], filas: 25, sillas_por_bloque: 9, asientos: planoDePrueba() });

  it('muestra cargando y luego tarjeta y mapa con un solo boton', () => {
    expect(el.textContent).toContain('Cargando tu asiento...');
    http.expectOne('/api/auditorio/plano/').flush(plano());
    http.expectOne('/api/mi-asiento/tok123/').flush(MIO);
    fixture.detectChanges();
    expect(el.textContent).toContain('Ana Perez');
    expect(el.textContent).toContain('P140');
    expect(el.textContent).toContain('Bloque A, Fila 4');
    expect(el.textContent).toContain('F-001');
    expect(el.querySelector('app-mapa-auditorio')).not.toBeNull();
    expect(el.querySelectorAll('app-mapa-auditorio button').length).toBe(1);
    const a = el.querySelector('a[download]') as HTMLAnchorElement;
    expect(a.getAttribute('href')).toBe('/api/mi-asiento/tok123/comprobante.pdf');
  });

  it('un 404 muestra Enlace no valido sin mapa', () => {
    http.expectOne('/api/auditorio/plano/').flush(plano());
    http.expectOne('/api/mi-asiento/tok123/').flush({ detalle: 'No encontrado' }, { status: 404, statusText: 'Not Found' });
    fixture.detectChanges();
    expect(el.textContent).toContain('Enlace no válido');
    expect(el.querySelector('app-mapa-auditorio')).toBeNull();
    expect(el.querySelector('a[href="/"]')).not.toBeNull();
  });

  it('otro error ofrece reintentar', () => {
    http.expectOne('/api/auditorio/plano/').flush('x', { status: 500, statusText: 'Error' });
    fixture.detectChanges();
    expect(el.textContent).toContain('No se pudo cargar la información. Intenta de nuevo.');
    (el.querySelector('button.reintentar') as HTMLButtonElement).click();
    http.match('/api/auditorio/plano/');
    http.match('/api/mi-asiento/tok123/');
  });
});
