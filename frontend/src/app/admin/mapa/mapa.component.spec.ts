import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { MapaAdminComponent, buscarAsientos } from './mapa.component';
import { AsientoAdmin } from '../../core/modelos';
import { planoDePrueba } from '../../shared/mapa-auditorio/mapa-auditorio.testing';

describe('MapaAdminComponent', () => {
  let fixture: ReturnType<typeof TestBed.createComponent<MapaAdminComponent>>;
  let el: HTMLElement;

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [MapaAdminComponent],
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    const http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(MapaAdminComponent);
    el = fixture.nativeElement;
    document.body.appendChild(el);
    fixture.detectChanges();
    const plano = planoDePrueba();
    const asientos: AsientoAdmin[] = plano.map((a) => ({
      ...a,
      ocupado: a.numero === 137 || a.numero === 138,
      registro:
        a.numero === 137
          ? { nombre_completo: 'Ana Ocupa', folio: 'F-0137', tipo: 'GENERAL', telefono: '+528112345678' }
          : a.numero === 138
            ? { nombre_completo: 'Beto Sin', folio: 'F-0138', tipo: 'ESPECIAL', telefono: '' }
            : null,
    }));
    http.expectOne('/api/auditorio/plano/').flush({ bloques: [], filas: 25, sillas_por_bloque: 9, asientos: plano });
    http.expectOne('/api/admin/asientos/').flush(asientos);
    fixture.detectChanges();
  });

  afterEach(() => el.remove());

  const asiento = (n: number) => el.querySelector(`button.asiento[data-numero="${n}"]`) as HTMLButtonElement;
  const dialogo = () => document.querySelector('[role="dialog"]') as HTMLElement | null;

  it('no existe panel lateral y muestra el resumen', () => {
    expect(el.querySelector('aside')).toBeNull();
    expect(el.querySelector('#panel-asiento')).toBeNull();
    const cifras = (el.querySelector('.cifras')?.textContent ?? '').replace(/\s+/g, ' ');
    expect(cifras).toContain('2 ocupados');
    expect(cifras).toContain('1123 libres');
    expect(cifras).toContain('1125 en total');
  });

  it('clic en un asiento ocupado abre el dialogo con nombre, folio, etiqueta y telefono', () => {
    asiento(137).click();
    fixture.detectChanges();
    const d = dialogo()!;
    expect(d.getAttribute('aria-modal')).toBe('true');
    expect(d.getAttribute('aria-labelledby')).toBe('asiento-titulo');
    const t = d.textContent ?? '';
    expect(t).toContain('Asiento P137');
    expect(t).toContain('Bloque A');
    expect(t).toContain('Fila 4');
    expect(t).toContain('Ana Ocupa');
    expect(t).toContain('F-0137');
    const tel = d.querySelector('a[href^="tel:"]') as HTMLAnchorElement;
    expect(tel.getAttribute('href')).toBe('tel:+528112345678');
    expect(document.activeElement).toBe(d);
  });

  it('telefono vacio muestra No registrado', () => {
    asiento(138).click();
    fixture.detectChanges();
    expect(dialogo()!.textContent).toContain('No registrado');
    expect(dialogo()!.querySelector('a[href^="tel:"]')).toBeNull();
  });

  it('asiento libre muestra Asiento libre', () => {
    asiento(10).click();
    fixture.detectChanges();
    expect(dialogo()!.textContent).toContain('Asiento libre');
  });

  it('Escape cierra y devuelve el foco al asiento', () => {
    asiento(137).click();
    fixture.detectChanges();
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    fixture.detectChanges();
    expect(dialogo()).toBeNull();
    expect(document.activeElement).toBe(asiento(137));
  });

  it('el boton Cerrar cierra el dialogo', () => {
    asiento(137).click();
    fixture.detectChanges();
    const cerrar = Array.from(dialogo()!.querySelectorAll('button')).find((b) => b.textContent?.trim() === 'Cerrar')!;
    cerrar.click();
    fixture.detectChanges();
    expect(dialogo()).toBeNull();
  });

  it('el buscador encuentra por nombre sin acentos o por folio y resalta el asiento', () => {
    const input = el.querySelector('#buscar-asiento') as HTMLInputElement;
    expect(input.placeholder).toBe('Buscar por nombre o folio');
    input.value = 'ana';
    input.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    const opciones = el.querySelectorAll('.resultados button');
    expect(opciones.length).toBe(1);
    expect(opciones[0].textContent).toContain('P137');
    (opciones[0] as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(asiento(137).classList).toContain('resaltado');
    expect(el.querySelector('.ubicado')?.textContent).toContain('Ana Ocupa');
    input.value = 'f-0138';
    input.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    expect(el.querySelector('.resultados')?.textContent).toContain('Beto Sin');
  });
});

describe('buscarAsientos', () => {
  const base = { fila: 1, bloque: 'A', posicion: 1, tipo: 'GENERAL' as const };
  const asientos: AsientoAdmin[] = [
    { ...base, numero: 1, etiqueta: 'P1', ocupado: true, registro: { nombre_completo: 'José Pérez García', folio: 'G-ABC123', tipo: 'GENERAL', telefono: '' } },
    { ...base, numero: 2, etiqueta: 'P2', ocupado: false, registro: null },
  ];

  it('ignora acentos y mayusculas y acepta varias palabras', () => {
    expect(buscarAsientos(asientos, 'jose perez').map((a) => a.numero)).toEqual([1]);
    expect(buscarAsientos(asientos, 'abc123').map((a) => a.numero)).toEqual([1]);
  });

  it('encuentra un asiento por su etiqueta aunque este libre y pide al menos 2 letras', () => {
    expect(buscarAsientos(asientos, 'p2').map((a) => a.numero)).toEqual([2]);
    expect(buscarAsientos(asientos, 'j')).toEqual([]);
  });
});
