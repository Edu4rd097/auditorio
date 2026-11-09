import { Component, inject, signal } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { ApiService } from '../../core/api.service';
import { RegistroGeneralEntrada, RespuestaRegistro } from '../../core/modelos';
import { ModalConfirmacionComponent } from '../../shared/modal-confirmacion/modal-confirmacion.component';
import { ProcedenciaComponent, ValorProcedencia } from '../../shared/procedencia/procedencia.component';
import { MENSAJE_SIN_CONEXION, textoRequerido, traducirError } from '../errores-registro';

const CAMPOS = ['nombres', 'apellido_paterno', 'apellido_materno', 'pais', 'estado', 'municipio'];

@Component({
  selector: 'app-registro-general',
  imports: [ReactiveFormsModule, ProcedenciaComponent, ModalConfirmacionComponent],
  template: `
    <div class="formulario">
      <h1>Registro general</h1>
      <p class="pista">Todos los campos son obligatorios. Tu asiento se asigna automáticamente.</p>

      @if (alerta()) {
        <div class="alerta" role="alert">{{ alerta() }}</div>
      }

      <form [formGroup]="form" (ngSubmit)="enviar()" novalidate>
        @for (c of campos; track c.nombre) {
          <div class="campo">
            <label [for]="c.nombre">{{ c.etiqueta }}</label>
            <input
              [id]="c.nombre"
              [formControlName]="c.nombre"
              type="text"
              autocomplete="off"
              [attr.aria-describedby]="mensaje(c.nombre) ? 'error-' + c.nombre : null"
            />
            @if (mensaje(c.nombre); as m) {
              <div class="error" [id]="'error-' + c.nombre">{{ m }}</div>
            }
          </div>
        }

        <app-procedencia formControlName="procedencia" nivel="municipio" [errores]="erroresServidor()" />
        @if (form.controls.procedencia.touched && form.controls.procedencia.errors) {
          <div class="error">Completa tu lugar de procedencia.</div>
        }

        <button type="submit" [disabled]="enviando()">
          {{ enviando() ? 'Enviando...' : 'Registrarme' }}
        </button>
      </form>
    </div>

    @if (respuesta(); as r) {
      <app-modal-confirmacion [respuesta]="r" (cerrar)="cerrarModal()" />
    }
  `,
})
export class RegistroGeneralComponent {
  private readonly api = inject(ApiService);

  protected readonly campos = [
    { nombre: 'nombres', etiqueta: 'Nombre(s)' },
    { nombre: 'apellido_paterno', etiqueta: 'Apellido paterno' },
    { nombre: 'apellido_materno', etiqueta: 'Apellido materno' },
  ] as const;

  readonly form = new FormGroup({
    nombres: new FormControl('', { nonNullable: true, validators: [textoRequerido(120)] }),
    apellido_paterno: new FormControl('', { nonNullable: true, validators: [textoRequerido(120)] }),
    apellido_materno: new FormControl('', { nonNullable: true, validators: [textoRequerido(120)] }),
    procedencia: new FormControl<ValorProcedencia>({ pais: null }, { nonNullable: true }),
  });

  protected readonly enviando = signal(false);
  protected readonly alerta = signal('');
  protected readonly respuesta = signal<RespuestaRegistro | null>(null);
  protected readonly erroresServidor = signal<Record<string, string>>({});

  protected mensaje(nombre: string): string {
    const servidor = this.erroresServidor()[nombre];
    if (servidor) return servidor;
    const c = this.form.get(nombre);
    if (!c || !c.touched || !c.errors) return '';
    return c.errors['maxlength'] ? 'Máximo 120 caracteres.' : 'Este campo es obligatorio.';
  }

  protected enviar(): void {
    if (this.enviando()) return;
    this.alerta.set('');
    this.erroresServidor.set({});
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      this.alerta.set(MENSAJE_SIN_CONEXION);
      return;
    }
    const v = this.form.getRawValue();
    const datos: RegistroGeneralEntrada = {
      nombres: v.nombres.trim(),
      apellido_paterno: v.apellido_paterno.trim(),
      apellido_materno: v.apellido_materno.trim(),
      pais: v.procedencia.pais as number,
    };
    if (v.procedencia.estado != null && v.procedencia.municipio != null) {
      datos.estado = v.procedencia.estado;
      datos.municipio = v.procedencia.municipio;
    }
    this.enviando.set(true);
    this.api.registrarGeneral(datos).subscribe({
      next: (r) => {
        this.enviando.set(false);
        this.respuesta.set(r);
      },
      error: (err) => {
        this.enviando.set(false);
        const t = traducirError(err, CAMPOS);
        this.erroresServidor.set(t.campos);
        this.alerta.set(t.alerta);
      },
    });
  }

  protected cerrarModal(): void {
    this.respuesta.set(null);
    this.alerta.set('');
    this.erroresServidor.set({});
    this.form.reset({
      nombres: '',
      apellido_paterno: '',
      apellido_materno: '',
      procedencia: { pais: null },
    });
  }
}
