import { TestBed } from '@angular/core/testing';
import { IconoComponent } from './icono.component';

describe('IconoComponent', () => {
  function montar(nombre: string, tamano?: number) {
    const fixture = TestBed.createComponent(IconoComponent);
    fixture.componentRef.setInput('nombre', nombre);
    if (tamano !== undefined) fixture.componentRef.setInput('tamano', tamano);
    fixture.detectChanges();
    return fixture.nativeElement as HTMLElement;
  }

  it('dibuja un SVG de linea decorativo con los trazos del icono', () => {
    const el = montar('users');
    const svg = el.querySelector('svg')!;
    expect(svg.getAttribute('aria-hidden')).toBe('true');
    expect(svg.getAttribute('focusable')).toBe('false');
    expect(svg.getAttribute('stroke')).toBe('currentColor');
    expect(svg.getAttribute('fill')).toBe('none');
    expect(svg.getAttribute('viewBox')).toBe('0 0 24 24');
    expect(svg.querySelectorAll('path').length).toBe(3);
    expect(svg.querySelector('circle')?.getAttribute('r')).toBe('4');
  });

  it('usa 20 px por omision y respeta el tamano indicado', () => {
    expect(montar('car').querySelector('svg')!.getAttribute('width')).toBe('20');
    const svg = montar('copy', 16).querySelector('svg')!;
    expect(svg.getAttribute('width')).toBe('16');
    expect(svg.getAttribute('height')).toBe('16');
    expect(svg.querySelector('rect')?.getAttribute('rx')).toBe('2');
  });

  it('dibuja lineas para el icono de alerta', () => {
    expect(montar('circle-alert').querySelectorAll('line').length).toBe(2);
  });

  it('no aporta texto al contenido', () => {
    expect(montar('log-out').textContent?.trim()).toBe('');
  });
});
