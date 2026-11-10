import { Component, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { SwUpdate } from '@angular/service-worker';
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
  private readonly sw = inject(SwUpdate, { optional: true });

  constructor() {
    const sw = this.sw;
    if (!sw?.isEnabled) return;
    sw.versionUpdates.pipe(takeUntilDestroyed()).subscribe((e) => {
      if (e.type === 'VERSION_READY') {
        void sw.activateUpdate().then(() => this.recargar());
      }
    });
    sw.unrecoverable.pipe(takeUntilDestroyed()).subscribe(() => this.recargar());
  }

  private recargar(): void {
    document.location.reload();
  }
}
