import { ChangeDetectionStrategy, Component } from '@angular/core';
import { IconoComponent } from '../shared/icono/icono.component';

/** Recomendaciones de convivencia dentro del auditorio (registro general y especial). */
@Component({
  selector: 'app-reglas-auditorio',
  imports: [IconoComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="reglas" aria-labelledby="reglas-titulo">
      <h2 id="reglas-titulo"><app-icono nombre="info" [tamano]="18" /> Dentro del auditorio</h2>
      <p>Es un lugar de paz para meditar y estudiar, y de respeto para nuestros hermanos. Te pedimos de favor:</p>
      <ul>
        <li>Respetar el asiento que se te asignó.</li>
        <li>Vestir de manera adecuada y respetuosa.</li>
        <li>Evitar palabras altisonantes.</li>
        <li>Poner tu teléfono en modo silencio y no hacer llamadas.</li>
        <li>Evitar platicar en voz alta.</li>
        <li>No entrar con termos de aluminio ni recipientes de vidrio.</li>
        <li>Llegar con tiempo y mantener limpio tu lugar.</li>
      </ul>
      <p class="reglas-gracias">Gracias por ayudarnos a cuidar este espacio.</p>
    </section>
  `,
  styles: `
    .reglas {
      background: var(--fondo);
      border: 1px solid var(--gris-borde);
      border-left: 4px solid var(--marca);
      border-radius: var(--radio-tarjeta);
      padding: 16px 18px;
      margin-bottom: var(--e-3);
      font-size: 0.9rem;
      line-height: 1.55;
    }
    h2 { display: flex; align-items: center; gap: var(--e-2); font-size: 1rem; margin: 0 0 8px; }
    h2 app-icono { color: var(--marca); }
    p { margin: 0 0 8px; }
    ul { margin: 0 0 10px; padding-left: 20px; }
    li { margin-bottom: 4px; }
    .reglas-gracias { margin: 0; color: var(--gris-texto); font-style: italic; }
  `,
})
export class ReglasAuditorioComponent {}
