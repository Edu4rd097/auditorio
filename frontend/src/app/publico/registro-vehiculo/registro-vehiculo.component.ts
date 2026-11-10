import { Component, OnDestroy, inject, signal } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { ApiService } from '../../core/api.service';
import { VehiculoCreado } from '../../core/modelos';
import { MENSAJE_SIN_CONEXION, MENSAJE_TELEFONO, telefonoValido, textoRequerido, traducirError } from '../errores-registro';
import { IconoComponent } from '../../shared/icono/icono.component';

export const TIPOS_FOTO = ['image/jpeg', 'image/png', 'image/webp'];
export const MAX_FOTO = 5 * 1024 * 1024;
export const MENSAJE_FOTO = 'La foto debe ser JPG, PNG o WEBP de máximo 5 MB.';

type Campo = 'propietario' | 'marca' | 'modelo' | 'anio' | 'placas' | 'telefono';

const MAXIMOS: Record<Exclude<Campo, 'anio'>, number> = {
  propietario: 160,
  marca: 60,
  modelo: 60,
  placas: 15,
  telefono: 20,
};

@Component({
  selector: 'app-registro-vehiculo',
  imports: [ReactiveFormsModule, IconoComponent],
  template: `
    <div class="formulario">
      <header class="encabezado-pagina">
        <h1>Registro de vehículos</h1>
        <p>Todos los campos son obligatorios.</p>
      </header>
      <details class="aviso">
        <summary><app-icono nombre="info" [tamano]="18" /> Antes de estacionarte</summary>
        <div class="aviso-cuerpo">
          <p>Te recordamos lo que establece el Reglamento de Tránsito y Vialidad del Municipio de Apodaca, N.L.:</p>
          <ul>
            <li><strong>Cocheras y entradas (art. 79).</strong> Debe respetarse una distancia mínima de 50 cm a cada lado de cocheras y entradas a estacionamientos; esa área se considera prohibida para el estacionamiento de personas ajenas al domicilio.</li>
            <li><strong>Guarniciones pintadas (art. 81, fr. XX).</strong> No está permitido estacionarse junto a guarniciones o cordones pintados de amarillo, rojo o azul. Tampoco en las esquinas, aunque no haya señalamiento: deben respetarse 5 m lineales en ambos sentidos de las calles que convergen.</li>
            <li><strong>Otros lugares prohibidos (art. 81).</strong> Entre otros: sobre banquetas y zonas peatonales; frente a hidrantes, rampas de acceso para personas con discapacidad o cocheras (fr. VII); a menos de un metro de los cruces peatonales; y en cajones exclusivos para personas con discapacidad sin el permiso correspondiente.</li>
          </ul>
          <a href="/docs/reglamento-transito-apodaca.pdf" target="_blank" rel="noopener">
            Consultar el Reglamento de Tránsito y Vialidad de Apodaca (PDF, 1.8 MB)
            <app-icono nombre="external-link" [tamano]="14" />
          </a>
          <p class="fuente">Última reforma publicada en el Periódico Oficial del Estado n.º 24, 23 de febrero de 2024.</p>
        </div>
      </details>

      @if (creado(); as c) {
        <div class="tarjeta registrado" role="status">
          <h2><app-icono nombre="circle-check" [tamano]="24" /> Vehículo registrado</h2>
          <p>Placas: <strong>{{ c.placas }}</strong></p>
          <p>Propietario: <strong>{{ c.propietario }}</strong></p>
          <button type="button" (click)="registrarOtro()">Registrar otro</button>
        </div>
      } @else {
        @if (alerta()) {
          <div class="alerta" role="alert"><app-icono nombre="circle-alert" />{{ alerta() }}</div>
        }

        <form class="tarjeta" [formGroup]="form" (ngSubmit)="enviar()" novalidate>
          <div class="campo">
            <label for="propietario">Propietario</label>
            <input id="propietario" formControlName="propietario" type="text" autocomplete="off" />
            @if (mensaje('propietario'); as m) {
              <div class="error">{{ m }}</div>
            }
          </div>

          <div class="campo">
            <label for="marca">Marca</label>
            <input id="marca" formControlName="marca" type="text" autocomplete="off" />
            @if (mensaje('marca'); as m) {
              <div class="error">{{ m }}</div>
            }
          </div>

          <div class="campo">
            <label for="modelo">Modelo</label>
            <input id="modelo" formControlName="modelo" type="text" autocomplete="off" />
            @if (mensaje('modelo'); as m) {
              <div class="error">{{ m }}</div>
            }
          </div>

          <div class="campo">
            <label for="anio">Año</label>
            <input id="anio" formControlName="anio" type="number" inputmode="numeric" />
            @if (mensaje('anio'); as m) {
              <div class="error">{{ m }}</div>
            }
          </div>

          <div class="campo">
            <label for="placas">Placas</label>
            <input
              id="placas"
              formControlName="placas"
              type="text"
              autocomplete="off"
              style="text-transform: uppercase"
            />
            @if (mensaje('placas'); as m) {
              <div class="error">{{ m }}</div>
            }
          </div>

          <div class="campo">
            <label for="telefono">Teléfono</label>
            <input id="telefono" formControlName="telefono" type="tel" autocomplete="tel" />
            <div class="pista">10 dígitos o formato internacional +</div>
            @if (mensaje('telefono'); as m) {
              <div class="error">{{ m }}</div>
            }
          </div>

          <div class="campo">
            <label for="foto">Foto del vehículo</label>
            <input
              id="foto"
              type="file"
              accept="image/jpeg,image/png,image/webp"
              capture="environment"
              (change)="elegirFoto($event)"
            />
            @if (vistaPrevia(); as v) {
              <img class="previa" [src]="v" alt="Vista previa de la foto del vehículo" />
            }
            @if (errorFoto(); as m) {
              <div class="error">{{ m }}</div>
            }
          </div>

          <button type="submit" [disabled]="enviando()">
            {{ enviando() ? 'Enviando...' : 'Registrar vehículo' }}
          </button>
        </form>
      }
    </div>
  `,
  styles: `
    .aviso { background: var(--gris-suave); border: 1px solid var(--gris-borde, #e2e8f0); border-radius: var(--radio); margin-bottom: var(--e-4, 16px); font-size: 0.875rem; color: var(--tinta); }
    .aviso summary { display: flex; align-items: center; gap: var(--e-2); padding: 10px 14px; cursor: pointer; font-weight: 600; color: var(--tinta, #0f172a); }
    .aviso-cuerpo { padding: 0 14px 14px; }
    .aviso-cuerpo p { margin: 0 0 8px; }
    .aviso-cuerpo ul { margin: 0 0 10px; padding-left: 18px; }
    .aviso-cuerpo li { margin-bottom: 6px; }
    .aviso-cuerpo a { display: inline-flex; align-items: center; gap: 6px; color: #1e3a8a; font-weight: 600; }
    .aviso-cuerpo a:hover { color: #1e40af; }
    .aviso .fuente { margin: 8px 0 0; font-size: 0.75rem; color: #64748b; }
    .previa { display: block; max-width: 100%; max-height: 240px; margin-top: var(--e-2); border-radius: var(--radio); border: 1px solid var(--gris-borde); }
    .registrado h2 { display: flex; align-items: center; gap: var(--e-2); color: var(--exito); }
  `,
})
export class RegistroVehiculoComponent implements OnDestroy {
  private readonly api = inject(ApiService);
  private readonly anioMaximo = new Date().getFullYear() + 1;

