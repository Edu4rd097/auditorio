import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { DialogoModalDirective } from './dialogo-modal.directive';

@Component({
  imports: [DialogoModalDirective],
  template: `
    <div appDialogoModal (cerrarDialogo)="cierres = cierres + 1" tabindex="-1" id="d">
      <button id="a" type="button">A</button>
      <textarea id="t"></textarea>
      <select id="s"><option>x</option></select>
      <button id="z" type="button">Z</button>
    </div>
  `,
})
class AnfitrionComponent {
  cierres = 0;
}

describe('DialogoModalDirective', () => {
  let fixture: ReturnType<typeof TestBed.createComponent<AnfitrionComponent>>;
  const q = (id: string) => document.getElementById(id) as HTMLElement;
  const tab = (shift = false) => {
    const ev = new KeyboardEvent('keydown', { key: 'Tab', shiftKey: shift, cancelable: true });
    document.dispatchEvent(ev);
    return ev;
  };

  beforeEach(() => {
    TestBed.configureTestingModule({ imports: [AnfitrionComponent] });
    fixture = TestBed.createComponent(AnfitrionComponent);
    document.body.appendChild(fixture.nativeElement);
    fixture.detectChanges();
  });
  afterEach(() => fixture.nativeElement.remove());

  it('enfoca el cuadro al abrir', () => {
    expect(document.activeElement).toBe(q('d'));
  });

  it('Escape emite cerrarDialogo', () => {
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    expect(fixture.componentInstance.cierres).toBe(1);
  });

  it('Tab en el ultimo vuelve al primero y Shift+Tab en el primero va al ultimo', () => {
    q('z').focus();
    expect(tab().defaultPrevented).toBe(true);
    expect(document.activeElement).toBe(q('a'));
    expect(tab(true).defaultPrevented).toBe(true);
    expect(document.activeElement).toBe(q('z'));
  });

  it('Tab en un elemento intermedio no se intercepta', () => {
    q('t').focus();
    expect(tab().defaultPrevented).toBe(false);
  });

  it('textarea y select cuentan como enfocables: si el ultimo es un textarea, Tab vuelve al primero', () => {
    q('z').remove();
    q('s').remove();
    q('t').focus();
    expect(tab().defaultPrevented).toBe(true);
    expect(document.activeElement).toBe(q('a'));
  });
});
