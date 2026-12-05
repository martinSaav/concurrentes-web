import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { SteppedAnim } from '../detail/stepped';
import { Icon } from './icon';

/**
 * Controles de las animaciones paso a paso: anterior, reproducir/pausa/repetir,
 * siguiente y velocidad. El widget se pasa a sí mismo: <app-step-controls [anim]="this" />
 */
@Component({
  selector: 'app-step-controls',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [Icon],
  host: { class: 'controls' },
  template: `
    <button type="button" class="btn icon" (click)="anim().prev()" [disabled]="anim().index() < 0" aria-label="Paso anterior">
      <app-icon name="prev" />
    </button>
    <button type="button" class="btn primary" (click)="anim().toggle()">
      @if (anim().playing()) {
        <app-icon name="pause" /> Pausa
      } @else if (anim().finished()) {
        <app-icon name="reset" /> Repetir
      } @else {
        <app-icon name="play" /> Reproducir
      }
    </button>
    <button type="button" class="btn icon" (click)="anim().next()" [disabled]="anim().finished()" aria-label="Paso siguiente">
      <app-icon name="next" />
    </button>
    <div class="seg" role="group" aria-label="Velocidad">
      @for (s of anim().speedOptions; track s) {
        <button type="button" [class.on]="anim().speed() === s" [attr.aria-pressed]="anim().speed() === s" (click)="anim().setSpeed(s)">
          {{ label(s) }}×
        </button>
      }
    </div>
  `,
})
export class StepControls {
  readonly anim = input.required<SteppedAnim>();

  label(s: number): string {
    return String(s).replace('.', ',');
  }
}
