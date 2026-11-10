import { Component, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { FormControl, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { ApiService } from '../../core/api.service';
import { RegistroEspecialEntrada, RespuestaRegistro } from '../../core/modelos';
import { ModalConfirmacionComponent } from '../../shared/modal-confirmacion/modal-confirmacion.component';
import { ProcedenciaComponent, ValorProcedencia } from '../../shared/procedencia/procedencia.component';
import { correoValido, MENSAJE_TELEFONO, telefonoValido, textoRequerido } from '../errores-registro';
import { RegistroBase } from '../registro-base';
import { IconoComponent } from '../../shared/icono/icono.component';

@Component({
  selector: 'app-registro-especial',
  imports: [ReactiveFormsModule, ProcedenciaComponent, ModalConfirmacionComponent, IconoComponent],
  template: `
    <div class="formulario">
      <header class="encabezado-pagina">
        <h1>Registro especial</h1>
        <p>Todos los campos son obligatorios. Te enviaremos tu información por correo.</p>
      </header>

      @if (alerta()) {
        <div class="alerta" role="alert"><app-icono nombre="circle-alert" />{{ alerta() }}</div>
      }

      <form class="tarjeta" [formGroup]="form" (ngSubmit)="enviar()" novalidate>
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
export class RegistroEspecialComponent extends RegistroBase<RegistroEspecialEntrada> {
  private readonly api = inject(ApiService);

  readonly form = new FormGroup({
    nombre_completo: new FormControl('', { nonNullable: true, validators: [textoRequerido(160)] }),
    correo: new FormControl('', { nonNullable: true, validators: [correoValido(254)] }),
    telefono: new FormControl('', { nonNullable: true, validators: [telefonoValido()] }),
    procedencia: new FormControl<ValorProcedencia>({ pais: null }, { nonNullable: true }),
  });

  protected readonly camposServidor = ['nombre_completo', 'correo', 'telefono', 'pais', 'estado'];

  protected mensaje(nombre: 'nombre_completo' | 'correo' | 'telefono'): string {
    const servidor = this.erroresServidor()[nombre];
    if (servidor) return servidor;
    const c = this.form.controls[nombre];
    if (!c.touched || !c.errors) return '';
    if (c.errors['required']) return 'Este campo es obligatorio.';
    if (c.errors['telefono']) return MENSAJE_TELEFONO;
    if (c.errors['email']) return 'Escribe un correo válido.';
    return nombre === 'correo' ? 'Máximo 254 caracteres.' : 'Máximo 160 caracteres.';
  }

  protected construirDatos(): RegistroEspecialEntrada {
    const v = this.form.getRawValue();
    const datos: RegistroEspecialEntrada = {
      nombre_completo: v.nombre_completo.trim(),
      correo: v.correo.trim(),
      telefono: v.telefono.trim(),
      pais: v.procedencia.pais as number,
    };
    if (v.procedencia.estado != null) datos.estado = v.procedencia.estado;
    return datos;
  }

  protected llamarApi(datos: RegistroEspecialEntrada): Observable<RespuestaRegistro> {
    return this.api.registrarEspecial(datos);
  }

  protected valoresIniciales() {
    return { nombre_completo: '', correo: '', telefono: '', procedencia: { pais: null } };
  }
}
