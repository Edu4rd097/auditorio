import { TestBed } from '@angular/core/testing';
import { LogoComponent } from './logo.component';

describe('LogoComponent', () => {
  it('el compacto decorativo no repite el nombre junto al nombre visible', () => {
    const fixture = TestBed.createComponent(LogoComponent);
    fixture.componentRef.setInput('variante', 'compacto');
    fixture.componentRef.setInput('decorativo', true);
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('.sr-solo')).toBeNull();
    expect(el.getAttribute('aria-hidden')).toBe('true');
  });

  function montar(variante?: 'completo' | 'compacto') {
    const fixture = TestBed.createComponent(LogoComponent);
    if (variante) fixture.componentRef.setInput('variante', variante);
    fixture.detectChanges();
    return fixture.nativeElement as HTMLElement;
  }

  it('el monograma es un cuadro verde oliva redondeado con una trompeta blanca', () => {
    const svg = montar().querySelector('svg.monograma')!;
    const cuadro = svg.querySelector('rect')!;
    expect(cuadro.getAttribute('fill')).toBe('#5a7a1d');
    expect(Number(cuadro.getAttribute('rx'))).toBeGreaterThan(0);
    const trompeta = svg.querySelector('g.trompeta')!;
    expect(trompeta.getAttribute('fill')).toBe('#ffffff');
    expect(trompeta.querySelectorAll('rect').length).toBe(8);
    expect(trompeta.querySelector('path')).not.toBeNull();
    expect(svg.querySelector('text')).toBeNull();
  });

  it('la variante completa muestra la marca y el subtitulo', () => {
    const el = montar('completo');
    expect(el.querySelector('.marca')?.textContent).toBe('Auditorio Moisés');
    expect(el.querySelector('.subtitulo')?.textContent).toBe('Registro de evento');
  });

  it('la variante compacta solo muestra el monograma y conserva un nombre accesible', () => {
    const el = montar('compacto');
    expect(el.querySelector('.subtitulo')).toBeNull();
    expect(el.querySelector('.sr-solo')?.textContent).toBe('Auditorio Moisés');
    expect(el.querySelector('svg.monograma')).not.toBeNull();
  });
});