  readonly form = new FormGroup({
    propietario: new FormControl('', { nonNullable: true, validators: [textoRequerido(MAXIMOS.propietario)] }),
    marca: new FormControl('', { nonNullable: true, validators: [textoRequerido(MAXIMOS.marca)] }),
    modelo: new FormControl('', { nonNullable: true, validators: [textoRequerido(MAXIMOS.modelo)] }),
    anio: new FormControl<number | null>(null, {
      validators: [Validators.required, Validators.min(1950), Validators.max(this.anioMaximo)],
    }),
    placas: new FormControl('', { nonNullable: true, validators: [textoRequerido(MAXIMOS.placas)] }),
    telefono: new FormControl('', { nonNullable: true, validators: [telefonoValido()] }),
  });

  protected readonly enviando = signal(false);
  protected readonly alerta = signal('');
  protected readonly creado = signal<VehiculoCreado | null>(null);
  protected readonly erroresServidor = signal<Record<string, string>>({});
  protected readonly vistaPrevia = signal<string | null>(null);
  protected readonly errorFoto = signal('');

  private foto: File | null = null;

  ngOnDestroy(): void {
    this.liberarVista();
  }

  protected mensaje(nombre: Campo): string {
    const servidor = this.erroresServidor()[nombre];
    if (servidor) return servidor;
    const c = this.form.controls[nombre];
    if (!c.touched || !c.errors) return '';
    if (c.errors['required']) return 'Este campo es obligatorio.';
    if (nombre === 'telefono') return MENSAJE_TELEFONO;
    if (nombre === 'anio') return `Escribe un año entre 1950 y ${this.anioMaximo}.`;
    return `Máximo ${MAXIMOS[nombre]} caracteres.`;
  }

