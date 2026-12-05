import { ChangeDetectionStrategy, Component, ElementRef, OnDestroy, afterRenderEffect, computed, signal, viewChild } from '@angular/core';
import { Icon } from '../kit/icon';

type DMode = 'central' | 'token';
type View = 'seq' | 'topo';
type CState = 'idle' | 'want' | 'cs';
type MsgType = 'REQ' | 'GRANT' | 'REL' | 'TOKEN';

interface Peer {
  id: number;
  alive: boolean;
  state: CState;
}

interface Msg {
  from: number;
  to: number;
  type: MsgType;
}

/** una fila del diagrama de secuencia: un mensaje entregado o un evento local de un nodo */
interface Row {
  id: number;
  kind: 'msg' | 'local';
  from: number;
  to: number;
  type?: MsgType;
  lost?: boolean;
  text: string;
  states: CState[];
  alive: boolean[];
}

const N = 5;
const VISIBLE = 9; // filas visibles a la vez del diagrama de secuencia (el resto se scrollea)
const ROW_H = 34;
const PAD = 6; // margen arriba y abajo de las filas
const SEQ_W = 640;
const HEAD_H = 46; // la franja fija con los nodos
const BODY_MIN_H = PAD * 2 + VISIBLE * ROW_H;
const STEP_MS = 1100;

const TYPE_LABEL: Record<MsgType, string> = { REQ: 'REQUEST', GRANT: 'GRANT', REL: 'RELEASE', TOKEN: 'TOKEN' };

/** un pedido del guion: el nodo quiere entrar; whenCs = espera a que haya alguien adentro */
interface Cue {
  id: number;
  whenCs?: boolean;
}

/**
 * La ronda de demostración que corre Reproducir y que termina sola. Centralizado: N1 entra y,
 * mientras está adentro, N2 y N3 se encolan y pasan en orden FIFO. Token ring: N3 espera a que
 * le llegue el token (pases en vano) y N1 pide mientras N3 está adentro.
 */
const SCRIPT: Record<DMode, Cue[]> = {
  central: [{ id: 1 }, { id: 2, whenCs: true }, { id: 3, whenCs: true }],
  token: [{ id: 3 }, { id: 1, whenCs: true }],
};

/**
 * Exclusión mutua distribuida (centralizedmutex.rs / tokenring.rs), paso a paso:
 * cada paso entrega un mensaje o es un evento local, y queda como una fila del
 * diagrama de secuencia (el formato de los finales). La vista de topología muestra
 * el mismo estado sobre la red. Se puede tirar al coordinador (SPOF) o al nodo que
 * tiene el token (token perdido). Reproducir corre una ronda guionada y se pausa solo
 * cuando no queda nada en curso.
 */
