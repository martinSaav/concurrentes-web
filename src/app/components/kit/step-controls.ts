import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { SteppedAnim } from '../detail/stepped';
import { injectText } from '../../i18n';
import { Icon } from './icon';
import { COMMON_EN, COMMON_ES } from './text';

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
    <button type="button" class="btn icon" (click)="anim().prev()" [disabled]="anim().index() < 0" [attr.aria-label]="t().prevStep">
      <app-icon name="prev" />
    </button>
    <button type="button" class="btn primary" (click)="anim().toggle()">
      @if (anim().playing()) {
        <app-icon name="pause" /> {{ t().pause }}
      } @else if (anim().finished()) {
        <app-icon name="reset" /> {{ t().replay }}
      } @else {
        <app-icon name="play" /> {{ t().play }}
      }
    </button>
    <button type="button" class="btn icon" (click)="anim().next()" [disabled]="anim().finished()" [attr.aria-label]="t().nextStep">
      <app-icon name="next" />
    </button>
    <div class="seg" role="group" [attr.aria-label]="t().speed">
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
  readonly t = injectText(COMMON_ES, COMMON_EN);

  label(s: number): string {
    return String(s).replace('.', this.t().decimal);
  }
}
