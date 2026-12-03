import { MENSAJE_TELEFONO } from '../errores-registro';
import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { RegistroVehiculoComponent } from './registro-vehiculo.component';

describe('RegistroVehiculoComponent', () => {
  let http: HttpTestingController;
  let fixture: ReturnType<typeof TestBed.createComponent<RegistroVehiculoComponent>>;
  let comp: RegistroVehiculoComponent;
  let el: HTMLElement;

  beforeEach(() => {
    URL.createObjectURL = vi.fn(() => 'blob:previa');
    URL.revokeObjectURL = vi.fn();
    TestBed.configureTestingModule({
      imports: [RegistroVehiculoComponent],
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(RegistroVehiculoComponent);
    comp = fixture.componentInstance;
    el = fixture.nativeElement;
    fixture.detectChanges();
  });

  function llenar() {
    comp.form.patchValue({
      propietario: 'Juan Lopez',
      marca: 'Nissan',
      modelo: 'Versa',
      anio: 2020,
      placas: 'abc123',
      telefono: '8112345678',
    });
  }

  function elegirArchivo(tipo: string, bytes: number) {
    const input = el.querySelector('input[type="file"]') as HTMLInputElement;
    const archivo = new File(['x'], 'foto.img', { type: tipo });
    Object.defineProperty(archivo, 'size', { value: bytes });
    Object.defineProperty(input, 'files', { value: [archivo], configurable: true });
    input.dispatchEvent(new Event('change'));
    fixture.detectChanges();
    return archivo;
  }

  function enviar() {
    (el.querySelector('form') as HTMLFormElement).dispatchEvent(new Event('submit'));
    fixture.detectChanges();
  }

  it('una foto de mas de 5 MB bloquea el envio', () => {
    llenar();
    elegirArchivo('image/jpeg', 5 * 1024 * 1024 + 1);
    enviar();
    http.expectNone('/api/vehiculos/');
    expect(el.textContent).toContain('La foto debe ser JPG, PNG o WEBP de máximo 5 MB.');
  });

  it('el telefono usa la misma validacion y mensaje que el servidor', () => {
    for (const t of ['8112345678', '528112345678', '+12025550123', '(81) 1234-5678']) {
      comp.form.patchValue({ telefono: t });
      expect(comp.form.controls.telefono.valid, t).toBe(true);
    }
    for (const t of ['12345678', '1234567', '']) {
      comp.form.patchValue({ telefono: t });
      expect(comp.form.controls.telefono.valid, t).toBe(false);
    }
    comp.form.controls.telefono.setValue('12345678');
    comp.form.controls.telefono.markAsTouched();
    fixture.detectChanges();
    expect(el.textContent).toContain(MENSAJE_TELEFONO);
  });

  it('un archivo que no es imagen bloquea el envio', () => {
    llenar();
    elegirArchivo('application/pdf', 1000);
    enviar();
    http.expectNone('/api/vehiculos/');
    expect(el.textContent).toContain('La foto debe ser JPG, PNG o WEBP de máximo 5 MB.');
  });

  it('envia multipart con los 7 campos y muestra la confirmacion', () => {
    llenar();
    const archivo = elegirArchivo('image/png', 1000);
    expect(el.querySelector('img.previa')).not.toBeNull();
    enviar();
    const req = http.expectOne('/api/vehiculos/');
    const body = req.request.body as FormData;
    expect(body instanceof FormData).toBe(true);
    for (const k of ['propietario', 'marca', 'modelo', 'anio', 'placas', 'foto', 'telefono']) {
      expect(body.has(k)).toBe(true);
    }
    expect(body.get('placas')).toBe('ABC123');
    expect(body.get('anio')).toBe('2020');
    expect(body.get('foto')).toBeTruthy();
    expect(archivo).toBeTruthy();
    req.flush({ placas: 'ABC123', propietario: 'Juan Lopez' }, { status: 201, statusText: 'Created' });
    fixture.detectChanges();
    expect(el.textContent).toContain('Vehículo registrado');
    expect(el.textContent).toContain('ABC123');
    expect(el.textContent).toContain('Juan Lopez');
    (Array.from(el.querySelectorAll('button')).find((b) => b.textContent?.includes('Registrar otro')) as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(el.querySelector('form')).not.toBeNull();
    expect(comp.form.value.propietario).toBe('');
  });

  it('un 409 muestra el detalle', () => {
    llenar();
    elegirArchivo('image/webp', 1000);
    enviar();
    http
      .expectOne('/api/vehiculos/')
      .flush({ codigo: 'duplicado', detalle: 'Estas placas ya están registradas.' }, { status: 409, statusText: 'Conflict' });
    fixture.detectChanges();
    expect(el.querySelector('.alerta')?.textContent).toContain('Estas placas ya están registradas.');
  });

  it('un 400 muestra el error bajo el campo y status 0 avisa sin conexion', () => {
    llenar();
    elegirArchivo('image/webp', 1000);
    enviar();
    http.expectOne('/api/vehiculos/').flush({ placas: ['Placas no válidas.'] }, { status: 400, statusText: 'Bad Request' });
    fixture.detectChanges();
    expect(el.textContent).toContain('Placas no válidas.');
    enviar();
    http.expectOne('/api/vehiculos/').error(new ProgressEvent('error'), { status: 0 });
    fixture.detectChanges();
    expect(el.querySelector('.alerta')?.textContent).toContain('Sin conexión. Tu registro no se guardó.');
  });

  describe('aviso de estacionamiento', () => {
    it('saluda y pide respetar las cocheras de los vecinos, siempre visible', () => {
      expect(el.querySelector('.bienvenida')?.textContent).toContain('Dios te bendiga');
      const aviso = el.querySelector('section.aviso') as HTMLElement;
      expect(aviso.querySelector('h2')?.textContent).toContain('Cuidemos a nuestros vecinos');
      expect(aviso.textContent).toContain('respetar las cocheras y los espacios de los vecinos');
      expect(aviso.textContent).toContain('imagen del Dr. José Benjamin Perez y de nuestra congregación');
    });

    it('cita los articulos del reglamento y muestra la captura con texto alternativo', () => {
      const t = el.querySelector('section.aviso')?.textContent ?? '';
      expect(t).toContain('art. 79');
      expect(t).toContain('art. 81, fr. XX');
      const img = el.querySelector('.aviso-captura img') as HTMLImageElement;
      expect(img.getAttribute('src')).toBe('/docs/reglamento-art81.png');
      expect(img.alt).toContain('artículo 81');
    });

    it('enlaza al reglamento oficial del municipio en nueva pestana', () => {
      const enlaces = Array.from(el.querySelectorAll('.aviso-enlaces a')) as HTMLAnchorElement[];
      expect(enlaces.length).toBe(2);
      for (const a of enlaces) {
        expect(a.href).toContain('https://apodaca.gob.mx/');
        expect(a.target).toBe('_blank');
        expect(a.rel).toContain('noopener');
      }
    });
  });
});
