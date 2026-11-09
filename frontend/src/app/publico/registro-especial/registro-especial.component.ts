import { Component, inject, signal } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { ApiService } from '../../core/api.service';
import { RegistroEspecialEntrada, RespuestaRegistro } from '../../core/modelos';
import { ModalConfirmacionComponent } from '../../shared/modal-confirmacion/modal-confirmacion.component';
import { ProcedenciaComponent, ValorProcedencia } from '../../shared/procedencia/procedencia.component';
import { MENSAJE_SIN_CONEXION, textoRequerido, traducirError } from '../errores-registro';

const CAMPOS = ['nombre_completo', 'correo', 'pais', 'estado'];

@Component({
  selector: 'app-registro-especial',
  imports: [ReactiveFormsModule, ProcedenciaComponent, ModalConfirmacionComponent],
  template: `
    <div class="formulario">
      <h1>Registro especial</h1>
      <p class="pista">Todos los campos son obligatorios. Te enviaremos tu información por correo.</p>

      @if (alerta()) {
        <div class="alerta" role="alert">{{ alerta() }}</div>
      }

      <form [formGroup]="form" (ngSubmit)="enviar()" novalidate>
        <div class="campo">
          <label for="nombre_completo">Nombre completo</label>
          <input
            id="nombre_completo"
            formControlName="nombre_completo"
            type="text"
            autocomplete="off"
            [attr.aria-describedby]="mensaje('nombre_completo') ? 'error-nombre_completo' : null"
          />
          @if (mensaje('nombre_completo'); as m) {
            <div class="error" id="error-nombre_completo">{{ m }}</div>
          }
        </div>

        <div class="campo">
          <label for="correo">Correo electrónico</label>
          <input
            id="correo"
            formControlName="correo"
            type="email"
            autocomplete="email"
            [attr.aria-describedby]="mensaje('correo') ? 'error-correo' : null"
          />
          @if (mensaje('correo'); as m) {
            <div class="error" id="error-correo">{{ m }}</div>
          }
        </div>

        <app-procedencia formControlName="procedencia" nivel="estado" [errores]="erroresServidor()" />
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
export class RegistroEspecialComponent {
  private readonly api = inject(ApiService);

  readonly form = new FormGroup({
    nombre_completo: new FormControl('', { nonNullable: true, validators: [textoRequerido(160)] }),
    correo: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.email, Validators.maxLength(254)],
    }),
    procedencia: new FormControl<ValorProcedencia>({ pais: null }, { nonNullable: true }),
  });

  protected readonly enviando = signal(false);
  protected readonly alerta = signal('');
  protected readonly respuesta = signal<RespuestaRegistro | null>(null);
  protected readonly erroresServidor = signal<Record<string, string>>({});

  protected mensaje(nombre: 'nombre_completo' | 'correo'): string {
    const servidor = this.erroresServidor()[nombre];
    if (servidor) return servidor;
    const c = this.form.controls[nombre];
    if (!c.touched || !c.errors) return '';
    if (c.errors['required']) return 'Este campo es obligatorio.';
    if (c.errors['email']) return 'Escribe un correo válido.';
    return nombre === 'correo' ? 'Máximo 254 caracteres.' : 'Máximo 160 caracteres.';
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
    const datos: RegistroEspecialEntrada = {
      nombre_completo: v.nombre_completo.trim(),
      correo: v.correo.trim(),
      pais: v.procedencia.pais as number,
    };
    if (v.procedencia.estado != null) datos.estado = v.procedencia.estado;
    this.enviando.set(true);
    this.api.registrarEspecial(datos).subscribe({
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
    this.form.reset({ nombre_completo: '', correo: '', procedencia: { pais: null } });
  }
}
