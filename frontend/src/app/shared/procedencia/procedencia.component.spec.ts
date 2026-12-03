import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ProcedenciaComponent, ValorProcedencia } from './procedencia.component';

@Component({
  imports: [ReactiveFormsModule, ProcedenciaComponent],
  template: `<app-procedencia [formControl]="control" />`,
})
class HostComponent {
  control = new FormControl<ValorProcedencia>({ pais: null });
}

const ESTADOS = [{ id: 10, nombre: 'Nuevo León' }, { id: 11, nombre: 'Coahuila' }];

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
    http.expectOne('/api/catalogos/estados/').flush(ESTADOS);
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

  it('no tiene buscador de pais ni selector de municipio', () => {
    expect(el.querySelector('input')).toBeNull();
    expect(el.querySelector('input[type="search"]')).toBeNull();
    elegir('estado', 10);
    expect(el.querySelector('select[name="municipio"]')).toBeNull();
    http.expectNone('/api/catalogos/estados/10/municipios/');
  });

  it('empieza con Mexico elegido y el estado visible desde el inicio', () => {
    const pais = el.querySelector('select[name="pais"]') as HTMLSelectElement;
    const estado = el.querySelector('select[name="estado"]') as HTMLSelectElement;
    expect(pais.selectedOptions[0].textContent!.trim()).toBe('México');
    expect(estado).not.toBeNull();
    expect(estado.disabled).toBe(false);
    expect(Array.from(estado.options).map((o) => o.textContent!.trim())).toEqual(['Selecciona un estado', 'Coahuila', 'Nuevo León']);
    expect(host.control.value).toEqual({ pais: 1, estado: null });
  });

  it('con Mexico es invalido sin estado', () => {
    expect(host.control.errors).toEqual({ estadoRequerido: true });
  });

  it('el estado sigue visible con otro pais, pero desactivado y limpio', () => {
    elegir('estado', 10);
    expect(host.control.value).toEqual({ pais: 1, estado: 10 });
    expect(host.control.valid).toBe(true);

    elegir('pais', 3);
    const estado = el.querySelector('select[name="estado"]') as HTMLSelectElement;
    expect(estado).not.toBeNull();
    expect(estado.disabled).toBe(true);
    expect(estado.selectedOptions[0].textContent!.trim()).toBe('No aplica fuera de México');
    expect(host.control.value).toEqual({ pais: 3, estado: null });
    expect(host.control.valid).toBe(true);
  });

  it('al limpiar el formulario vuelve a quedar Mexico', async () => {
    elegir('pais', 3);
    host.control.reset({ pais: null });
    await Promise.resolve();
    fixture.detectChanges();
    expect(host.control.value).toEqual({ pais: 1, estado: null });
  });

  it('sin pais es invalido con paisRequerido', () => {
    elegir('pais', 0);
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
    http.expectOne('/api/catalogos/estados/').flush(ESTADOS);
    f2.detectChanges();
    expect(e2.textContent).not.toContain('No se pudo cargar la lista.');
    expect(e2.querySelectorAll('select[name="pais"] option').length).toBe(4);
  });

  it('si falla la carga de estados muestra el aviso y Reintentar vuelve a pedir', () => {
    const f2 = TestBed.createComponent(HostComponent);
    f2.detectChanges();
    http.expectOne('/api/catalogos/paises/').flush(PAISES);
    http.expectOne('/api/catalogos/estados/').flush('x', { status: 500, statusText: 'Error' });
    f2.detectChanges();
    const e2 = f2.nativeElement as HTMLElement;
    expect(e2.textContent).toContain('No se pudo cargar la lista.');
    (Array.from(e2.querySelectorAll('button')).find((b) => b.textContent!.includes('Reintentar')) as HTMLButtonElement).click();
    http.expectOne('/api/catalogos/estados/').flush(ESTADOS);
    f2.detectChanges();
    expect(e2.textContent).not.toContain('No se pudo cargar la lista.');
  });

  it('setDisabledState deshabilita los selects', () => {
    host.control.disable();
    fixture.detectChanges();
    expect((el.querySelector('select[name="pais"]') as HTMLSelectElement).disabled).toBe(true);
  });
});
