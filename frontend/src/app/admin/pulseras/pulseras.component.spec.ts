import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { PulserasComponent } from './pulseras.component';

describe('PulserasComponent', () => {
  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('revoca la URL del objeto un segundo despues de la descarga', async () => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    const http = TestBed.inject(HttpTestingController);
    const fixture = TestBed.createComponent(PulserasComponent);
    vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:x');
    const revocar = vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => undefined);
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => undefined);
    vi.useFakeTimers();
    fixture.componentInstance.descargar();
    http.expectOne((r) => r.url.startsWith('/api/admin/pulseras.pdf')).flush(new Blob(['x']));
    expect(revocar).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1000);
    expect(revocar).toHaveBeenCalledWith('blob:x');
  });
});
