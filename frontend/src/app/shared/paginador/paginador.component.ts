import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';

@Component({
  selector: 'app-paginador',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <nav class="paginador" aria-label="Paginación">
      <button type="button" class="secundario" [disabled]="pagina() <= 1" (click)="cambia.emit(pagina() - 1)">
        Anterior
      </button>
      <span>Página {{ pagina() }} de {{ paginas() }}</span>
      <button type="button" class="secundario" [disabled]="pagina() >= paginas()" (click)="cambia.emit(pagina() + 1)">
        Siguiente
      </button>
    </nav>
  `,
  styles: `
    .paginador { display: flex; align-items: center; justify-content: center; gap: 16px; margin-top: 16px; font-size: 0.9rem; }
  `,
})
export class PaginadorComponent {
  readonly pagina = input.required<number>();
  readonly total = input.required<number>();
  readonly tamano = input.required<number>();
  readonly cambia = output<number>();
  readonly paginas = computed(() => Math.max(1, Math.ceil(this.total() / this.tamano())));
}
