import { Component, OnDestroy, inject, signal } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { ApiService } from '../../core/api.service';
import { VehiculoCreado } from '../../core/modelos';
import { AYUDA_TELEFONO, MAX_TELEFONO, MENSAJE_SIN_CONEXION, MENSAJE_TELEFONO, telefonoValido, textoRequerido, traducirError } from '../errores-registro';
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
  telefono: MAX_TELEFONO,
};

@Component({
  selector: 'app-registro-vehiculo',
  imports: [ReactiveFormsModule, IconoComponent],
  template: `
    <div class="formulario">
      <header class="encabezado-pagina">
        <h1>Registro de vehículos</h1>
      </header>

      <section class="bienvenida" aria-label="Bienvenida">
        <app-icono nombre="heart" [tamano]="22" />
        <div>
          <p class="bienvenida-saludo">Dios te bendiga, gracias por venir.</p>
          <p>Registra tu vehículo para que podamos organizar mejor el estacionamiento y recibir a todos con orden.</p>
        </div>
      </section>

      <section class="aviso" aria-labelledby="aviso-titulo">
        <h2 id="aviso-titulo"><app-icono nombre="map-pin" [tamano]="18" /> Cuidemos a nuestros vecinos</h2>
        <p>
          Recuerda siempre respetar las cocheras y los espacios de los vecinos. Nuestro buen comportamiento
          y entendimiento también refleja la imagen del Dr. José Benjamin Perez y de nuestra congregación.
        </p>
        <ul>
          <li>No te estaciones frente a cocheras ni entradas; deja libres al menos 50 cm a cada lado (art. 79).</li>
          <li>Evita las esquinas: respeta 5 metros en ambos sentidos, aunque no haya señal (art. 81, fr. XX).</li>
          <li>No uses las guarniciones pintadas de amarillo, rojo o azul (art. 81, fr. XX).</li>
        </ul>
        <figure class="aviso-captura">
          <img
            src="/docs/reglamento-art81.png"
            width="738"
            height="267"
            loading="lazy"
            alt="Fragmento del artículo 81 del Reglamento de Tránsito y Vialidad de Apodaca: se prohíbe estacionar frente a hidrantes, rampas o cocheras (fracción VII) y en guarniciones pintadas de amarillo, rojo o azul, así como en las esquinas, respetando 5 metros (fracción XX)."
          />
          <figcaption>Reglamento de Tránsito y Vialidad del Municipio de Apodaca, N.L., artículo 81.</figcaption>
        </figure>
        <p class="aviso-enlaces">
          Consulta las reglas de tránsito aquí:
          <a href="https://apodaca.gob.mx/wp-content/uploads/2025/06/Reglamento-de-Transito-y-Vialidad-del-Municipio-de-Apodaca-N.L.pdf" target="_blank" rel="noopener">
            Reglamento vigente (2025) <app-icono nombre="external-link" [tamano]="14" />
          </a>
          <a href="https://apodaca.gob.mx/dwfiles/_NuevaTransparencia_/Articulo_95/I/4_Reglamentos%20Municipales/Reglamento%20de%20Tr%C3%A1nsito%20y%20Vialidad%20del%20Municipio%20de%20Apodaca,%20Nuevo%20Le%C3%B3n.pdf" target="_blank" rel="noopener">
            Portal de transparencia <app-icono nombre="external-link" [tamano]="14" />
          </a>
        </p>
        <p class="aviso-gracias">Gracias por tu apoyo y por cuidar de los demás.</p>
      </section>
      <p class="nota-campos">Todos los campos son obligatorios.</p>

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
            <label class="obligatorio" for="propietario">Propietario</label>
            <input required id="propietario" formControlName="propietario" type="text" autocomplete="off" />
            @if (mensaje('propietario'); as m) {
              <div class="error">{{ m }}</div>
            }
          </div>

          <div class="campo">
            <label class="obligatorio" for="marca">Marca</label>
            <input required id="marca" formControlName="marca" type="text" autocomplete="off" />
            @if (mensaje('marca'); as m) {
              <div class="error">{{ m }}</div>
            }
          </div>

          <div class="campo">
            <label class="obligatorio" for="modelo">Modelo</label>
            <input required id="modelo" formControlName="modelo" type="text" autocomplete="off" />
            @if (mensaje('modelo'); as m) {
              <div class="error">{{ m }}</div>
            }
          </div>

          <div class="campo">
            <label class="obligatorio" for="anio">Año</label>
            <input required id="anio" formControlName="anio" type="number" inputmode="numeric" />
            @if (mensaje('anio'); as m) {
              <div class="error">{{ m }}</div>
            }
          </div>

          <div class="campo">
            <label class="obligatorio" for="placas">Placas</label>
            <input required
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
            <label class="obligatorio" for="telefono">Teléfono</label>
            <input required id="telefono" formControlName="telefono" type="tel" autocomplete="tel" [attr.maxlength]="maxTelefono" />
            <div class="pista">{{ ayudaTelefono }}</div>
            @if (mensaje('telefono'); as m) {
              <div class="error">{{ m }}</div>
            }
          </div>

          <div class="campo">
            <label class="obligatorio" for="foto">Foto del vehículo</label>
            <input
              id="foto"
              required
              aria-required="true"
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
    .aviso { background: var(--fondo); border: 1px solid var(--gris-borde); border-left: 4px solid #d4a23c; border-radius: var(--radio-tarjeta); padding: 16px 18px; margin-bottom: var(--e-4, 16px); font-size: 0.9rem; color: var(--tinta); }
    .aviso h2 { display: flex; align-items: center; gap: var(--e-2); font-size: 1rem; margin: 0 0 8px; }
    .aviso p { margin: 0 0 10px; }
    .aviso ul { margin: 0 0 12px; padding-left: 20px; }
    .aviso li { margin-bottom: 4px; }
    .aviso-captura { margin: 0 0 12px; }
    .aviso-captura img { display: block; width: 100%; height: auto; border: 1px solid var(--gris-borde); border-radius: var(--radio); background: #fff; }
    .aviso-captura figcaption { margin-top: 6px; font-size: 0.75rem; color: var(--gris-texto); }
    .aviso-enlaces { display: flex; flex-wrap: wrap; align-items: center; gap: 6px 16px; }
    .aviso-enlaces a { display: inline-flex; align-items: center; gap: 6px; font-weight: 600; }
    .aviso-gracias { margin: 0; color: var(--gris-texto); font-style: italic; }
    .previa { display: block; max-width: 100%; max-height: 240px; margin-top: var(--e-2); border-radius: var(--radio); border: 1px solid var(--gris-borde); }
    .registrado h2 { display: flex; align-items: center; gap: var(--e-2); color: var(--exito); }
  `,
})
export class RegistroVehiculoComponent implements OnDestroy {
  private readonly api = inject(ApiService);
  protected readonly ayudaTelefono = AYUDA_TELEFONO;
  protected readonly maxTelefono = MAX_TELEFONO;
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