  protected elegirFoto(ev: Event): void {
    const archivo = (ev.target as HTMLInputElement).files?.[0] ?? null;
    this.liberarVista();
    this.foto = null;
    this.errorFoto.set('');
    if (!archivo) return;
    if (!TIPOS_FOTO.includes(archivo.type) || archivo.size > MAX_FOTO) {
      this.errorFoto.set(MENSAJE_FOTO);
      return;
    }
    this.foto = archivo;
    this.vistaPrevia.set(URL.createObjectURL(archivo));
    this.erroresServidor.update((e) => ({ ...e, foto: '' }));
  }

  protected enviar(): void {
    if (this.enviando() || this.creado()) return;
    this.alerta.set('');
    this.erroresServidor.set({});
    if (!this.foto && !this.errorFoto()) this.errorFoto.set('Selecciona una foto del vehículo.');
    if (this.form.invalid || !this.foto) {
      this.form.markAllAsTouched();
      return;
    }
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      this.alerta.set(MENSAJE_SIN_CONEXION);
      return;
    }
    const v = this.form.getRawValue();
    this.enviando.set(true);
    this.api
      .registrarVehiculo({
        propietario: v.propietario.trim(),
        marca: v.marca.trim(),
        modelo: v.modelo.trim(),
        anio: Number(v.anio),
        placas: v.placas.trim().toUpperCase(),
        telefono: v.telefono.trim(),
        foto: this.foto,
      })
      .subscribe({
        next: (r) => {
          this.enviando.set(false);
          this.creado.set(r);
        },
        error: (err) => {
          this.enviando.set(false);
          const t = traducirError(err, ['propietario', 'marca', 'modelo', 'anio', 'placas', 'foto', 'telefono']);
          if (t.campos['foto']) this.errorFoto.set(t.campos['foto']);
          this.erroresServidor.set(t.campos);
          this.alerta.set(t.alerta);
        },
      });
  }

  protected registrarOtro(): void {
    this.creado.set(null);
    this.alerta.set('');
    this.erroresServidor.set({});
    this.errorFoto.set('');
    this.liberarVista();
    this.foto = null;
    this.form.reset({ propietario: '', marca: '', modelo: '', anio: null, placas: '', telefono: '' });
  }

  private liberarVista(): void {
    const url = this.vistaPrevia();
    if (url) URL.revokeObjectURL(url);
    this.vistaPrevia.set(null);
  }
}
