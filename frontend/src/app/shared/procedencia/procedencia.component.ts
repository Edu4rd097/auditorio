import { Component, computed, forwardRef, inject, input, signal } from '@angular/core';
import {
  AbstractControl,
  ControlValueAccessor,
  NG_VALIDATORS,
  NG_VALUE_ACCESSOR,
  ValidationErrors,
  Validator,
} from '@angular/forms';
import { ApiService } from '../../core/api.service';
import { Estado, Pais } from '../../core/modelos';
import { IconoComponent } from '../icono/icono.component';

export interface ValorProcedencia {
  pais: number | null;
  estado?: number | null;
}

export interface ErroresProcedencia {
  pais?: string;
  estado?: string;
}

const porNombre = (a: { nombre: string }, b: { nombre: string }) => a.nombre.localeCompare(b.nombre, 'es');

@Component({
  selector: 'app-procedencia',
  imports: [IconoComponent],
  providers: [
    { provide: NG_VALUE_ACCESSOR, useExisting: forwardRef(() => ProcedenciaComponent), multi: true },
    { provide: NG_VALIDATORS, useExisting: forwardRef(() => ProcedenciaComponent), multi: true },
  ],
  template: `
    <div class="campo">
      <label class="obligatorio" for="proc-pais">País</label>
      <select
        id="proc-pais"
        name="pais"
        [attr.aria-describedby]="errores()?.pais ? 'error-pais' : null"
        (change)="elegirPais($any($event.target).value)"
        (blur)="tocar()" [disabled]="deshabilitado()"
      >
        <option value="" [selected]="paisId() === null">Selecciona un país</option>
        @for (p of paises(); track p.id) {
          <option [value]="p.id" [selected]="p.id === paisId()">{{ p.nombre }}</option>
        }
      </select>
      @if (errorPaises()) {
        <div class="error" role="alert">No se pudo cargar la lista. <button type="button" class="secundario" (click)="cargarPaises()"><app-icono nombre="refresh-cw" [tamano]="16" /> Reintentar</button></div>
      }
      @if (errores()?.pais) {
        <div class="error" id="error-pais">{{ errores()?.pais }}</div>
      }
    </div>

    <div class="campo">
        <label for="proc-estado" [class.obligatorio]="esMexico()">Estado</label>
        <select
          id="proc-estado"
          name="estado"
          [attr.aria-describedby]="errores()?.estado ? 'error-estado' : null"
          (change)="elegirEstado($any($event.target).value)"
          (blur)="tocar()" [disabled]="deshabilitado() || !esMexico()"
        >
          <option value="" [selected]="estadoId() === null">
            {{ esMexico() || paisId() === null ? 'Selecciona un estado' : 'No aplica fuera de México' }}
          </option>
          @if (esMexico()) {
            @for (e of estados(); track e.id) {
              <option [value]="e.id" [selected]="e.id === estadoId()">{{ e.nombre }}</option>
            }
          }
        </select>
        @if (errorEstados()) {
          <div class="error" role="alert">No se pudo cargar la lista. <button type="button" class="secundario" (click)="cargarEstados()"><app-icono nombre="refresh-cw" [tamano]="16" /> Reintentar</button></div>
        }
        @if (errores()?.estado) {
          <div class="error" id="error-estado">{{ errores()?.estado }}</div>
        }
      </div>
  `,
})
export class ProcedenciaComponent implements ControlValueAccessor, Validator {
  private readonly api = inject(ApiService);

  readonly errores = input<ErroresProcedencia | null>(null);

  protected readonly paises = signal<Pais[]>([]);
  protected readonly estados = signal<Estado[]>([]);
  protected readonly paisId = signal<number | null>(null);
  protected readonly estadoId = signal<number | null>(null);

  protected readonly esMexico = computed(
    () => this.paises().find((p) => p.id === this.paisId())?.iso2 === 'MX',
  );

  private onChange: (v: ValorProcedencia) => void = () => undefined;
  private onTouched: () => void = () => undefined;
  private onValidatorChange: () => void = () => undefined;
  private estadosCargados = false;

  protected readonly deshabilitado = signal(false);
  protected readonly errorPaises = signal(false);
  protected readonly errorEstados = signal(false);

  constructor() {
    this.cargarPaises();
  }

  protected cargarPaises(): void {
    this.errorPaises.set(false);
    this.api.paises().subscribe({
      next: (lista) => {
        const mx = lista.filter((p) => p.iso2 === 'MX');
        const resto = lista.filter((p) => p.iso2 !== 'MX').sort(porNombre);
        this.paises.set([...mx, ...resto]);
        this.ponerMexicoPorDefecto();
        this.onValidatorChange();
      },
      error: () => this.errorPaises.set(true),
    });
  }

  setDisabledState(deshabilitado: boolean): void {
    this.deshabilitado.set(deshabilitado);
  }

  // ControlValueAccessor
  writeValue(valor: ValorProcedencia | null): void {
    this.paisId.set(valor?.pais ?? null);
    this.estadoId.set(valor?.estado ?? null);
    if (valor?.estado || valor?.pais) this.cargarEstados();
    // Tras limpiar el formulario (por ejemplo, después de un registro) vuelve a quedar México.
    if (this.paisId() === null && this.paises().length) queueMicrotask(() => this.ponerMexicoPorDefecto());
  }

  /** Casi todos los asistentes son de México: se preselecciona para que el Estado se vea desde el inicio. */
  private ponerMexicoPorDefecto(): void {
    if (this.paisId() !== null) return;
    const mx = this.paises().find((p) => p.iso2 === 'MX');
    if (!mx) return;
    this.paisId.set(mx.id);
    this.estadoId.set(null);
    this.cargarEstados();
    this.emitir();
  }

  registerOnChange(fn: (v: ValorProcedencia) => void): void {
    this.onChange = fn;
  }

  registerOnTouched(fn: () => void): void {
    this.onTouched = fn;
  }

  // Validator
  validate(_control: AbstractControl): ValidationErrors | null {
    if (this.paisId() === null) return { paisRequerido: true };
    if (this.esMexico() && this.estadoId() === null) return { estadoRequerido: true };
    return null;
  }

  registerOnValidatorChange(fn: () => void): void {
    this.onValidatorChange = fn;
  }

  protected tocar(): void {
    this.onTouched();
  }

  protected elegirPais(valor: string): void {
    this.paisId.set(valor ? Number(valor) : null);
    this.estadoId.set(null);
    if (this.esMexico()) this.cargarEstados();
    this.emitir();
  }

  protected elegirEstado(valor: string): void {
    this.estadoId.set(valor ? Number(valor) : null);
    this.emitir();
  }

  private emitir(): void {
    this.onChange({ pais: this.paisId(), estado: this.estadoId() });
  }

  protected cargarEstados(): void {
    if (this.estadosCargados) return;
    this.estadosCargados = true;
    this.errorEstados.set(false);
    this.api.estados().subscribe({
      next: (lista) => this.estados.set([...lista].sort(porNombre)),
      error: () => {
        this.estadosCargados = false;
        this.errorEstados.set(true);
      },
    });
  }
}
