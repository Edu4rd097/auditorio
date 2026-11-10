import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { BitacoraComponent } from './bitacora.component';

function pagina(objeto: string) {
  return {
    count: 100, next: null, previous: null,
    results: [{ id: 1, usuario: null, accion: 'a', objeto, ip: null, detalle: null, fecha: '2026-01-01T15:30:00' }],
  };
}

describe('BitacoraComponent', () => {
  it('una respuesta lenta de una pagina anterior no pisa la pagina actual', async () => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    const http = TestBed.inject(HttpTestingController);
    const fixture = TestBed.createComponent(BitacoraComponent);
    await fixture.whenStable();
    http.expectOne('/api/admin/auditoria/?page=1').flush(pagina('uno'));
    fixture.componentInstance.cargar(2);
    fixture.componentInstance.cargar(1);
    const reqs = http.match((r) => r.url.startsWith('/api/admin/auditoria/'));
    expect(reqs.length).toBe(2);
    reqs[1].flush(pagina('final'));
    expect(reqs[0].cancelled).toBe(true);
    await fixture.whenStable();
    expect(fixture.componentInstance.datos()?.results[0].objeto).toBe('final');
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('01/01/2026 15:30');
  });
});
