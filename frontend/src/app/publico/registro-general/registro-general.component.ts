import { Component, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { FormControl, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { ApiService } from '../../core/api.service';
import { RegistroGeneralEntrada, RespuestaRegistro } from '../../core/modelos';
import { ModalConfirmacionComponent } from '../../shared/modal-confirmacion/modal-confirmacion.component';
import { ProcedenciaComponent, ValorProcedencia } from '../../shared/procedencia/procedencia.component';
import { MENSAJE_TELEFONO, telefonoValido, textoRequerido } from '../errores-registro';
import { RegistroBase } from '../registro-base';
import { IconoComponent } from '../../shared/icono/icono.component';

@Component({
  selector: 'app-registro-general',
  imports: [ReactiveFormsModule, ProcedenciaComponent, ModalConfirmacionComponent, IconoComponent],
  template: `
    <div class="formulario">
      <header class="encabezado-pagina">
        <h1>Registro general</h1>
        <p>Todos los campos son obligatorios. Tu asiento se asigna automáticamente.</p>
      </header>

      @if (alerta()) {
        <div class="alerta" role="alert"><app-icono nombre="circle-alert" />{{ alerta() }}</div>
      }

      <form class="tarjeta" [formGroup]="form" (ngSubmit)="enviar()" novalidate>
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

        <div class="campo">
          <label for="telefono">Teléfono</label>
          <input
            id="telefono"
            formControlName="telefono"
            type="tel"
            autocomplete="tel"
            [attr.aria-describedby]="mensaje('telefono') ? 'error-telefono' : 'ayuda-telefono'"
          />
          <div class="pista" id="ayuda-telefono">10 dígitos o formato internacional con +</div>
          @if (mensaje('telefono'); as m) {
            <div class="error" id="error-telefono">{{ m }}</div>
          }
        </div>

        <app-procedencia formControlName="procedencia" [errores]="erroresServidor()" />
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
export class RegistroGeneralComponent extends RegistroBase<RegistroGeneralEntrada> {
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
    telefono: new FormControl('', { nonNullable: true, validators: [telefonoValido()] }),
    procedencia: new FormControl<ValorProcedencia>({ pais: null }, { nonNullable: true }),
  });

  protected readonly camposServidor = ['nombres', 'apellido_paterno', 'apellido_materno', 'telefono', 'pais', 'estado'];

  protected mensaje(nombre: string): string {
    const servidor = this.erroresServidor()[nombre];
    if (servidor) return servidor;
    const c = this.form.get(nombre);
    if (!c || !c.touched || !c.errors) return '';
    if (nombre === 'telefono') return c.errors['required'] ? 'Este campo es obligatorio.' : MENSAJE_TELEFONO;
    return c.errors['maxlength'] ? 'Máximo 120 caracteres.' : 'Este campo es obligatorio.';
  }

  protected construirDatos(): RegistroGeneralEntrada {
    const v = this.form.getRawValue();
    const datos: RegistroGeneralEntrada = {
      nombres: v.nombres.trim(),
      apellido_paterno: v.apellido_paterno.trim(),
      apellido_materno: v.apellido_materno.trim(),
      telefono: v.telefono.trim(),
      pais: v.procedencia.pais as number,
    };
    if (v.procedencia.estado != null) datos.estado = v.procedencia.estado;
    return datos;
  }

  protected llamarApi(datos: RegistroGeneralEntrada): Observable<RespuestaRegistro> {
    return this.api.registrarGeneral(datos);
  }

  protected valoresIniciales() {
    return { nombres: '', apellido_paterno: '', apellido_materno: '', telefono: '', procedencia: { pais: null } };
  }
}
