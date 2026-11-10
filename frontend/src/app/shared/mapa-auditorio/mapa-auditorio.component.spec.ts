import { ComponentFixture, TestBed } from '@angular/core/testing';
import { AsientoAdmin, MiAsiento } from '../../core/modelos';
import { MapaAuditorioComponent } from './mapa-auditorio.component';
import { planoDePrueba } from './mapa-auditorio.testing';

describe('MapaAuditorioComponent', () => {
  let fixture: ComponentFixture<MapaAuditorioComponent>;

  beforeEach(() => {
    TestBed.configureTestingModule({ imports: [MapaAuditorioComponent] });
    fixture = TestBed.createComponent(MapaAuditorioComponent);
  });

  const propio: MiAsiento = {
    folio: 'F1',
    nombre_completo: 'Maria Propia Lopez',
    tipo: 'GENERAL',
    asiento: { etiqueta: 'P137', numero: 137, fila: 4, bloque: 'A', posicion: 2 },
  };

  function montarPrivado(): HTMLElement {
    fixture.componentRef.setInput('modo', 'privado');
    fixture.componentRef.setInput('plano', planoDePrueba());
    fixture.componentRef.setInput('propio', propio);
    fixture.detectChanges();
    return fixture.nativeElement as HTMLElement;
  }

  it('modo privado: un solo button, con aria-label y los demas aria-hidden', () => {
    const el = montarPrivado();
    const botones = el.querySelectorAll('button.asiento');
    expect(botones.length).toBe(1);
    expect(botones[0].getAttribute('aria-label')).toBe('Tu asiento P137');
    expect(el.querySelectorAll('span.asiento[aria-hidden="true"]').length).toBe(1124);
  });

  it('modo privado: el DOM solo contiene la etiqueta y el nombre propios', () => {
    const el = montarPrivado();
    (el.querySelector('button.asiento') as HTMLButtonElement).click();
    fixture.detectChanges();
    const texto = el.textContent ?? '';
    const etiquetas = texto.match(/P\d+/g) ?? [];
    expect(new Set(etiquetas)).toEqual(new Set(['P137']));
    expect(texto).toContain('Maria Propia Lopez');
    expect(texto).toContain('Asiento P137');
  });

  it('modo privado: el globo se alterna al hacer clic', () => {
    const el = montarPrivado();
    expect(el.querySelector('.globo')).toBeNull();
    (el.querySelector('button.asiento') as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(el.querySelector('.globo')).not.toBeNull();
    (el.querySelector('button.asiento') as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(el.querySelector('.globo')).toBeNull();
  });

  function montarAdmin(): HTMLElement {
    const plano = planoDePrueba();
    const ocupacion: AsientoAdmin[] = plano.map((a) => ({
      ...a,
      ocupado: a.numero === 12,
      registro: a.numero === 12 ? { nombre_completo: 'Ana Ocupa', folio: 'F2', tipo: 'ESPECIAL', telefono: '+528112345678' } : null,
    }));
    fixture.componentRef.setInput('modo', 'admin');
    fixture.componentRef.setInput('plano', plano);
    fixture.componentRef.setInput('ocupacion', ocupacion);
    fixture.detectChanges();
    return fixture.nativeElement as HTMLElement;
  }

  it('modo admin: 1125 botones con titulo y marca de ocupado', () => {
    const el = montarAdmin();
    const botones = Array.from(el.querySelectorAll('button.asiento'));
    expect(botones.length).toBe(1125);
    expect(botones[11].getAttribute('title')).toBe('P12 - Ana Ocupa');
    expect(botones[11].classList.contains('ocupado')).toBe(true);
    expect(botones[12].getAttribute('title')).toBe('P13 - Libre');
  });

  it('modo admin: clic emite seleccion con el AsientoAdmin', () => {
    const el = montarAdmin();
    const emitidos: AsientoAdmin[] = [];
    fixture.componentInstance.seleccion.subscribe((a) => emitidos.push(a));
    (el.querySelectorAll('button.asiento')[11] as HTMLButtonElement).click();
    expect(emitidos.length).toBe(1);
    expect(emitidos[0].numero).toBe(12);
    expect(emitidos[0].registro?.nombre_completo).toBe('Ana Ocupa');
  });

  it('modo admin: aria-label igual al titulo y enlace para saltar el mapa mueve el foco', () => {
    const el = montarAdmin();
    const boton = el.querySelectorAll('button.asiento')[11];
    expect(boton.getAttribute('aria-label')).toBe('P12 - Ana Ocupa');
    const saltar = el.querySelector('a.saltar') as HTMLAnchorElement;
    expect(saltar.textContent).toContain('Saltar el mapa');
    document.body.appendChild(el);
    saltar.click();
    expect(document.activeElement?.id).toBe('fin-mapa');
    el.remove();
  });

  it('el slider cambia el zoom', () => {
    const el = montarPrivado();
    const rango = el.querySelector('input[type=range]') as HTMLInputElement;
    rango.value = '80';
    rango.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    expect(fixture.componentInstance.zoom()).toBe(80);
    expect((el.querySelector('.sala') as HTMLElement).style.transform).toBe('scale(0.8)');
  });
});

describe('MapaAuditorioComponent - ajuste al ancho', () => {
  function montar(anchoVisor: number) {
    TestBed.configureTestingModule({ imports: [MapaAuditorioComponent] });
    const fixture = TestBed.createComponent(MapaAuditorioComponent);
    fixture.componentRef.setInput('modo', 'admin');
    fixture.componentRef.setInput('plano', planoDePrueba());
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    Object.defineProperty(el.querySelector('.visor'), 'clientWidth', { configurable: true, value: anchoVisor });
    return { fixture, el };
  }

  it('Ajustar calcula el zoom con el ancho medido del contenedor', () => {
    const { fixture, el } = montar(1032); // (1032 - 32) / 1872 = 53%
    const boton = Array.from(el.querySelectorAll('button')).find((b) => b.textContent?.includes('Ajustar'))!;
    boton.click();
    fixture.detectChanges();
    expect(fixture.componentInstance.zoom()).toBe(53);
    expect(el.querySelector('.porcentaje')?.textContent).toContain('53%');
  });

  it('el ajuste se limita entre 30 y 150', () => {
    const a = montar(200);
    a.fixture.componentInstance.ajustar();
    expect(a.fixture.componentInstance.zoom()).toBe(30);
    TestBed.resetTestingModule();
    const b = montar(9000);
    b.fixture.componentInstance.ajustar();
    expect(b.fixture.componentInstance.zoom()).toBe(150);
  });

  it('acercar y alejar cambian el zoom en pasos de 10', () => {
    const { fixture, el } = montar(1000);
    const z0 = fixture.componentInstance.zoom();
    (el.querySelector('button[aria-label="Acercar"]') as HTMLButtonElement).click();
    expect(fixture.componentInstance.zoom()).toBe(Math.min(150, z0 + 10));
    (el.querySelector('button[aria-label="Alejar"]') as HTMLButtonElement).click();
    (el.querySelector('button[aria-label="Alejar"]') as HTMLButtonElement).click();
    expect(fixture.componentInstance.zoom()).toBe(z0 - 10);
  });
});
