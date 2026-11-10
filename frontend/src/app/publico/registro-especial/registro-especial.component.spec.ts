import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { RegistroEspecialComponent } from './registro-especial.component';

describe('RegistroEspecialComponent', () => {
  let http: HttpTestingController;
  let fixture: ReturnType<typeof TestBed.createComponent<RegistroEspecialComponent>>;
  let comp: RegistroEspecialComponent;
  let el: HTMLElement;

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [RegistroEspecialComponent],
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    });
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(RegistroEspecialComponent);
    comp = fixture.componentInstance;
    el = fixture.nativeElement;
    fixture.detectChanges();
    http.expectOne('/api/catalogos/paises/').flush([
      { id: 1, nombre: 'México', iso2: 'MX' },
      { id: 3, nombre: 'Brasil', iso2: 'BR' },
    ]);
    fixture.detectChanges();
  });

  function elegir(nombre: string, id: number) {
    const sel = el.querySelector(`select[name="${nombre}"]`) as HTMLSelectElement;
    sel.value = String(id);
    sel.dispatchEvent(new Event('change'));
    fixture.detectChanges();
  }

  it('omite estado para otro pais en el cuerpo de la peticion', () => {
    comp.form.patchValue({ nombre_completo: 'Luis Gomez', correo: 'luis@example.com', telefono: '+52 81 1234 5678' });
    elegir('pais', 3);
    (el.querySelector('form') as HTMLFormElement).dispatchEvent(new Event('submit'));
    const req = http.expectOne('/api/registros/especial/');
    expect(req.request.body).toEqual({ nombre_completo: 'Luis Gomez', correo: 'luis@example.com', telefono: '+52 81 1234 5678', pais: 3 });
  });

  it('con Mexico envia estado y no pide municipio', () => {
    comp.form.patchValue({ nombre_completo: 'Luis Gomez', correo: 'luis@example.com', telefono: '+52 81 1234 5678' });
    elegir('pais', 1);
    http.expectOne('/api/catalogos/estados/').flush([{ id: 10, nombre: 'Nuevo León' }]);
    fixture.detectChanges();
    elegir('estado', 10);
    expect(comp.form.valid).toBe(true);
    (el.querySelector('form') as HTMLFormElement).dispatchEvent(new Event('submit'));
    const req = http.expectOne('/api/registros/especial/');
    expect(req.request.body).toEqual({
      nombre_completo: 'Luis Gomez',
      correo: 'luis@example.com',
      telefono: '+52 81 1234 5678',
      pais: 1,
      estado: 10,
    });
  });

  it('un telefono invalido bloquea el envio y muestra el mensaje', () => {
    comp.form.patchValue({ nombre_completo: 'Luis Gomez', correo: 'luis@example.com', telefono: '123' });
    elegir('pais', 3);
    (el.querySelector('form') as HTMLFormElement).dispatchEvent(new Event('submit'));
    fixture.detectChanges();
    http.expectNone('/api/registros/especial/');
    expect(el.querySelector('#error-telefono')!.textContent).toContain(
      'Escribe un teléfono válido (10 dígitos o formato internacional con +).',
    );
  });

  it('un 400 del campo telefono se muestra bajo el campo', () => {
    comp.form.patchValue({ nombre_completo: 'Luis Gomez', correo: 'luis@example.com', telefono: '8112345678' });
    elegir('pais', 3);
    (el.querySelector('form') as HTMLFormElement).dispatchEvent(new Event('submit'));
    http.expectOne('/api/registros/especial/').flush({ telefono: ['Telefono no valido.'] }, { status: 400, statusText: 'Bad Request' });
    fixture.detectChanges();
    expect(el.querySelector('#error-telefono')!.textContent).toContain('Telefono no valido.');
  });

  it('el correo con espacios al final es valido y se envia recortado', () => {
    comp.form.patchValue({ nombre_completo: 'Luis Gomez', correo: 'luis@example.com  ', telefono: '8112345678' });
    elegir('pais', 3);
    expect(comp.form.valid).toBe(true);
    (el.querySelector('form') as HTMLFormElement).dispatchEvent(new Event('submit'));
    expect(http.expectOne('/api/registros/especial/').request.body.correo).toBe('luis@example.com');
  });
});
