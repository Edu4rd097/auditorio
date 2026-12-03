import { MENSAJE_TELEFONO } from '../errores-registro';
import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { RegistroGeneralComponent } from './registro-general.component';

const RESPUESTA = {
  folio: 'F-1',
  nombre_completo: 'Ana Perez Ruiz',
  tipo: 'GENERAL',
  asiento: { etiqueta: 'P200', numero: 200, fila: 5, bloque: 'B', posicion: 3 },
  token: 'tok',
  url_privada: 'http://x/mi-asiento/tok',
};

describe('RegistroGeneralComponent', () => {
  let http: HttpTestingController;
  let fixture: ReturnType<typeof TestBed.createComponent<RegistroGeneralComponent>>;
  let comp: RegistroGeneralComponent;
  let el: HTMLElement;

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [RegistroGeneralComponent],
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    });
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(RegistroGeneralComponent);
    comp = fixture.componentInstance;
    el = fixture.nativeElement;
    fixture.detectChanges();
    http.expectOne('/api/catalogos/paises/').flush([
      { id: 1, nombre: 'México', iso2: 'MX' },
      { id: 3, nombre: 'Brasil', iso2: 'BR' },
    ]);
    fixture.detectChanges();
  });

  function llenarNombres() {
    comp.form.patchValue({ nombres: 'Ana', apellido_paterno: 'Perez', apellido_materno: 'Ruiz', telefono: '81 1234 5678' });
  }

  function elegir(nombre: string, id: number) {
    const sel = el.querySelector(`select[name="${nombre}"]`) as HTMLSelectElement;
    sel.value = String(id);
    sel.dispatchEvent(new Event('change'));
    fixture.detectChanges();
  }

  function completarMexico() {
    llenarNombres();
    elegir('pais', 1);
    http.expectOne('/api/catalogos/estados/').flush([{ id: 10, nombre: 'Nuevo León' }]);
    fixture.detectChanges();
    elegir('estado', 10);
  }

  function enviar() {
    (el.querySelector('form') as HTMLFormElement).dispatchEvent(new Event('submit'));
    fixture.detectChanges();
  }

  it('con Mexico el formulario es valido con pais y estado, sin municipio', () => {
    llenarNombres();
    elegir('pais', 1);
    http.expectOne('/api/catalogos/estados/').flush([{ id: 10, nombre: 'Nuevo León' }]);
    fixture.detectChanges();
    expect(comp.form.invalid).toBe(true);
    elegir('estado', 10);
    expect(comp.form.valid).toBe(true);
    expect(el.querySelector('select[name="municipio"]')).toBeNull();
  });

  it('un telefono invalido bloquea el envio y muestra el mensaje', () => {
    llenarNombres();
    elegir('pais', 3);
    comp.form.patchValue({ telefono: '12ab' });
    enviar();
    http.expectNone('/api/registros/general/');
    expect(el.querySelector('#error-telefono')!.textContent).toContain(
      MENSAJE_TELEFONO,
    );
  });

  it('acepta formatos con espacios, guiones y parentesis', () => {
    for (const t of ['(81) 1234-5678', '+52 81 1234 5678', '81.1234.5678', '8112345678', '528112345678', '+12025550123', '+12345678', '+1234567', '821234567890', '0044 20 7946 0958']) {
      comp.form.patchValue({ telefono: t });
      expect(comp.form.controls.telefono.valid, t).toBe(true);
    }
    for (const t of ['1234567', '12345678', '123456789', '+1234567890123456', '+123456', '+0123456789', '00', '']) {
      comp.form.patchValue({ telefono: t });
      expect(comp.form.controls.telefono.valid, t).toBe(false);
    }
  });

  it('un 400 del campo telefono se muestra bajo el campo', () => {
    llenarNombres();
    elegir('pais', 3);
    enviar();
    http
      .expectOne('/api/registros/general/')
      .flush({ telefono: ['Telefono no valido.'] }, { status: 400, statusText: 'Bad Request' });
    fixture.detectChanges();
    expect(el.querySelector('#error-telefono')!.textContent).toContain('Telefono no valido.');
  });

  it('un error HTTP 0 no abre el modal y muestra sin conexion', () => {
    completarMexico();
    enviar();
    http.expectOne('/api/registros/general/').error(new ProgressEvent('error'), { status: 0 });
    fixture.detectChanges();
    expect(el.querySelector('app-modal-confirmacion')).toBeNull();
    expect(el.querySelector('.alerta')!.textContent).toContain('Sin conexión. Tu registro no se guardó.');
  });

  it('un 409 muestra el detalle y no abre el modal', () => {
    completarMexico();
    enviar();
    http
      .expectOne('/api/registros/general/')
      .flush({ codigo: 'duplicado', detalle: 'Ya existe un registro.' }, { status: 409, statusText: 'Conflict' });
    fixture.detectChanges();
    expect(el.querySelector('.alerta')!.textContent).toContain('Ya existe un registro.');
    expect(el.querySelector('app-modal-confirmacion')).toBeNull();
  });

  it('un 400 muestra el mensaje bajo el campo', () => {
    completarMexico();
    enviar();
    http
      .expectOne('/api/registros/general/')
      .flush({ nombres: ['Nombre invalido.'] }, { status: 400, statusText: 'Bad Request' });
    fixture.detectChanges();
    expect(el.querySelector('#error-nombres')!.textContent).toContain('Nombre invalido.');
  });

  it('un 201 abre el modal y al cerrar reinicia el formulario', () => {
    completarMexico();
    enviar();
    const req = http.expectOne('/api/registros/general/');
    expect(req.request.body).toEqual({
      nombres: 'Ana',
      apellido_paterno: 'Perez',
      apellido_materno: 'Ruiz',
      telefono: '81 1234 5678',
      pais: 1,
      estado: 10,
    });
    req.flush(RESPUESTA, { status: 201, statusText: 'Created' });
    fixture.detectChanges();
    expect(el.querySelector('app-modal-confirmacion')).not.toBeNull();
    expect(el.textContent).toContain('P200');
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    fixture.detectChanges();
    expect(el.querySelector('app-modal-confirmacion')).toBeNull();
    expect(comp.form.value.nombres).toBeFalsy();
  });

  it('con otro pais no envia estado ni municipio', () => {
    llenarNombres();
    elegir('pais', 3);
    enviar();
    const req = http.expectOne('/api/registros/general/');
    expect(req.request.body).toEqual({
      nombres: 'Ana',
      apellido_paterno: 'Perez',
      apellido_materno: 'Ruiz',
      telefono: '81 1234 5678',
      pais: 3,
    });
  });

  it('un 400 sin campos conocidos muestra el aviso generico', () => {
    llenarNombres();
    elegir('pais', 3);
    enviar();
    http.expectOne('/api/registros/general/').flush('malo', { status: 400, statusText: 'Bad Request' });
    fixture.detectChanges();
    expect(el.querySelector('.alerta')!.textContent).toContain('Revisa los datos e intenta de nuevo.');
  });

  it('no reenvia mientras el modal esta abierto', () => {
    llenarNombres();
    elegir('pais', 3);
    enviar();
    http.expectOne('/api/registros/general/').flush(RESPUESTA, { status: 201, statusText: 'Created' });
    fixture.detectChanges();
    enviar();
    http.expectNone('/api/registros/general/');
  });

  it('muestra la bienvenida y pide respetar el lugar asignado', () => {
    const t = el.querySelector('.bienvenida')?.textContent ?? '';
    expect(t).toContain('Dios te bendiga, qué gusto que nos acompañes.');
    expect(t).toContain('respetar');
    expect(t).toContain('se asignará automáticamente');
  });
});
