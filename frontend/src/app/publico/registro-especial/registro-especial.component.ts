import { Component, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { FormControl, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { ApiService } from '../../core/api.service';
import { RegistroEspecialEntrada, RespuestaRegistro } from '../../core/modelos';
import { ModalConfirmacionComponent } from '../../shared/modal-confirmacion/modal-confirmacion.component';
import { ProcedenciaComponent, ValorProcedencia } from '../../shared/procedencia/procedencia.component';
import { AYUDA_TELEFONO, correoValido, MAX_TELEFONO, MENSAJE_TELEFONO, telefonoValido, textoRequerido } from '../errores-registro';
import { RegistroBase } from '../registro-base';
import { IconoComponent } from '../../shared/icono/icono.component';
import { ReglasAuditorioComponent } from '../reglas-auditorio.component';
import { UbicacionAuditorioComponent } from '../ubicacion-auditorio/ubicacion-auditorio.component';

type Campo = 'nombres' | 'apellido_paterno' | 'apellido_materno' | 'correo' | 'telefono';

@Component({
  selector: 'app-registro-especial',
  imports: [ReactiveFormsModule, ProcedenciaComponent, ModalConfirmacionComponent, IconoComponent, ReglasAuditorioComponent, UbicacionAuditorioComponent],
  template: `
    <div class="formulario formulario-amplio">
      <header class="encabezado-pagina">
        <h1>Registro especial</h1>
      </header>

      <div class="columnas">
      <div class="col-info">

      <section class="bienvenida" aria-label="Bienvenida">
        <app-icono nombre="heart" [tamano]="22" />
        <div>
          <p class="bienvenida-saludo">Dios te bendiga, gracias por acompañarnos.</p>
          <p>
            Este registro es para nuestros invitados especiales. Tu asiento se asignará automáticamente
            y te enviaremos los datos a tu correo.
          </p>
          <p>Te pedimos de favor respetar el lugar asignado, para que todos podamos convivir en armonía.</p>
        </div>
      </section>
      <app-reglas-auditorio />
      <app-ubicacion-auditorio />
      </div>
      <div class="col-form">
      <p class="nota-campos">Todos los campos son obligatorios.</p>

      @if (alerta()) {
        <div class="alerta" role="alert"><app-icono nombre="circle-alert" />{{ alerta() }}</div>
      }

      <form class="tarjeta" [formGroup]="form" (ngSubmit)="enviar()" novalidate>
        @for (c of campos; track c.nombre) {
          <div class="campo">
            <label class="obligatorio" [for]="c.nombre">{{ c.etiqueta }}</label>
            <input required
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
          <label class="obligatorio" for="correo">Correo electrónico</label>
          <input required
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
          <label class="obligatorio" for="telefono">Teléfono</label>
          <input required
            id="telefono"
            formControlName="telefono"
            type="tel"
            autocomplete="tel"
            [attr.maxlength]="maxTelefono"
            [attr.aria-describedby]="mensaje('telefono') ? 'error-telefono' : 'ayuda-telefono'"
          />
          <div class="pista" id="ayuda-telefono">{{ ayudaTelefono }}</div>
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
      </div>
    </div>

    @if (respuesta(); as r) {
      <app-modal-confirmacion [respuesta]="r" (cerrar)="cerrarModal()" />
    }
  `,
})
export class RegistroEspecialComponent extends RegistroBase<RegistroEspecialEntrada> {
  private readonly api = inject(ApiService);

  protected readonly ayudaTelefono = AYUDA_TELEFONO;
  protected readonly maxTelefono = MAX_TELEFONO;

  protected readonly campos = [
    { nombre: 'nombres', etiqueta: 'Nombre(s)' },
    { nombre: 'apellido_paterno', etiqueta: 'Apellido paterno' },
    { nombre: 'apellido_materno', etiqueta: 'Apellido materno' },
  ] as const;

  readonly form = new FormGroup({
    nombres: new FormControl('', { nonNullable: true, validators: [textoRequerido(120)] }),
    apellido_paterno: new FormControl('', { nonNullable: true, validators: [textoRequerido(120)] }),
    apellido_materno: new FormControl('', { nonNullable: true, validators: [textoRequerido(120)] }),
    correo: new FormControl('', { nonNullable: true, validators: [correoValido(254)] }),
    telefono: new FormControl('', { nonNullable: true, validators: [telefonoValido()] }),
    procedencia: new FormControl<ValorProcedencia>({ pais: null }, { nonNullable: true }),
  });

  protected readonly camposServidor = [
    'nombres', 'apellido_paterno', 'apellido_materno', 'correo', 'telefono', 'pais', 'estado',
  ];

  protected mensaje(nombre: Campo): string {
    const servidor = this.erroresServidor()[nombre];
    if (servidor) return servidor;
    const c = this.form.controls[nombre];
    if (!c.touched || !c.errors) return '';
    if (c.errors['required']) return 'Este campo es obligatorio.';
    if (c.errors['telefono']) return MENSAJE_TELEFONO;
    if (c.errors['email']) return 'Escribe un correo válido.';
    return nombre === 'correo' ? 'Máximo 254 caracteres.' : 'Máximo 120 caracteres.';
  }

  protected construirDatos(): RegistroEspecialEntrada {
    const v = this.form.getRawValue();
    const datos: RegistroEspecialEntrada = {
      nombres: v.nombres.trim(),
      apellido_paterno: v.apellido_paterno.trim(),
      apellido_materno: v.apellido_materno.trim(),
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
    return {
      nombres: '', apellido_paterno: '', apellido_materno: '', correo: '', telefono: '',
      procedencia: { pais: null },
    };
  }
}
