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
import { Estado, Municipio, Pais } from '../../core/modelos';

export interface ValorProcedencia {
  pais: number | null;
  estado?: number | null;
  municipio?: number | null;
}

export interface ErroresProcedencia {
  pais?: string;
  estado?: string;
  municipio?: string;
}

const porNombre = (a: { nombre: string }, b: { nombre: string }) => a.nombre.localeCompare(b.nombre, 'es');

@Component({
  selector: 'app-procedencia',
  providers: [
    { provide: NG_VALUE_ACCESSOR, useExisting: forwardRef(() => ProcedenciaComponent), multi: true },
    { provide: NG_VALIDATORS, useExisting: forwardRef(() => ProcedenciaComponent), multi: true },
  ],
  template: `
    <div class="campo">
      <label for="proc-filtro">Buscar país</label>
      <input
        id="proc-filtro"
        type="search"
        autocomplete="off"
        placeholder="Escribe para filtrar la lista"
        [value]="filtro()"
        (input)="filtro.set($any($event.target).value)"
        [disabled]="deshabilitado()"
      />
    </div>
    <div class="campo">
      <label for="proc-pais">País</label>
      <select
        id="proc-pais"
        name="pais"
        [attr.aria-describedby]="errores()?.pais ? 'error-pais' : null"
        (change)="elegirPais($any($event.target).value)"
        (blur)="tocar()" [disabled]="deshabilitado()"
      >
        <option value="" [selected]="paisId() === null">Selecciona un país</option>
        @for (p of paisesVisibles(); track p.id) {
          <option [value]="p.id" [selected]="p.id === paisId()">{{ p.nombre }}</option>
        }
      </select>
@if (errorPaises()) {        <div class="error" role="alert">No se pudo cargar la lista. <button type="button" class="secundario" (click)="cargarPaises()">Reintentar</button></div>      }
      @if (errores()?.pais) {
        <div class="error" id="error-pais">{{ errores()?.pais }}</div>
      }
    </div>

    @if (esMexico()) {
      <div class="campo">
        <label for="proc-estado">Estado</label>
        <select
          id="proc-estado"
          name="estado"
          [attr.aria-describedby]="errores()?.estado ? 'error-estado' : null"
          (change)="elegirEstado($any($event.target).value)"
          (blur)="tocar()" [disabled]="deshabilitado()"
        >
          <option value="" [selected]="estadoId() === null">Selecciona un estado</option>
          @for (e of estados(); track e.id) {
            <option [value]="e.id" [selected]="e.id === estadoId()">{{ e.nombre }}</option>
          }
        </select>
@if (errorEstados()) {          <div class="error" role="alert">No se pudo cargar la lista. <button type="button" class="secundario" (click)="cargarEstados()">Reintentar</button></div>        }
        @if (errores()?.estado) {
          <div class="error" id="error-estado">{{ errores()?.estado }}</div>
        }
      </div>

      @if (nivel() === 'municipio' && estadoId() !== null) {
        <div class="campo">
          <label for="proc-municipio">Municipio</label>
          <select
            id="proc-municipio"
            name="municipio"
            [attr.aria-describedby]="errores()?.municipio ? 'error-municipio' : null"
            (change)="elegirMunicipio($any($event.target).value)"
            (blur)="tocar()" [disabled]="deshabilitado()"
          >
            <option value="" [selected]="municipioId() === null">Selecciona un municipio</option>
            @for (m of municipios(); track m.id) {
              <option [value]="m.id" [selected]="m.id === municipioId()">{{ m.nombre }}</option>
            }
          </select>
@if (errorMunicipios()) {            <div class="error" role="alert">No se pudo cargar la lista. <button type="button" class="secundario" (click)="cargarMunicipios(estadoId()!)">Reintentar</button></div>          }
          @if (errores()?.municipio) {
            <div class="error" id="error-municipio">{{ errores()?.municipio }}</div>
          }
        </div>
      }
    }
  `,
})
export class ProcedenciaComponent implements ControlValueAccessor, Validator {
  private readonly api = inject(ApiService);

  readonly nivel = input<'municipio' | 'estado'>('municipio');
  readonly errores = input<ErroresProcedencia | null>(null);

  protected readonly paises = signal<Pais[]>([]);
  protected readonly estados = signal<Estado[]>([]);
  protected readonly municipios = signal<Municipio[]>([]);
  protected readonly filtro = signal('');
  protected readonly paisId = signal<number | null>(null);
  protected readonly estadoId = signal<number | null>(null);
  protected readonly municipioId = signal<number | null>(null);

  protected readonly esMexico = computed(
    () => this.paises().find((p) => p.id === this.paisId())?.iso2 === 'MX',
  );

  protected readonly paisesVisibles = computed(() => {
    const f = this.filtro().trim().toLocaleLowerCase('es');
    return this.paises().filter(
      (p) => p.id === this.paisId() || !f || p.nombre.toLocaleLowerCase('es').includes(f),
    );
  });

  private onChange: (v: ValorProcedencia) => void = () => undefined;
  private onTouched: () => void = () => undefined;
  private onValidatorChange: () => void = () => undefined;
  private estadosCargados = false;

  protected readonly deshabilitado = signal(false);
  protected readonly errorPaises = signal(false);
  protected readonly errorEstados = signal(false);
  protected readonly errorMunicipios = signal(false);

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
    this.municipioId.set(valor?.municipio ?? null);
    this.municipios.set([]);
    this.errorMunicipios.set(false);
    if (!valor?.pais) this.filtro.set('');
    if (valor?.estado) this.cargarMunicipios(valor.estado);
    if (valor?.estado || valor?.pais) this.cargarEstados();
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
    if (this.esMexico()) {
      if (this.estadoId() === null) return { estadoRequerido: true };
      if (this.nivel() === 'municipio' && this.municipioId() === null) {
        return { municipioRequerido: true };
      }
    }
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
    this.municipioId.set(null);
    this.municipios.set([]);
    this.errorMunicipios.set(false);
    if (this.esMexico()) this.cargarEstados();
    this.emitir();
  }

  protected elegirEstado(valor: string): void {
    const id = valor ? Number(valor) : null;
    this.estadoId.set(id);
    this.municipioId.set(null);
    this.municipios.set([]);
    this.errorMunicipios.set(false);
    if (id !== null && this.nivel() === 'municipio') this.cargarMunicipios(id);
    this.emitir();
  }

  protected elegirMunicipio(valor: string): void {
    this.municipioId.set(valor ? Number(valor) : null);
    this.emitir();
  }

  private emitir(): void {
    this.onChange({
      pais: this.paisId(),
      estado: this.estadoId(),
      municipio: this.municipioId(),
    });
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

  protected cargarMunicipios(estadoId: number): void {
    this.errorMunicipios.set(false);
    this.api.municipios(estadoId).subscribe({
      next: (lista) => {
        if (this.estadoId() !== estadoId) return;
        this.municipios.set([...lista].sort(porNombre));
      },
      error: () => {
        if (this.estadoId() === estadoId) this.errorMunicipios.set(true);
      },
    });
  }
}
