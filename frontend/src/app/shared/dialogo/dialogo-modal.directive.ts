import { AfterViewInit, Directive, ElementRef, HostListener, inject, output } from '@angular/core';

const FOCALIZABLES = 'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

/**
 * Comportamiento común de una ventana modal: foco inicial en el cuadro, foco atrapado con Tab
 * y cierre con Escape (emite `cerrarDialogo`). Quien la abre decide a dónde vuelve el foco.
 */
@Directive({
  selector: '[appDialogoModal]',
})
export class DialogoModalDirective implements AfterViewInit {
  private readonly el = inject<ElementRef<HTMLElement>>(ElementRef);
  readonly cerrarDialogo = output<void>();

  ngAfterViewInit(): void {
    this.el.nativeElement.focus();
  }

  @HostListener('document:keydown.escape')
  protected alEscape(): void {
    this.cerrarDialogo.emit();
  }

  @HostListener('document:keydown', ['$event'])
  protected alTab(e: KeyboardEvent): void {
    if (e.key !== 'Tab') return;
    const dialogo = this.el.nativeElement;
    const f = Array.from(dialogo.querySelectorAll<HTMLElement>(FOCALIZABLES));
    if (!f.length) {
      e.preventDefault();
      return;
    }
    const primero = f[0];
    const ultimo = f[f.length - 1];
    const activo = document.activeElement;
    if (!dialogo.contains(activo) || activo === dialogo) {
      e.preventDefault();
      (e.shiftKey ? ultimo : primero).focus();
    } else if (e.shiftKey && activo === primero) {
      e.preventDefault();
      ultimo.focus();
    } else if (!e.shiftKey && activo === ultimo) {
      e.preventDefault();
      primero.focus();
    }
  }
}
