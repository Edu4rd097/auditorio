import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { IconoComponent } from '../../shared/icono/icono.component';
import { NombreIcono } from '../../shared/icono/iconos';

@Component({
  selector: 'app-inicio',
  imports: [RouterLink, IconoComponent],
  template: `
    <section class="hero">
      <h1>Registro de evento</h1>
      <p>Elige el tipo de registro que necesitas. Tu asiento se asigna automáticamente.</p>
    </section>
    <div class="accesos">
      @for (a of accesos; track a.ruta) {
        <a class="tarjeta acceso" [routerLink]="a.ruta">
          <span class="acceso__icono"><app-icono [nombre]="a.icono" [tamano]="24" /></span>
          <h2>{{ a.titulo }}</h2>
          <p>{{ a.texto }}</p>
          <span class="acceso__ir">Comenzar <app-icono nombre="arrow-right" [tamano]="16" /></span>
        </a>
      }
    </div>
  `,
  styles: `
    .hero { padding: var(--e-3) 0 var(--e-5); max-width: 640px; }
    .hero h1 { font-size: 2rem; margin-bottom: var(--e-2); }
    .hero p { color: var(--gris-texto); font-size: 1.05rem; margin: 0; }
    .accesos { display: grid; grid-template-columns: repeat(3, 1fr); gap: var(--e-3); }
    .acceso {
      display: flex;
      flex-direction: column;
      gap: var(--e-2);
      text-decoration: none;
      color: var(--tinta);
      transition: border-color 0.15s, box-shadow 0.15s;
    }
    .acceso:hover { border-color: var(--acento); box-shadow: var(--sombra-elevada); color: var(--tinta); }
    .acceso__icono {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      width: 48px;
      height: 48px;
      border-radius: var(--radio-tarjeta);
      background: var(--acento-suave);
      color: var(--acento);
      margin-bottom: var(--e-2);
    }
    .acceso h2 { margin: 0; }
    .acceso p { margin: 0; color: var(--gris-texto); flex: 1; }
    .acceso__ir { display: inline-flex; align-items: center; gap: 6px; color: var(--acento); font-weight: 600; font-size: 0.9rem; margin-top: var(--e-2); }
    @media (max-width: 899px) { .accesos { grid-template-columns: 1fr; } .hero h1 { font-size: 1.6rem; } }
  `,
})
export class InicioComponent {
  protected readonly accesos: { ruta: string; icono: NombreIcono; titulo: string; texto: string }[] = [
    {
      ruta: '/registro',
      icono: 'users',
      titulo: 'Registro general',
      texto: 'Para asistentes al evento. Recibirás tu asiento y un comprobante en PDF.',
    },
    {
      ruta: '/registro-especial',
      icono: 'award',
      titulo: 'Registro especial',
      texto: 'Para invitados especiales. Te enviaremos tu información por correo.',
    },
    {
      ruta: '/vehiculos/registro',
      icono: 'car',
      titulo: 'Registro de vehículos',
      texto: 'Registra tu vehículo con sus datos y una fotografía.',
    },
  ];
}
