import { HttpErrorResponse } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ApiService, ParamsPulseras } from '../../core/api.service';

@Component({
  selector: 'app-pulseras',
  imports: [FormsModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <h1>Pulseras</h1>
    <form class="tarjeta formulario" (ngSubmit)="descargar()">
      <div class="campo">
        <label for="tipo-pulseras">Tipo</label>
        <select id="tipo-pulseras" name="tipo" [ngModel]="tipo()" (ngModelChange)="tipo.set($event)">
          <option value="todos">Todos</option>
          <option value="general">General</option>
          <option value="especial">Especial</option>
        </select>
      </div>
      <div class="campo">
        <label for="folios-pulseras">Folios (opcional, separados por coma o salto de línea)</label>
        <textarea id="folios-pulseras" name="folios" rows="4" [ngModel]="folios()" (ngModelChange)="folios.set($event)"></textarea>
      </div>
      @if (error()) {
        <p class="alerta" role="alert">{{ error() }}</p>
      }
      <button type="submit" [disabled]="descargando()">
        {{ descargando() ? 'Generando...' : 'Descargar PDF' }}
      </button>
    </form>
  `,
})
export class PulserasComponent {
  private readonly api = inject(ApiService);

  readonly tipo = signal<'todos' | 'general' | 'especial'>('todos');
  readonly folios = signal('');
  readonly error = signal('');
  readonly descargando = signal(false);

  descargar(): void {
    const folios = this.folios()
      .split(/[,\n]/)
      .map((f) => f.trim())
      .filter(Boolean);
    const params: ParamsPulseras = { tipo: this.tipo(), folios };
    this.error.set('');
    this.descargando.set(true);
    this.api.pulserasPdf(params).subscribe({
      next: (blob) => {
        this.descargando.set(false);
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = 'pulseras.pdf';
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
      },
      error: (e: unknown) => {
        this.descargando.set(false);
        this.error.set(
          e instanceof HttpErrorResponse && e.status === 404
            ? 'No hay registros para generar pulseras.'
            : 'No se pudo generar el PDF.',
        );
      },
    });
  }
}
