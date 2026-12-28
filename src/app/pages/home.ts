import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Section } from '../data/content';
import { I18n } from '../i18n';

const ES = {
  tag: 'Técnicas de Programación Concurrente · FIUBA · Resumen interactivo',
  title: 'Concurrencia',
  titleHi: 'sin miedo',
  sub:
    'El resumen completo de la materia, de los hilos y locks a los sistemas distribuidos, en Rust, con ' +
    '<strong>simulaciones interactivas</strong>: race conditions, semáforos, filósofos comensales, actores, ' +
    'elección de líder y two-phase commit.',
  all: 'Todas las secciones',
  topics: (n: number) => `${n} tema${n === 1 ? '' : 's'}`,
  anims: (n: number) => `${n} ${n === 1 ? 'animación' : 'animaciones'}`,
};
const EN: typeof ES = {
  tag: 'Concurrent Programming Techniques · FIUBA · Interactive summary',
  title: 'Fearless',
  titleHi: 'concurrency',
  sub:
    'The whole course in one place, from threads and locks to distributed systems, in Rust, with ' +
    '<strong>interactive simulations</strong>: race conditions, semaphores, dining philosophers, actors, ' +
    'leader election and two-phase commit.',
  all: 'All sections',
  topics: (n: number) => `${n} topic${n === 1 ? '' : 's'}`,
  anims: (n: number) => `${n} animation${n === 1 ? '' : 's'}`,
};

@Component({
  selector: 'app-home',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink],
  template: `
    <div class="hero">
      <div class="hero-tag">{{ t().tag }}</div>
      <h1>{{ t().title }} <span class="grad">{{ t().titleHi }}</span></h1>
      <p class="sub" [innerHTML]="t().sub"></p>
      <div class="stack">
        @for (s of sections(); track s.slug) {
          <a class="layer" [routerLink]="['/s', s.slug]" [style.--c]="s.color">
            <span class="icon">{{ s.icon }}</span>
            <span class="name">{{ s.title }}</span>
            <span class="arrow">→</span>
          </a>
        }
      </div>
    </div>

    <h2 class="grid-title">{{ t().all }}</h2>
    <div class="grid">
      @for (s of sections(); track s.slug) {
        <a class="card" [routerLink]="['/s', s.slug]" [style.--c]="s.color">
          <div class="card-top">
            <span class="card-icon">{{ s.icon }}</span>
            <span class="chip">{{ s.tag }}</span>
          </div>
          <div class="card-title">{{ s.title }}</div>
          <div class="card-tag">{{ s.tagline }}</div>
          <div class="card-meta">
            {{ t().topics(s.topics.length) }}
            @if (animCount(s); as n) {
              · {{ t().anims(n) }} ▶
            }
          </div>
        </a>
      }
    </div>
  `,
  styles: `
    .hero {
      text-align: center;
      padding: 40px 16px 26px;
      max-width: 880px;
      margin: 0 auto;
    }
    .hero-tag {
      display: inline-block;
      font-size: 0.8rem;
      color: var(--text-dim);
      border: 1px solid var(--border);
      background: var(--panel);
      border-radius: 20px;
      padding: 5px 14px;
      margin-bottom: 18px;
    }
    h1 { font-size: clamp(2rem, 5vw, 3.2rem); margin: 0 0 14px; line-height: 1.15; }
    .grad {
      background: linear-gradient(90deg, #f0883e, #ef5350, #a78bfa);
      -webkit-background-clip: text;
      background-clip: text;
      color: transparent;
    }
    .sub { color: var(--text-dim); font-size: 1.05rem; max-width: 640px; margin: 0 auto 28px; }
    .sub strong { color: var(--text); }

    .stack { display: flex; flex-direction: column; gap: 6px; max-width: 480px; margin: 0 auto; }
    .layer {
      display: flex;
      align-items: center;
      gap: 12px;
      background: var(--panel);
      border: 1px solid var(--border);
      border-left: 4px solid var(--c);
      border-radius: 10px;
      padding: 11px 18px;
      color: var(--text);
      font-weight: 600;
      transition: transform 0.15s, border-color 0.15s, background 0.15s;
    }
    .layer:hover { transform: translateX(6px); background: var(--panel-2); border-color: var(--c); }
    .layer .icon { font-size: 1.2rem; }
    .layer .arrow { margin-left: auto; color: var(--c); }

    .grid-title { max-width: 1180px; margin: 40px auto 14px; padding: 0 16px; }
    .grid {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(300px, 1fr));
      gap: 14px;
      max-width: 1180px;
      margin: 0 auto 56px;
      padding: 0 16px;
    }
    .card {
      background: var(--panel);
      border: 1px solid var(--border);
      border-radius: var(--radius);
      padding: 18px;
      color: var(--text);
      display: flex;
      flex-direction: column;
      gap: 8px;
      transition: transform 0.15s, border-color 0.15s, box-shadow 0.15s;
    }
    .card:hover {
      transform: translateY(-3px);
      border-color: var(--c);
      box-shadow: 0 8px 24px rgba(0, 0, 0, 0.35);
    }
    .card-top { display: flex; justify-content: space-between; align-items: center; }
    .card-icon { font-size: 1.6rem; }
    .chip {
      font-size: 0.7rem;
      color: var(--c);
      border: 1px solid var(--c);
      border-radius: 12px;
      padding: 2px 9px;
      opacity: 0.9;
    }
    .card-title { font-weight: 700; font-size: 1.1rem; }
    .card-tag { color: var(--text-dim); font-size: 0.87rem; flex: 1; }
    .card-meta { color: var(--c); font-size: 0.8rem; font-weight: 600; }
  `,
})
export class Home {
  private readonly i18n = inject(I18n);
  readonly sections = this.i18n.sections;
  readonly t = computed(() => (this.i18n.lang() === 'en' ? EN : ES));

  animCount(s: Section): number {
    // el quiz también es un widget, pero no una animación
    return s.topics.filter((t) => t.widget && t.widget !== 'quiz-detail').length;
  }
}
