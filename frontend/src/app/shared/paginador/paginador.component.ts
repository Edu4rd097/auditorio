import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { IconoComponent } from '../icono/icono.component';

@Component({
  selector: 'app-paginador',
  imports: [IconoComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <nav class="paginador" aria-label="Paginación">
      <button type="button" class="secundario" [disabled]="pagina() <= 1" (click)="cambia.emit(pagina() - 1)">
        <app-icono nombre="chevron-left" [tamano]="18" />
        Anterior
      </button>
      <span>Página {{ pagina() }} de {{ paginas() }}</span>
      <button type="button" class="secundario" [disabled]="pagina() >= paginas()" (click)="cambia.emit(pagina() + 1)">
        Siguiente
        <app-icono nombre="chevron-right" [tamano]="18" />
      </button>
    </nav>
  `,
  styles: `
    .paginador { display: flex; align-items: center; justify-content: center; gap: var(--e-3); margin-top: var(--e-3); font-size: 0.9rem; color: var(--gris-texto); }
  `,
})
export class PaginadorComponent {
  readonly pagina = input.required<number>();
  readonly total = input.required<number>();
  readonly tamano = input.required<number>();
  readonly cambia = output<number>();
  readonly paginas = computed(() => Math.max(1, Math.ceil(this.total() / this.tamano())));
}
