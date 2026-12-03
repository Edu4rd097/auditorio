import { TestBed } from '@angular/core/testing';
import { ReglasAuditorioComponent } from './reglas-auditorio.component';

describe('ReglasAuditorioComponent', () => {
  it('lista las reglas de convivencia sin saturar', () => {
    const fixture = TestBed.createComponent(ReglasAuditorioComponent);
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    const reglas = Array.from(el.querySelectorAll('li')).map((li) => li.textContent!.trim());
    expect(el.querySelector('h2')?.textContent).toContain('Dentro del auditorio');
    expect(reglas.length).toBeLessThanOrEqual(8);
    expect(reglas).toContain('Respetar el asiento que se te asignó.');
    expect(reglas).toContain('Vestir de manera adecuada y respetuosa.');
    expect(reglas).toContain('Evitar palabras altisonantes.');
    expect(reglas.some((r) => r.includes('modo silencio'))).toBe(true);
    expect(reglas.some((r) => r.includes('termos de aluminio'))).toBe(true);
  });
});
