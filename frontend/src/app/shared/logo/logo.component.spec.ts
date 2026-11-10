import { TestBed } from '@angular/core/testing';
import { LogoComponent } from './logo.component';

describe('LogoComponent', () => {
  function montar(variante?: 'completo' | 'compacto') {
    const fixture = TestBed.createComponent(LogoComponent);
    if (variante) fixture.componentRef.setInput('variante', variante);
    fixture.detectChanges();
    return fixture.nativeElement as HTMLElement;
  }

  it('el monograma es un cuadro azul redondeado con "E.M" en blanco', () => {
    const svg = montar().querySelector('svg.monograma')!;
    const cuadro = svg.querySelector('rect')!;
    expect(cuadro.getAttribute('fill')).toBe('#1e3a8a');
    expect(Number(cuadro.getAttribute('rx'))).toBeGreaterThan(0);
    const texto = svg.querySelector('text')!;
    expect(texto.textContent).toBe('E.M');
    expect(texto.getAttribute('fill')).toBe('#ffffff');
  });

  it('la variante completa muestra la marca y el subtitulo', () => {
    const el = montar('completo');
    expect(el.querySelector('.marca')?.textContent).toBe('E.M');
    expect(el.querySelector('.subtitulo')?.textContent).toBe('Registro de evento');
  });

  it('la variante compacta solo muestra el monograma y conserva un nombre accesible', () => {
    const el = montar('compacto');
    expect(el.querySelector('.subtitulo')).toBeNull();
    expect(el.querySelector('.sr-solo')?.textContent).toBe('E.M');
    expect(el.querySelector('svg.monograma')).not.toBeNull();
  });
});
