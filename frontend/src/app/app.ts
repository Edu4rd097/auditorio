import { Component, signal } from '@angular/core';
import { RouterOutlet } from '@angular/router';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet],
  templateUrl: './app.html',
  styleUrl: './app.css',
  host: {
    '(window:online)': 'enLinea.set(true)',
    '(window:offline)': 'enLinea.set(false)',
  },
})
export class App {
  protected readonly enLinea = signal(typeof navigator === 'undefined' ? true : navigator.onLine);
}
