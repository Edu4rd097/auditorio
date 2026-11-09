import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';

@Component({
  selector: 'app-inicio',
  imports: [RouterLink],
  template: `
    <h1>Registro del Auditorio</h1>
    <p class="intro">Elige el tipo de registro que necesitas. El asiento se asigna automáticamente.</p>
    <div class="accesos">
      <a class="tarjeta acceso" routerLink="/registro">
        <h2>Registro general</h2>
        <p>Para asistentes al evento. Recibirás tu asiento y un comprobante en PDF.</p>
      </a>
      <a class="tarjeta acceso" routerLink="/registro-especial">
        <h2>Registro especial</h2>
        <p>Para invitados especiales. Te enviaremos tu información por correo.</p>
      </a>
      <a class="tarjeta acceso" routerLink="/vehiculos/registro">
        <h2>Registro de vehículos</h2>
        <p>Registra tu vehículo con sus datos y una fotografía.</p>
      </a>
    </div>
  `,
  styles: `
    .intro { color: var(--texto-suave); margin-bottom: 20px; }
    .accesos { display: grid; grid-template-columns: repeat(3, 1fr); gap: 16px; }
    .acceso { text-decoration: none; color: var(--texto); display: block; }
    .acceso:hover { border-color: var(--acento); }
    .acceso h2 { color: var(--acento); }
    .acceso p { margin: 0; color: var(--texto-suave); }
    @media (max-width: 767px) { .accesos { grid-template-columns: 1fr; } }
  `,
})
export class InicioComponent {}
