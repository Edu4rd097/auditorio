import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ProcedenciaComponent, ValorProcedencia } from './procedencia.component';

@Component({
  imports: [ReactiveFormsModule, ProcedenciaComponent],
  template: `<app-procedencia [formControl]="control" [nivel]="nivel" />`,
})
class HostComponent {
  nivel: 'municipio' | 'estado' = 'municipio';
  control = new FormControl<ValorProcedencia>({ pais: null });
}

const PAISES = [
  { id: 2, nombre: 'Árgentina', iso2: 'AR' },
  { id: 1, nombre: 'México', iso2: 'MX' },
  { id: 3, nombre: 'Brasil', iso2: 'BR' },
];

describe('ProcedenciaComponent', () => {
  let http: HttpTestingController;
  let host: HostComponent;
  let el: HTMLElement;
  let fixture: ReturnType<typeof TestBed.createComponent<HostComponent>>;

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [HostComponent],
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(HostComponent);
    host = fixture.componentInstance;
    el = fixture.nativeElement;
    fixture.detectChanges();
    http.expectOne('/api/catalogos/paises/').flush(PAISES);
    fixture.detectChanges();
  });

  function elegir(nombre: string, id: number) {
    const sel = el.querySelector(`select[name="${nombre}"]`) as HTMLSelectElement;
    sel.value = String(id);
    sel.dispatchEvent(new Event('change'));
    fixture.detectChanges();
  }

  it('ordena los paises con Mexico primero y el resto con localeCompare es', () => {
    const nombres = Array.from(el.querySelectorAll('select[name="pais"] option'))
      .map((o) => o.textContent!.trim())
      .filter((t) => t && !t.startsWith('Selecciona'));
    expect(nombres).toEqual(['México', 'Árgentina', 'Brasil']);
  });

  it('con otro pais oculta y limpia estado y municipio', () => {
    elegir('pais', 1);
    http.expectOne('/api/catalogos/estados/').flush([{ id: 10, nombre: 'Nuevo León' }]);
    fixture.detectChanges();
    elegir('estado', 10);
    http.expectOne('/api/catalogos/estados/10/municipios/').flush([{ id: 100, nombre: 'Monterrey' }]);
    fixture.detectChanges();
    elegir('municipio', 100);
    expect(host.control.value).toEqual({ pais: 1, estado: 10, municipio: 100 });
    expect(host.control.valid).toBe(true);

    elegir('pais', 3);
    expect(el.querySelector('select[name="estado"]')).toBeNull();
    expect(el.querySelector('select[name="municipio"]')).toBeNull();
    expect(host.control.value).toEqual({ pais: 3, estado: null, municipio: null });
    expect(host.control.valid).toBe(true);
  });

  it('con Mexico es invalido sin estado o sin municipio', () => {
    elegir('pais', 1);
    http.expectOne('/api/catalogos/estados/').flush([{ id: 10, nombre: 'Nuevo León' }]);
    fixture.detectChanges();
    expect(host.control.errors).toEqual({ estadoRequerido: true });
    elegir('estado', 10);
    http.expectOne('/api/catalogos/estados/10/municipios/').flush([]);
    expect(host.control.errors).toEqual({ municipioRequerido: true });
  });

  it('nivel estado no pide municipio', () => {
    host.nivel = 'estado';
    fixture.componentRef.changeDetectorRef.detectChanges();
    elegir('pais', 1);
    http.expectOne('/api/catalogos/estados/').flush([{ id: 10, nombre: 'Nuevo León' }]);
    fixture.detectChanges();
    elegir('estado', 10);
    expect(el.querySelector('select[name="municipio"]')).toBeNull();
    expect(host.control.valid).toBe(true);
  });

  it('sin pais es invalido con paisRequerido', () => {
    expect(host.control.errors).toEqual({ paisRequerido: true });
  });

  it('si falla la carga de paises muestra el aviso y Reintentar vuelve a pedir', () => {
    const f2 = TestBed.createComponent(HostComponent);
    f2.detectChanges();
    http.expectOne('/api/catalogos/paises/').flush('x', { status: 500, statusText: 'Error' });
    f2.detectChanges();
    const e2 = f2.nativeElement as HTMLElement;
    expect(e2.textContent).toContain('No se pudo cargar la lista.');
    (Array.from(e2.querySelectorAll('button')).find((b) => b.textContent!.includes('Reintentar')) as HTMLButtonElement).click();
    http.expectOne('/api/catalogos/paises/').flush(PAISES);
    f2.detectChanges();
    expect(e2.textContent).not.toContain('No se pudo cargar la lista.');
    expect(e2.querySelectorAll('select[name="pais"] option').length).toBe(4);
  });

  it('si falla la carga de estados muestra el aviso y Reintentar vuelve a pedir', () => {
    elegir('pais', 1);
    http.expectOne('/api/catalogos/estados/').flush('x', { status: 500, statusText: 'Error' });
    fixture.detectChanges();
    expect(el.textContent).toContain('No se pudo cargar la lista.');
    (Array.from(el.querySelectorAll('button')).find((b) => b.textContent!.includes('Reintentar')) as HTMLButtonElement).click();
    http.expectOne('/api/catalogos/estados/').flush([{ id: 10, nombre: 'Nuevo León' }]);
    fixture.detectChanges();
    expect(el.textContent).not.toContain('No se pudo cargar la lista.');
  });

  it('setDisabledState deshabilita los selects', () => {
    host.control.disable();
    fixture.detectChanges();
    expect((el.querySelector('select[name="pais"]') as HTMLSelectElement).disabled).toBe(true);
  });
});
