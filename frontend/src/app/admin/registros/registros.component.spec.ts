import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { Permiso } from '../../core/modelos';
import { AuthService } from '../../core/auth.service';
import { RegistrosComponent } from './registros.component';

describe('RegistrosComponent', () => {
  async function montar(permisos: Permiso[]) {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])] });
    TestBed.inject(AuthService).yo.set({ usuario: 'u', rol: 'r', permisos });
    const fixture = TestBed.createComponent(RegistrosComponent);
    const http = TestBed.inject(HttpTestingController);
    await fixture.whenStable();
    http.expectOne('/api/admin/registros/generales/?pagina=1').flush({
      count: 1,
      next: null,
      previous: null,
      results: [
        {
          id: 1,
          nombre_completo: 'Ana Gomez',
          asiento: 'P136',
          folio: 'F1',
          pais: 'México',
          estado: 'NL',
          telefono: '+528112345678',
          creado: '2026-01-01T15:30:00',
        },
      ],
    });
    await fixture.whenStable();
    return fixture.nativeElement as HTMLElement;
  }

  it('muestra la fecha con formato dd/MM/yyyy HH:mm', async () => {
    const el = await montar(['ver_asistentes']);
    expect(el.textContent).toContain('01/01/2026 15:30');
  });

  it('muestra el telefono como enlace tel: y no hay columna Municipio', async () => {
    const el = await montar(['ver_asistentes']);
    const a = el.querySelector('a[href^="tel:"]') as HTMLAnchorElement;
    expect(a.getAttribute('href')).toBe('tel:+528112345678');
    expect(a.textContent).toContain('+528112345678');
    const encabezados = Array.from(el.querySelectorAll('th')).map((t) => t.textContent!.trim());
    expect(encabezados).toContain('Teléfono');
    expect(encabezados).not.toContain('Municipio');
  });

  it('el dialogo de enlace toma el foco, cierra con Escape y devuelve el foco', async () => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])] });
    TestBed.inject(AuthService).yo.set({ usuario: 'u', rol: 'r', permisos: ['ver_asistentes', 'gestionar_asistentes'] });
    const fixture = TestBed.createComponent(RegistrosComponent);
    document.body.appendChild(fixture.nativeElement);
    const http = TestBed.inject(HttpTestingController);
    await fixture.whenStable();
    http.expectOne('/api/admin/registros/generales/?pagina=1').flush({
      count: 1, next: null, previous: null,
      results: [{ id: 1, nombre_completo: 'Ana', asiento: 'P1', folio: 'F1', pais: 'MX', estado: null, telefono: '+528112345678', creado: '2026-01-01T10:00:00' }],
    });
    await fixture.whenStable();
    const el = fixture.nativeElement as HTMLElement;
    const boton = el.querySelector('td button') as HTMLButtonElement;
    boton.focus();
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    boton.click();
    http.expectOne('/api/admin/registros/general/1/reemitir-enlace/').flush({ token: 't', url_privada: 'http://x/t' });
    await fixture.whenStable();
    const dialogo = el.querySelector('[role="dialog"]') as HTMLElement;
    expect(document.activeElement).toBe(dialogo);
    const botones = dialogo.querySelectorAll('button');
    botones[botones.length - 1].focus();
    const tab = new KeyboardEvent('keydown', { key: 'Tab', bubbles: true, cancelable: true });
    document.dispatchEvent(tab);
    expect(tab.defaultPrevented).toBe(true);
    expect(document.activeElement).toBe(dialogo.querySelector('input'));
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    await fixture.whenStable();
    expect(el.querySelector('[role="dialog"]')).toBeNull();
    expect(document.activeElement).toBe(boton);
    fixture.nativeElement.remove();
  });

  it('oculta Reemitir enlace sin gestionar_asistentes', async () => {
    const el = await montar(['ver_asistentes']);
    expect(el.textContent).toContain('Ana Gomez');
    expect(el.textContent).not.toContain('Reemitir enlace');
  });

  it('muestra Reemitir enlace con gestionar_asistentes', async () => {
    const el = await montar(['ver_asistentes', 'gestionar_asistentes']);
    expect(el.textContent).toContain('Reemitir enlace');
  });

  it('el asiento enlaza al mapa y la columna de vehiculo muestra sus placas', async () => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])] });
    TestBed.inject(AuthService).yo.set({ usuario: 'u', rol: 'r', permisos: ['ver_asistentes', 'ver_vehiculos'] });
    const fixture = TestBed.createComponent(RegistrosComponent);
    const http = TestBed.inject(HttpTestingController);
    await fixture.whenStable();
    http.expectOne('/api/admin/registros/generales/?pagina=1').flush({
      count: 1, next: null, previous: null,
      results: [{ id: 1, nombre_completo: 'Ana Gomez', asiento: 'P136', asiento_numero: 136, folio: 'F1', pais: 'México',
        estado: 'NL', telefono: '+528112345678', creado: '2026-01-01T15:30:00',
        vehiculos: [{ id: 9, placas: 'ABC1234', marca: 'Nissan', modelo: 'Versa', anio: 2020 }] }],
    });
    await fixture.whenStable();
    const el = fixture.nativeElement as HTMLElement;
    const enlace = el.querySelector('a.enlace-asiento') as HTMLAnchorElement;
    expect(enlace.getAttribute('href')).toBe('/admin/mapa?asiento=136');
    expect(enlace.textContent).toContain('P136');
    const vehiculo = el.querySelector('a.enlace-vehiculo') as HTMLAnchorElement;
    expect(vehiculo.getAttribute('href')).toBe('/admin/vehiculos?q=ABC1234');
    expect(el.querySelector('thead')?.textContent).toContain('Vehículo');
  });

  it('sin permiso de vehiculos no aparece la columna Vehiculo', async () => {
    const el = await montar(['ver_asistentes']);
    expect(el.querySelector('thead')?.textContent).not.toContain('Vehículo');
  });
});