@Component({
  selector: 'app-distmutex-detail',
  imports: [Icon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="anim">
      <div class="head">
        <div class="titles">
          <div class="title">Exclusión mutua distribuida: coordinador vs token ring</div>
          <div class="caption">
            Cada paso es un mensaje o un evento de un nodo. Click en un nodo: quiere entrar a la sección crítica.
            Click en {{ mode() === 'central' ? 'el coordinador' : 'el nodo que tiene el token' }}: se cae.
          </div>
        </div>
      </div>

      <div class="toolbar">
        <button type="button" class="btn primary" (click)="toggleRun()">
          @if (running()) { <app-icon name="pause" /> Pausa } @else { <app-icon name="play" /> Reproducir }
        </button>
        <button type="button" class="btn" (click)="step()" [disabled]="running()">
          <app-icon name="next" /> Paso
        </button>
        <button type="button" class="btn" (click)="reset()">
          <app-icon name="reset" /> Reiniciar
        </button>
        <div class="seg" role="group" aria-label="Algoritmo">
          <button type="button" [class.on]="mode() === 'central'" [attr.aria-pressed]="mode() === 'central'" (click)="setMode('central')">Centralizado</button>
          <button type="button" [class.on]="mode() === 'token'" [attr.aria-pressed]="mode() === 'token'" (click)="setMode('token')">Token ring</button>
        </div>
      </div>

      <div class="board">
        <div class="stage">
          <div class="tabs" role="tablist" aria-label="Vista">
            <button type="button" role="tab" [class.on]="view() === 'topo'" [attr.aria-selected]="view() === 'topo'" (click)="setView('topo')">Topología</button>
            <button type="button" role="tab" [class.on]="view() === 'seq'" [attr.aria-selected]="view() === 'seq'" (click)="setView('seq')">Secuencia</button>
          </div>

          <div class="scroll">
          @if (view() === 'seq') {
            <div class="seqwrap">
            <!-- encabezados fijos (clickeables): no se van al scrollear -->
            <div class="seq-head">
              <svg class="seq" [attr.viewBox]="'0 0 ' + seqW + ' ' + headH">
                @for (c of columns(); track c.id) {
                  <g class="head-node" role="button" tabindex="0" [attr.aria-label]="nodeAction(c.id)"
                     (click)="clickNode(c.id)" (keydown.enter)="clickNode(c.id)" (keydown.space)="clickNode(c.id); $event.preventDefault()">
                    <rect [attr.x]="c.x - 48" y="8" width="96" height="34" rx="7" [attr.class]="'hn ' + nodeCls(c.id)" />
                    <text [attr.x]="c.x" y="30" text-anchor="middle" [attr.class]="'hn-t ' + nodeCls(c.id)">{{ c.label }}</text>
                  </g>
                }
              </svg>
            </div>
            <!-- todas las filas: alto fijo y scroll vertical, sigue a la más nueva -->
            <div class="seq-body" #seqBody (scroll)="onSeqScroll()" [style.aspect-ratio]="seqW + ' / ' + bodyMinH">
            <svg class="seq" [attr.viewBox]="'0 0 ' + seqW + ' ' + bodyH()">
              <defs>
                <marker id="dm-h-REQ" orient="auto" viewBox="0 0 8 8" markerWidth="5" markerHeight="5" refX="7" refY="4"><path d="M0 0 L8 4 L0 8 Z" fill="#9aa7b5" /></marker>
                <marker id="dm-h-REL" orient="auto" viewBox="0 0 8 8" markerWidth="5" markerHeight="5" refX="7" refY="4"><path d="M0 0 L8 4 L0 8 Z" fill="#9aa7b5" /></marker>
                <marker id="dm-h-GRANT" orient="auto" viewBox="0 0 8 8" markerWidth="5" markerHeight="5" refX="7" refY="4"><path d="M0 0 L8 4 L0 8 Z" fill="#4c8dff" /></marker>
                <marker id="dm-h-TOKEN" orient="auto" viewBox="0 0 8 8" markerWidth="5" markerHeight="5" refX="7" refY="4"><path d="M0 0 L8 4 L0 8 Z" fill="#f0c674" /></marker>
              </defs>

              <!-- líneas de vida -->
              @for (c of columns(); track c.id) {
                <line [attr.x1]="c.x" [attr.x2]="c.x" y1="0" [attr.y2]="bodyH()" class="lifeline" />
              }

              <!-- barras de estado: en la CS (llena) o esperando (fina) -->
              @for (b of bars(); track $index) {
                <rect [attr.x]="b.x" [attr.y]="b.y" [attr.width]="b.w" [attr.height]="rowH" [attr.class]="'bar ' + b.cls" />
              }

              <!-- filas -->
              @for (r of seqRows(); track r.id) {
                <g [class.fresh]="r.fresh">
                  @if (r.kind === 'msg') {
                    <g class="shaft" [style.transform-origin]="r.origin">
                      <line [attr.x1]="r.x1" [attr.x2]="r.x2" [attr.y1]="r.y" [attr.y2]="r.y" [attr.class]="'msg ' + r.cls"
                            [attr.marker-end]="r.lost ? null : 'url(#dm-h-' + r.type + ')'" />
                    </g>
                    @if (r.lost) {
                      <text [attr.x]="r.x2" [attr.y]="r.y + 5" text-anchor="middle" class="lost-x">×</text>
                    }
                    <text [attr.x]="r.lx" [attr.y]="r.y - 7" text-anchor="middle" [attr.class]="'mlabel ' + r.cls">
                      <tspan class="num">{{ r.id }}</tspan> {{ r.typeLabel }}
                    </text>
                  } @else {
                    <circle [attr.cx]="r.x1" [attr.cy]="r.y" r="4" class="ev-dot" />
                    <text [attr.x]="r.tx" [attr.y]="r.y + 4" [attr.text-anchor]="r.anchor" class="ev-text">{{ r.short }}</text>
                  }
                </g>
              }

              @if (rows().length === 0) {
                <text [attr.x]="seqW / 2" y="60" text-anchor="middle" class="empty">
                  Tocá Paso o Reproducir: cada paso agrega una fila.
                </text>
              }
            </svg>
            </div>
            </div>
          } @else {
            <svg class="topo" viewBox="0 0 480 260">
              <defs>
                <marker id="dm-t-req" orient="auto" viewBox="0 0 8 8" markerWidth="5" markerHeight="5" refX="7" refY="4"><path d="M0 0 L8 4 L0 8 Z" fill="#9aa7b5" /></marker>
                <marker id="dm-t-grant" orient="auto" viewBox="0 0 8 8" markerWidth="5" markerHeight="5" refX="7" refY="4"><path d="M0 0 L8 4 L0 8 Z" fill="#4c8dff" /></marker>
                <marker id="dm-t-token" orient="auto" viewBox="0 0 8 8" markerWidth="5" markerHeight="5" refX="7" refY="4"><path d="M0 0 L8 4 L0 8 Z" fill="#f0c674" /></marker>
              </defs>
              @for (e of edges(); track $index) {
                <line [attr.x1]="e.x1" [attr.y1]="e.y1" [attr.x2]="e.x2" [attr.y2]="e.y2" class="edge" />
              }
              @if (lastArrow(); as a) {
                <line [attr.x1]="a.x1" [attr.y1]="a.y1" [attr.x2]="a.x2" [attr.y2]="a.y2" [attr.class]="'msg ' + a.cls"
                      [attr.marker-end]="a.lost ? null : 'url(#dm-t-' + a.cls + ')'" />
                <text [attr.x]="a.lx" [attr.y]="a.ly" [attr.text-anchor]="a.anchor" [attr.class]="'mlabel ' + a.cls">
                  <tspan class="num">{{ a.id }}</tspan> {{ a.typeLabel }}
                </text>
              }
              @for (n of topoNodes(); track n.id) {
                <g class="head-node" role="button" tabindex="0" [attr.aria-label]="nodeAction(n.id)"
                   (click)="clickNode(n.id)" (keydown.enter)="clickNode(n.id)" (keydown.space)="clickNode(n.id); $event.preventDefault()">
                  <rect [attr.x]="n.x - 48" [attr.y]="n.y - 21" width="96" height="42" rx="8" [attr.class]="'hn ' + nodeCls(n.id)" />
                  <text [attr.x]="n.x" [attr.y]="n.y - 3" text-anchor="middle" [attr.class]="'hn-t ' + nodeCls(n.id)">{{ n.label }}</text>
                  <text [attr.x]="n.x" [attr.y]="n.y + 12" text-anchor="middle" [attr.class]="'hn-s ' + nodeCls(n.id)">{{ n.sub }}</text>
                  @if (mode() === 'token' && tokenAt() === n.id) {
                    <rect [attr.x]="n.x + 36" [attr.y]="n.y - 30" width="22" height="18" rx="9" class="tok" />
                    <text [attr.x]="n.x + 47" [attr.y]="n.y - 17" text-anchor="middle" class="tok-t">T</text>
                  }
                </g>
              }
            </svg>
          }
          </div>

          @if (roundOver() && !alert()) {
            <div class="hint" role="status">
              Se pausó solo: no queda nada en curso. Click en un nodo para pedir la sección crítica, o Reproducir para otra ronda.
            </div>
          }
          @if (alert(); as al) {
            <div class="alert" role="status">
              <span>{{ al }}</span>
              @if (mode() === 'token' && tokenLost()) {
                <button type="button" class="btn small" (click)="regenToken()">Regenerar token</button>
              }
            </div>
          }
        </div>

        <aside class="side">
          <div class="stats">
            <div class="stat"><div class="s-k">Accesos</div><div class="s-v">{{ csCount() }}</div></div>
            <div class="stat"><div class="s-k">Mensajes</div><div class="s-v">{{ msgCount() }}</div></div>
            @if (mode() === 'central') {
              <div class="stat"><div class="s-k">Msgs / acceso</div><div class="s-v">{{ msgsPerCs() }}</div></div>
            } @else {
              <div class="stat"><div class="s-k">Pases en vano</div><div class="s-v">{{ idleHops() }}</div></div>
            }
          </div>

          <div class="panel">
            @if (mode() === 'central') {
              <div class="p-title">Cola del coordinador</div>
              @if (queue().length === 0) {
                <div class="muted">vacía</div>
              } @else {
                <div class="chips">
                  @for (q of queue(); track q; let i = $index) {
                    <span class="chip want"><b>{{ i + 1 }}</b> N{{ q }}</span>
                  }
                </div>
              }
              <div class="muted small">En la CS: {{ holderView() }}</div>
            } @else {
              <div class="p-title">Token</div>
              <div class="muted">{{ tokenLost() ? 'perdido' : tokenAt() === null ? 'viajando' : 'en N' + tokenAt() }}</div>
            }
          </div>

          <div class="panel">
            <div class="p-title">Registro</div>
            <ol class="log" #log (scroll)="onLogScroll()">
              @if (rows().length === 0) {
                <li>Todavía no pasó nada.</li>
              }
              @for (r of rows(); track r.id; let last = $last) {
                <li [class.now]="last">
                  <span class="l-n">{{ r.id }}</span>
                  <span>{{ r.text }}</span>
                </li>
              }
            </ol>
          </div>

          <div class="legend">
            <span class="chip">LIBRE</span>
            <span class="chip want">ESPERANDO</span>
            <span class="chip act">EN LA CS</span>
            <span class="chip dead">CAÍDO</span>
          </div>
          <div class="note">
            @if (mode() === 'central') {
              <b>Centralizado</b>: 3 mensajes por acceso (REQUEST, GRANT, RELEASE) y cola FIFO justa.
              Pero el coordinador es cuello de botella y <b>single point of failure</b>.
            } @else {
              <b>Token ring</b>: entra solo quien tiene el token, sin coordinador.
              Pero el token circula <b>aunque nadie quiera entrar</b>, y si se cae quien lo tiene hay que detectarlo y regenerarlo sin que queden dos.
            }
          </div>
        </aside>
      </div>
    </div>
  `,
  styles: `
    .toolbar { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; margin-bottom: 12px; }
    .toolbar .seg { margin-left: auto; }

    .board { display: flex; gap: 12px; align-items: stretch; }
    .stage { flex: 1; padding-bottom: 8px; }
    /* el panel crece con el registro de la derecha: el diagrama queda centrado, no pegado arriba */
    .scroll { flex: 1; display: flex; align-items: center; }
    .tabs { display: flex; gap: 4px; margin-bottom: 6px; }
    .tabs button { background: transparent; border: none; border-bottom: 2px solid transparent; color: var(--text-dim); padding: 4px 8px 6px; cursor: pointer; font: inherit; font-size: 0.8rem; font-weight: 600; }
    .tabs button.on { color: var(--text); border-bottom-color: var(--st-act); }
    /* tamaño natural (o apenas más): estirados a todo el ancho quedaban gigantes */
    .seq, .topo { display: block; width: 100%; height: auto; margin: 0 auto; }
    .seqwrap { width: 100%; max-width: 660px; margin: 0 auto; }
    /* la cabecera reserva el mismo hueco que la barra de scroll del cuerpo: las columnas coinciden */
    .seq-head, .seq-body { scrollbar-gutter: stable; scrollbar-width: thin; scrollbar-color: #3a4554 transparent; }
    .seq-head { overflow: hidden; }
    .seq-body { overflow-x: hidden; overflow-y: auto; }
    .topo { max-width: 520px; }

    .lifeline { stroke: #3a4554; stroke-width: 1.5; stroke-dasharray: 3 5; }
    .bar.cs { fill: #4c8dff; }
    .bar.want { fill: #e0a43a; opacity: 0.85; }
    .bar.dead { fill: var(--st-dead); opacity: 0.55; }
    .msg { stroke-width: 2; }
    .msg.req { stroke: #9aa7b5; }
    .msg.grant { stroke: #4c8dff; stroke-dasharray: 6 5; }
    .msg.token { stroke: #f0c674; stroke-width: 2.5; }
    .msg.lost { stroke: var(--st-dead); stroke-dasharray: 3 4; }
    .mlabel { font-family: Consolas, 'JetBrains Mono', monospace; font-size: 11px; font-weight: 700; }
    .mlabel.req { fill: #c3ccd6; }
    .mlabel.grant { fill: #7fb0ff; }
    .mlabel.token { fill: #f0c674; }
    .mlabel.lost { fill: var(--st-dead-fg); }
    .mlabel .num { fill: #8b97a6; }
    .lost-x { fill: var(--st-dead); font-size: 18px; font-weight: 800; }
    .ev-dot { fill: #e6edf3; }
    .ev-text { fill: #a8b3c0; font-size: 11px; }
    /* halo del color del fondo: el texto se lee aunque cruce una línea de vida */
    .ev-text, .mlabel { paint-order: stroke; stroke: #121820; stroke-width: 3px; stroke-linejoin: round; }
    .empty { fill: #8b97a6; font-size: 13px; }

    .head-node { cursor: pointer; outline: none; }
    .head-node:focus-visible .hn { stroke: #fff; stroke-width: 2; }
    .hn { fill: #161c24; stroke: #2f3a48; stroke-width: 1; }
    .hn.coord { fill: #e6edf3; stroke: #e6edf3; }
    .hn.want { fill: #241c0c; stroke: #e0a43a; stroke-dasharray: 4 3; stroke-width: 1.5; }
    .hn.cs { fill: #13254a; stroke: #4c8dff; stroke-width: 2; }
    .hn.dead { fill: #2a1518; stroke: var(--st-dead); stroke-dasharray: 3 3; }
    .hn-t { fill: #e6edf3; font-size: 13px; font-weight: 700; }
    .hn-t.coord { fill: #0f1419; }
    .hn-t.dead { fill: var(--st-dead-fg); }
    .hn-s { fill: #8b97a6; font-size: 9.5px; font-weight: 700; letter-spacing: 0.06em; }
    .hn-s.coord { fill: #7a5200; font-family: Consolas, monospace; letter-spacing: 0; }
    .hn-s.want { fill: #f0c674; }
    .hn-s.cs { fill: #9cc0ff; }
    .hn-s.dead { fill: var(--st-dead-fg); }
    .edge { stroke: #2f3a48; stroke-width: 1.5; stroke-dasharray: 2 5; }
    .tok { fill: #f0c674; }
    .tok-t { fill: #0f1419; font-size: 11px; font-weight: 800; }

    /* la fila nueva entra animada: la flecha crece desde quien manda */
    .fresh .shaft { transform-box: fill-box; animation: dm-grow 0.45s ease-out both; }
    .fresh { animation: dm-fade 0.3s ease-out both; }
    @keyframes dm-grow { from { transform: scaleX(0); } to { transform: scaleX(1); } }
    @keyframes dm-fade { from { opacity: 0; } to { opacity: 1; } }
    @media (prefers-reduced-motion: reduce) { .fresh, .fresh .shaft { animation: none; } }

    .side { width: 270px; flex-shrink: 0; }
    .stats { grid-template-columns: repeat(3, minmax(0, 1fr)); }
    .muted { color: var(--text-dim); font-size: 0.8rem; }
    .muted.small { font-size: 0.74rem; margin-top: 6px; }
    .chips { display: flex; flex-wrap: wrap; gap: 5px; }
    /* alto fijo: el widget no cambia de tamaño mientras corre. Se scrollea para ver lo
       anterior y sigue solo a lo más nuevo, salvo que hayas subido a leer */
    .log { list-style: none; margin: 0 -6px; padding: 0; height: 196px; overflow-x: hidden; overflow-y: auto; display: flex; flex-direction: column; gap: 3px; scrollbar-width: thin; scrollbar-color: #3a4554 transparent; }
    .log li { flex-shrink: 0; display: flex; gap: 8px; padding: 3px 6px; border-radius: 5px; font-size: 0.74rem; line-height: 1.35; color: var(--text-dim); }
    .log li.now { background: #1d2635; color: var(--text); }
    .l-n { font-family: Consolas, monospace; color: #8b97a6; min-width: 18px; text-align: right; }
    .hint { margin-top: 8px; padding: 8px 12px; border: 1px solid var(--w-line); border-radius: 8px; background: var(--w-card); font-size: 0.8rem; line-height: 1.45; color: var(--text-dim); }
    .note { font-size: 0.72rem; line-height: 1.5; color: var(--text-dim); }
    .note b { color: var(--text); }

    @media (max-width: 760px) {
      .board { flex-direction: column; }
      .side { width: 100%; }
      .toolbar .seg { margin-left: 0; }
      /* en el celular el diagrama no se achica hasta ser ilegible: se scrollea de costado */
      .scroll { overflow-x: auto; }
      .seqwrap { min-width: 560px; }
      .topo { min-width: 440px; }
    }
  `,
})
export class DistmutexDetail implements OnDestroy {
  readonly seqW = SEQ_W;
  readonly headH = HEAD_H;
  readonly bodyMinH = BODY_MIN_H;
  readonly rowH = ROW_H;

  readonly running = signal(false);
  readonly mode = signal<DMode>('central');
  readonly view = signal<View>('topo');
  readonly peers = signal<Peer[]>(this.fresh());
  readonly rows = signal<Row[]>([]);
  readonly queue = signal<number[]>([]); // cola del coordinador
  readonly holder = signal<number | null>(null); // a quién le dio la CS el coordinador
  readonly tokenAt = signal<number | null>(null); // token estacionado en un nodo
  readonly tokenLost = signal(false);
  readonly csCount = signal(0);
  readonly msgCount = signal(0);
  readonly idleHops = signal(0);
  /** la corrida se pausó sola porque no quedaba nada en curso */
  readonly roundOver = signal(false);

  private pending: Msg[] = []; // mensajes enviados que todavía no llegaron
  private script: Cue[] = []; // lo que falta del guion de la ronda
  private stickLog = true; // el registro sigue a la última fila
  private stickSeq = true; // el diagrama de secuencia también
  private readonly logRef = viewChild<ElementRef<HTMLOListElement>>('log');
  private readonly seqRef = viewChild<ElementRef<HTMLDivElement>>('seqBody');

  constructor() {
    afterRenderEffect(() => {
      this.rows();
      const log = this.logRef()?.nativeElement;
      if (log && this.stickLog) log.scrollTop = log.scrollHeight;
      // seqRef cambia al abrir la pestaña: arranca mostrando lo más nuevo
      const body = this.seqRef()?.nativeElement;
      if (body && this.stickSeq) body.scrollTop = body.scrollHeight;
    });
  }
  private nextId = 1;
  private rafId = 0;
  private lastTs = 0;
  private acc = 0;

  /* ------------------------------------------------------------------ */
  /* geometría                                                           */
  /* ------------------------------------------------------------------ */

  /** orden de las columnas: en centralizado el coordinador va al medio */
  readonly columns = computed(() => {
    const order = this.mode() === 'central' ? [1, 2, 0, 3, 4] : [0, 1, 2, 3, 4];
    return order.map((id, k) => ({ id, x: 72 + k * 124, label: this.label(id) }));
  });

  private colX(id: number): number {
    return this.columns().find((c) => c.id === id)!.x;
  }

  /** alto del cuerpo: como mínimo VISIBLE filas, y crece con cada fila nueva */
  readonly bodyH = computed(() => PAD * 2 + Math.max(VISIBLE, this.rows().length) * ROW_H);

  readonly seqRows = computed(() => {
    const all = this.rows();
    const newest = all.length ? all[all.length - 1].id : -1;
    return all.map((r, v) => {
      const y = PAD + v * ROW_H + ROW_H / 2;
      const xa = this.colX(r.from);
      const xb = this.colX(r.to);
      const right = xb > xa;
      const cls = r.lost ? 'lost' : r.type === 'GRANT' ? 'grant' : r.type === 'TOKEN' ? 'token' : 'req';
      // en el último nodo de la derecha, el texto del evento va a la izquierda
      const lastCol = xa >= 72 + 4 * 124;
      return {
        ...r,
        y,
        x1: r.kind === 'msg' ? xa + (right ? 7 : -7) : xa,
        x2: right ? xb - 9 : xb + 9,
        lx: (xa + xb) / 2,
        origin: right ? 'left center' : 'right center',
        cls,
        typeLabel: r.type ? TYPE_LABEL[r.type] + (r.lost ? ' (perdido)' : '') : '',
        tx: lastCol ? xa - 10 : xa + 10,
        anchor: lastCol ? 'end' : 'start',
        short: this.shortText(r),
        fresh: r.id === newest,
      };
    });
  });

  /** un segmento por fila y nodo: en la CS, esperando o caído */
  readonly bars = computed(() => {
    const out: { x: number; y: number; w: number; cls: string }[] = [];
    this.rows().forEach((r, v) => {
      const y = PAD + v * ROW_H;
      for (const c of this.columns()) {
        if (!r.alive[c.id]) out.push({ x: c.x - 2, y, w: 4, cls: 'dead' });
        else if (r.states[c.id] === 'cs') out.push({ x: c.x - 5, y, w: 10, cls: 'cs' });
        else if (r.states[c.id] === 'want') out.push({ x: c.x - 2, y, w: 4, cls: 'want' });
      }
    });
    return out;
  });

  private readonly topoPos = computed(() => {
    if (this.mode() === 'central') {
      // enlaces horizontales de 80: entra la etiqueta de la flecha sin pisar las cajas
      return { 0: [240, 130], 1: [240, 34], 2: [64, 130], 3: [240, 226], 4: [416, 130] } as Record<number, number[]>;
    }
    const pos: Record<number, number[]> = {};
    for (let k = 0; k < N; k++) {
      const a = -Math.PI / 2 + (k * 2 * Math.PI) / N;
      pos[k] = [240 + 160 * Math.cos(a), 136 + 104 * Math.sin(a)];
    }
    return pos;
  });

  readonly topoNodes = computed(() => {
    const pos = this.topoPos();
    const ps = this.peers();
    return ps.map((p) => ({
      id: p.id,
      x: pos[p.id][0],
      y: pos[p.id][1],
      label: this.label(p.id),
      sub: this.subLabel(p),
    }));
  });

  readonly edges = computed(() => {
    const pos = this.topoPos();
    const pairs = this.mode() === 'central' ? [1, 2, 3, 4].map((i) => [0, i]) : [0, 1, 2, 3, 4].map((i) => [i, (i + 1) % N]);
    return pairs.map(([a, b]) => ({ x1: pos[a][0], y1: pos[a][1], x2: pos[b][0], y2: pos[b][1] }));
  });

  /** el último mensaje, dibujado sobre la topología */
  readonly lastArrow = computed(() => {
    const r = [...this.rows()].reverse().find((x) => x.kind === 'msg');
    if (!r) return null;
    const pos = this.topoPos();
    const [ax, ay] = pos[r.from];
    const [bx, by] = pos[r.to];
    const len = Math.hypot(bx - ax, by - ay) || 1;
    const ux = (bx - ax) / len;
    const uy = (by - ay) / len;
    // recortar en el borde de cada caja (96×42) y separar un poco del enlace
    const cut = (dx: number, dy: number) => Math.min(48 / Math.max(Math.abs(dx), 0.01), 21 / Math.max(Math.abs(dy), 0.01));
    const ca = cut(ux, uy) + 4;
    const cb = cut(ux, uy) + 6;
    const off = 7;
    const px = -uy * off;
    const py = ux * off;
    return {
      id: r.id,
      lost: !!r.lost,
      cls: r.lost ? 'lost' : r.type === 'GRANT' ? 'grant' : r.type === 'TOKEN' ? 'token' : 'req',
      // sin "(perdido)": en los enlaces cortos no entra; ya lo dicen el rojo y la falta de punta
      typeLabel: TYPE_LABEL[r.type!],
      x1: ax + ux * ca + px,
      y1: ay + uy * ca + py,
      x2: bx - ux * cb + px,
      y2: by - uy * cb + py,
      // la etiqueta va del lado hacia el que se corrió la flecha, sin taparla
      lx: (ax + bx) / 2 + px * 2,
      ly: (ay + by) / 2 + py * 2 + 4,
      anchor: px > 1 ? 'start' : px < -1 ? 'end' : 'middle',
    };
  });

  /* ------------------------------------------------------------------ */
  /* vistas derivadas                                                    */
  /* ------------------------------------------------------------------ */

  readonly msgsPerCs = computed(() => (this.csCount() === 0 ? '—' : (this.msgCount() / this.csCount()).toFixed(1).replace('.', ',')));
  readonly holderView = computed(() => (this.holder() === null ? 'nadie' : 'N' + this.holder()));

  readonly alert = computed(() => {
    if (this.mode() === 'central' && !this.peers()[0].alive) {
      return 'El coordinador está caído: es un single point of failure y nadie puede entrar a la sección crítica.';
    }
    if (this.mode() === 'token' && this.tokenLost()) {
      return 'Token perdido: se cayó el nodo que lo tenía, y sin token nadie entra a la sección crítica.';
    }
    return null;
  });

  label(id: number): string {
    return this.mode() === 'central' && id === 0 ? 'Coordinador' : 'N' + id;
  }

  private subLabel(p: Peer): string {
    if (!p.alive) return 'CAÍDO';
    if (this.mode() === 'central' && p.id === 0) {
      return this.queue().length ? 'cola: [' + this.queue().map((q) => 'N' + q).join(', ') + ']' : 'cola vacía';
    }
    return p.state === 'cs' ? 'EN LA CS' : p.state === 'want' ? 'ESPERANDO' : 'LIBRE';
  }

  nodeCls(id: number): string {
    const p = this.peers()[id];
    if (!p.alive) return 'dead';
    if (this.mode() === 'central' && id === 0) return 'coord';
    return p.state === 'cs' ? 'cs' : p.state === 'want' ? 'want' : '';
  }

  nodeAction(id: number): string {
    const p = this.peers()[id];
    const name = this.label(id);
    if (!p.alive) return `${name}, caído: click para que vuelva`;
    if (this.mode() === 'central' && id === 0) return `${name}: click para tirarlo`;
    if (this.mode() === 'token' && this.tokenAt() === id) return `${name}, tiene el token: click para tirarlo`;
    return p.state === 'idle' ? `${name}: click para que quiera entrar a la sección crítica` : `${name}`;
  }

  private shortText(r: Row): string {
    // el texto corto de un evento local, junto a la línea de vida
    return r.text.replace(/^(Coordinador|N\d)\s*/, '');
  }

  /* ------------------------------------------------------------------ */
  /* simulación                                                          */
  /* ------------------------------------------------------------------ */

  private fresh(): Peer[] {
    return Array.from({ length: N }, (_, id) => ({ id, alive: true, state: 'idle' as CState }));
  }

  private addRow(r: Omit<Row, 'id' | 'states' | 'alive'>): void {
    const ps = this.peers();
    const row: Row = { ...r, id: this.nextId++, states: ps.map((p) => p.state), alive: ps.map((p) => p.alive) };
    this.rows.update((rs) => [...rs.slice(-199), row]);
  }

  private setPeer(id: number, patch: Partial<Peer>): void {
    this.peers.update((ps) => ps.map((p) => (p.id === id ? { ...p, ...patch } : p)));
  }

  private send(from: number, to: number, type: MsgType): void {
    this.pending.push({ from, to, type });
    this.msgCount.update((m) => m + 1);
  }

  private clients(): Peer[] {
    return this.peers().filter((p) => p.alive && !(this.mode() === 'central' && p.id === 0));
  }

  /** un nodo quiere entrar: en centralizado manda REQUEST; en token ring espera el token */
  private want(id: number): void {
    this.setPeer(id, { state: 'want' });
    if (this.mode() === 'central') {
      this.addRow({ kind: 'local', from: id, to: id, text: `N${id} quiere entrar` });
      this.send(id, 0, 'REQ');
    } else {
      this.addRow({ kind: 'local', from: id, to: id, text: `N${id} quiere entrar, espera el token` });
    }
  }

  /**
   * avanza un paso: una fila nueva en el diagrama. Si no quedaba nada en curso arranca otra
   * ronda del guion, y si después del paso ya no queda nada, la corrida se pausa sola.
   */
  step(): void {
    if (!this.canProgress()) this.newRound();
    this.roundOver.set(false);
    if (this.mode() === 'central') this.stepCentral();
    else this.stepToken();
    if (!this.canProgress()) this.finishRound();
  }

  /** queda algo por hacer: un mensaje en viaje, un pedido del guion o alguien adentro o esperando */
  private canProgress(): boolean {
    if (this.mode() === 'token' && this.tokenLost()) return false;
    if (this.pending.length > 0) return true;
    if (this.mode() === 'central') {
      // con el coordinador caído, los que esperan no avanzan solos
      return this.script.length > 0 || this.clients().some((p) => p.state === 'cs');
    }
    if (this.tokenAt() === null) return false;
    return this.script.length > 0 || this.clients().some((p) => p.state !== 'idle');
  }

  private newRound(): void {
    if (this.mode() === 'token' && this.tokenLost()) return;
    this.script = SCRIPT[this.mode()].map((c) => ({ ...c }));
  }

  private finishRound(): void {
    this.roundOver.set(true);
    if (this.running()) this.toggleRun();
  }

  /** el próximo pedido del guion, si ya le toca (o si no hay otra cosa para hacer) */
  private takeCue(force: boolean): boolean {
    const someoneIn = this.clients().some((p) => p.state === 'cs');
    while (this.script.length) {
      const c = this.script[0];
      if (c.whenCs && !someoneIn && !force) return false;
      this.script.shift();
      // si ya lo pediste vos con un click (o está caído), ese pedido se saltea
      const p = this.peers()[c.id];
      if (p.alive && p.state === 'idle') {
        this.want(c.id);
        return true;
      }
    }
    return false;
  }

  private stepCentral(): void {
    const m = this.pending.shift();
    if (m) {
      this.deliverCentral(m);
      return;
    }
    if (this.takeCue(false)) return;
    const inCs = this.clients().find((p) => p.state === 'cs');
    if (inCs) {
      this.exitCentral(inCs.id);
      return;
    }
    this.takeCue(true);
  }

  private exitCentral(id: number): void {
    this.setPeer(id, { state: 'idle' });
    this.csCount.update((c) => c + 1);
    this.addRow({ kind: 'local', from: id, to: id, text: `N${id} sale de la sección crítica` });
    this.send(id, 0, 'REL');
  }

  private deliverCentral(m: Msg): void {
    const coordAlive = this.peers()[0].alive;
    if (m.to === 0 && !coordAlive) {
      this.addRow({ kind: 'msg', from: m.from, to: 0, type: m.type, lost: true, text: `${TYPE_LABEL[m.type]} de N${m.from} perdido: el coordinador está caído` });
      return;
    }
    if (m.type === 'REQ') {
      if (this.holder() === null && this.queue().length === 0) {
        this.holder.set(m.from);
        this.addRow({ kind: 'msg', from: m.from, to: 0, type: 'REQ', text: `REQUEST de N${m.from}: la sección crítica está libre` });
        this.send(0, m.from, 'GRANT');
      } else {
        this.queue.update((q) => [...q, m.from]);
        this.addRow({ kind: 'msg', from: m.from, to: 0, type: 'REQ', text: `REQUEST de N${m.from}: está N${this.holder()} adentro, lo encola` });
      }
    } else if (m.type === 'GRANT') {
      const p = this.peers()[m.to];
      if (p.alive && p.state === 'want') this.setPeer(m.to, { state: 'cs' });
      this.addRow({ kind: 'msg', from: 0, to: m.to, type: 'GRANT', text: `GRANT a N${m.to}: entra a la sección crítica` });
    } else if (m.type === 'REL') {
      const q = [...this.queue()];
      const next = q.shift();
      this.queue.set(q);
      this.holder.set(next ?? null);
      this.addRow({
        kind: 'msg',
        from: m.from,
        to: 0,
        type: 'REL',
        text: next !== undefined ? `RELEASE de N${m.from}: le toca a N${next}, primero en la cola` : `RELEASE de N${m.from}: la sección crítica queda libre`,
      });
      if (next !== undefined) this.send(0, next, 'GRANT');
    }
  }

  private nextAlive(after: number): number | null {
    for (let k = 1; k <= N; k++) {
      const cand = (after + k) % N;
      if (this.peers()[cand].alive) return cand;
    }
    return null;
  }

  private stepToken(): void {
    if (this.tokenLost()) return;
    const m = this.pending.shift();
    if (m) {
      this.deliverToken(m);
      return;
    }
    const at = this.tokenAt();
    if (at === null) return;
    const holder = this.peers()[at];
    if (holder.state === 'want') {
      this.setPeer(at, { state: 'cs' });
      this.addRow({ kind: 'local', from: at, to: at, text: `N${at} tiene el token: entra a la sección crítica` });
      return;
    }
    if (this.takeCue(false)) return;
    if (holder.state === 'cs') {
      this.setPeer(at, { state: 'idle' });
      this.csCount.update((c) => c + 1);
      this.addRow({ kind: 'local', from: at, to: at, text: `N${at} sale y pasa el token` });
      const next = this.nextAlive(at);
      if (next !== null) {
        this.tokenAt.set(null);
        this.send(at, next, 'TOKEN');
      }
      return;
    }
    // si nadie espera el token, el pedido que queda del guion sale ya (si no, giraría para nada)
    if (!this.clients().some((p) => p.state === 'want') && this.takeCue(true)) return;
    // nadie lo usa acá: el token sigue de largo (un mensaje "en vano")
    const next = this.nextAlive(at);
    if (next === null) return;
    this.tokenAt.set(null);
    this.msgCount.update((c) => c + 1);
    this.idleHops.update((h) => h + 1);
    this.deliverToken({ from: at, to: next, type: 'TOKEN' });
  }

  private deliverToken(m: Msg): void {
    const p = this.peers()[m.to];
    if (!p.alive) {
      this.tokenAt.set(null);
      this.tokenLost.set(true);
      this.addRow({ kind: 'msg', from: m.from, to: m.to, type: 'TOKEN', lost: true, text: `El token iba a N${m.to}, que está caído: token perdido` });
      return;
    }
    this.tokenAt.set(m.to);
    if (p.state === 'want') {
      this.setPeer(m.to, { state: 'cs' });
      this.addRow({ kind: 'msg', from: m.from, to: m.to, type: 'TOKEN', text: `Token a N${m.to}: quería entrar, entra a la sección crítica` });
    } else {
      this.addRow({ kind: 'msg', from: m.from, to: m.to, type: 'TOKEN', text: `Token a N${m.to}` });
    }
  }

  /* ------------------------------------------------------------------ */
  /* interacción                                                         */
  /* ------------------------------------------------------------------ */

  clickNode(id: number): void {
    this.roundOver.set(false);
    const p = this.peers()[id];
    if (this.mode() === 'central' && id === 0) {
      if (p.alive) {
        this.setPeer(0, { alive: false });
        this.addRow({ kind: 'local', from: 0, to: 0, text: 'Coordinador se cae' });
      } else {
        // vuelve sin estado: no sabe quién estaba adentro ni quién esperaba
        this.setPeer(0, { alive: true });
        this.holder.set(this.clients().find((c) => c.state === 'cs')?.id ?? null);
        this.queue.set([]);
        this.addRow({ kind: 'local', from: 0, to: 0, text: 'Coordinador vuelve, con la cola vacía' });
        for (const c of this.clients()) if (c.state === 'want') this.send(c.id, 0, 'REQ');
      }
      return;
    }
    if (this.mode() === 'token' && p.alive && this.tokenAt() === id) {
      this.setPeer(id, { alive: false, state: 'idle' });
      this.tokenAt.set(null);
      this.tokenLost.set(true);
      this.addRow({ kind: 'local', from: id, to: id, text: `N${id} se cae con el token encima` });
      return;
    }
    if (!p.alive) {
      this.setPeer(id, { alive: true, state: 'idle' });
      this.addRow({ kind: 'local', from: id, to: id, text: `N${id} vuelve` });
      return;
    }
    if (p.state === 'idle') this.want(id);
  }

  regenToken(): void {
    if (!this.tokenLost()) return;
    const first = this.peers().find((p) => p.alive);
    if (!first) return;
    this.tokenLost.set(false);
    this.tokenAt.set(first.id);
    this.pending = this.pending.filter((m) => m.type !== 'TOKEN');
    this.addRow({ kind: 'local', from: first.id, to: first.id, text: `N${first.id} regenera el token` });
  }

  setMode(m: DMode): void {
    if (this.mode() === m) return;
    this.mode.set(m);
    this.reset();
  }

  toggleRun(): void {
    if (this.running()) {
      this.running.set(false);
      cancelAnimationFrame(this.rafId);
    } else {
      this.running.set(true);
      this.lastTs = performance.now();
      this.acc = STEP_MS; // el primer paso sale enseguida
      this.rafId = requestAnimationFrame(this.tick);
    }
  }

  private readonly tick = (now: number): void => {
    if (!this.running()) return;
    const dt = Math.min(now - this.lastTs, 100);
    this.lastTs = now;
    this.acc += dt;
    if (this.acc >= STEP_MS) {
      this.acc = 0;
      this.step();
      if (!this.running()) return; // la ronda terminó y se pausó sola
    }
    this.rafId = requestAnimationFrame(this.tick);
  };

  reset(): void {
    this.running.set(false);
    cancelAnimationFrame(this.rafId);
    this.peers.set(this.fresh());
    this.rows.set([]);
    this.queue.set([]);
    this.holder.set(null);
    this.tokenLost.set(false);
    this.csCount.set(0);
    this.msgCount.set(0);
    this.idleHops.set(0);
    this.pending = [];
    this.script = [];
    this.roundOver.set(false);
    this.stickLog = true;
    this.stickSeq = true;
    this.nextId = 1;
    this.tokenAt.set(this.mode() === 'token' ? 0 : null);
    if (this.mode() === 'token') this.addRow({ kind: 'local', from: 0, to: 0, text: 'N0 arranca con el token' });
  }

  setView(v: View): void {
    this.stickSeq = true;
    this.view.set(v);
  }

  onSeqScroll(): void {
    const el = this.seqRef()?.nativeElement;
    if (el) this.stickSeq = el.scrollTop + el.clientHeight >= el.scrollHeight - 6;
  }

  onLogScroll(): void {
    const el = this.logRef()?.nativeElement;
    if (el) this.stickLog = el.scrollTop + el.clientHeight >= el.scrollHeight - 6;
  }

  ngOnDestroy(): void {
    cancelAnimationFrame(this.rafId);
  }
}
