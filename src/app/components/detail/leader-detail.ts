import { ChangeDetectionStrategy, Component, ElementRef, OnDestroy, afterRenderEffect, computed, signal, viewChild } from '@angular/core';
import { Icon } from '../kit/icon';
import { EventLog } from '../kit/event-log';
import { COMMON_EN, COMMON_ES } from '../kit/text';
import { injectText } from '../../i18n';

type LMode = 'ring' | 'bully';
type MsgType = 'ELECTION' | 'COORD' | 'OK';

interface DNode {
  id: number;
  alive: boolean;
}

interface Wire {
  from: number;
  to: number;
  t: number;
  dur: number;
  type: MsgType;
  label: string;
  payload?: { list?: number[]; starter?: number; leader?: number; seen?: number[] };
  /** id del mensaje en el historial del diagrama de secuencia */
  hid: number;
}

interface Timer {
  t: number;
  fn: () => void;
  /** elección a la que pertenece: si ya se cerró, el timer no hace nada */
  el?: number;
}

/** un mensaje tal como queda en el diagrama de secuencia (tiempos en ms de simulación) */
interface HMsg {
  id: number;
  from: number;
  to: number;
  type: MsgType;
  label: string;
  t0: number;
  t1: number;
  lost: boolean;
}

type EvKind = 'down' | 'up' | 'leader';

/** evento local de un nodo: cae, revive o se proclama líder (el texto sale de t().ev) */
interface HEv {
  node: number;
  t: number;
  ev: EvKind;
  cls: 'dead' | 'cs' | 'idle';
}

const ES = {
  ...COMMON_ES,
  title: 'Elección de líder: anillo vs bully',
  caption: 'Click en un nodo para matarlo o revivirlo. Matá al líder y arranca la elección.',
  algorithm: 'Algoritmo',
  ring: 'Anillo',
  bully: 'Bully',
  view: 'Vista',
  topo: 'Topología',
  seq: 'Secuencia',
  nobodyAlive: 'NADIE VIVO',
  electing: (n: number) => `ELECCIÓN EN CURSO · ${n} MSGS`,
  stable: 'ESTABLE',
  kill: (n: number) => `Matar al nodo ${n}`,
  revive: (n: number) => `Revivir al nodo ${n}`,
  node: 'Nodo',
  seqEmpty: 'Matá al líder: acá vas a ver la elección en el tiempo.',
  lost: 'perdido',
  currentLeader: 'líder actual',
  nodeChip: (n: number) => `NODO ${n}`,
  noLeader: 'SIN LÍDER',
  candidates: 'candidatos en el ELECTION',
  candNote: 'cada nodo vivo se agrega a la lista al reenviar; cuando la vuelta se cierra, el <strong>máximo</strong> es el nuevo líder.',
  lastCost: 'costo de la última elección',
  ringMode: 'anillo',
  bullyMode: 'bully',
  msgs: (n: number) => `${n} msgs`,
  costNote: 'anillo: O(n) siempre (2 vueltas). bully: mejor caso O(n), peor caso O(n²), pero converge más rápido si arranca un nodo alto.',
  modeRules: 'reglas del modo',
  logEmpty: (n: number | null) =>
    `Tocá Reproducir y matá al líder (nodo ${n}). Un nodo detecta el silencio (timeout) e inicia la elección.`,
  states: { idle: 'VIVO', want: 'ELIGIENDO', cs: 'LÍDER', dead: 'CAÍDO' },
  ev: { down: 'cae', up: 'revive', leader: 'líder' } as Record<EvKind, string>,
  rulesRing:
    'El mensaje ELECTION recorre el anillo <strong>juntando los ids vivos</strong>; al volver al iniciador, el máximo es el líder y una segunda vuelta (COORDINATOR) lo anuncia. Los nodos muertos se saltean.',
  rulesBully:
    'El iniciador manda ELECTION a todos los ids <strong>mayores</strong>. Si alguno responde OK, se baja (el grande "lo apura"). El que no recibe OK se proclama y manda COORDINATOR a todos. Un nodo que revive con id alto <strong>le roba el liderazgo</strong> al actual.',
  setRing: 'Modo anillo (como <code>ring.rs</code>: la elección junta los ids vivos, al estilo LeLann): mensajes solo al vecino siguiente.',
  setBully: 'Modo bully (como <code>bully.rs</code>): mensajes directos a los ids mayores.',
  leaderDied: (n: number) => `Murió el nodo ${n}… ¡y era el LÍDER! En ~1s alguien nota el silencio (timeout de heartbeat).`,
  died: (n: number) => `Murió el nodo ${n} (no era el líder: nadie se inmuta).`,
  revived: (n: number) => `El nodo ${n} revive.`,
  revivedAlone: (n: number) => `El nodo ${n} revive y no hay ningún líder vivo: en ~1s arranca una elección.`,
  bullies: (n: number) => `El nodo ${n} tiene id mayor que el líder actual: inicia una elección para "apurarlo".`,
  ringStart: (n: number) => `El nodo ${n} inicia la elección: manda ELECTION[${n}] a su vecino.`,
  bullyStart: (n: number, higher: number[]) => `El nodo ${n} manda ELECTION a los mayores: {${higher.join(', ')}}.`,
  proclaims: (n: number) => `El nodo ${n} no recibió OK de nadie mayor: SE PROCLAMA líder y manda COORDINATOR a todos.`,
  bullyDone: (m: number, l: number | null) => `Elección bully terminada: <strong>${m} mensajes</strong>. Líder: nodo ${l}.`,
  ringDone: (m: number, l: number) => `Elección en anillo terminada: <strong>${m} mensajes</strong>. Líder: nodo ${l}.`,
  winnerDead: (m: number, l: number | null) =>
    `Elección terminada: <strong>${m} mensajes</strong>. Ganó el nodo ${l}, pero ya está muerto: en ~1s alguien nota el silencio y arranca otra.`,
  cut: 'La elección quedó trunca: murieron los que la llevaban adelante. En ~1s arranca otra.',
  cutKeeps: (l: number) => `La elección quedó trunca: murió el nodo que la llevaba adelante. El líder sigue siendo el nodo ${l}.`,
  lap: (list: number[], max: number) =>
    `ELECTION dio la vuelta completa: el máximo de [${list.join(', ')}] es ${max}. Segunda vuelta: COORDINATOR.`,
  backsOff: (n: number, from: number) => `El nodo ${n} recibió OK de ${from}: se baja de la elección (hay uno más grande).`,
};

const EN: typeof ES = {
  ...COMMON_EN,
  title: 'Leader election: ring vs bully',
  caption: 'Click a node to kill or revive it. Kill the leader and the election starts.',
  algorithm: 'Algorithm',
  ring: 'Ring',
  bully: 'Bully',
  view: 'View',
  topo: 'Topology',
  seq: 'Sequence',
  nobodyAlive: 'NOBODY ALIVE',
  electing: (n) => `ELECTION IN PROGRESS · ${n} MSGS`,
  stable: 'STABLE',
  kill: (n) => `Kill node ${n}`,
  revive: (n) => `Revive node ${n}`,
  node: 'Node',
  seqEmpty: "Kill the leader: you'll see the election over time here.",
  lost: 'lost',
  currentLeader: 'current leader',
  nodeChip: (n) => `NODE ${n}`,
  noLeader: 'NO LEADER',
  candidates: 'candidates in the ELECTION',
  candNote: 'each live node adds itself to the list when forwarding; when the lap closes, the <strong>maximum</strong> is the new leader.',
  lastCost: 'cost of the last election',
  ringMode: 'ring',
  bullyMode: 'bully',
  msgs: (n) => `${n} msgs`,
  costNote: 'ring: always O(n) (2 laps). bully: best case O(n), worst case O(n²), but it converges faster if a high node starts it.',
  modeRules: 'rules of this mode',
  logEmpty: (n) => `Press Play and kill the leader (node ${n}). A node notices the silence (timeout) and starts the election.`,
  states: { idle: 'ALIVE', want: 'ELECTING', cs: 'LEADER', dead: 'DOWN' },
  ev: { down: 'goes down', up: 'revives', leader: 'leader' },
  rulesRing:
    'The ELECTION message travels around the ring <strong>collecting the live ids</strong>; when it gets back to the initiator, the maximum is the leader and a second lap (COORDINATOR) announces it. Dead nodes are skipped.',
  rulesBully:
    'The initiator sends ELECTION to every <strong>higher</strong> id. If any of them replies OK, it backs off (the bigger one "bullies" it). The one that gets no OK proclaims itself and sends COORDINATOR to everyone. A node that revives with a high id <strong>steals the leadership</strong> from the current one.',
  setRing: 'Ring mode (like <code>ring.rs</code>: the election collects the live ids, LeLann-style): messages only to the next neighbour.',
  setBully: 'Bully mode (like <code>bully.rs</code>): direct messages to the higher ids.',
  leaderDied: (n) => `Node ${n} died… and it was the LEADER! In ~1s someone notices the silence (heartbeat timeout).`,
  died: (n) => `Node ${n} died (it wasn't the leader: nobody cares).`,
  revived: (n) => `Node ${n} revives.`,
  revivedAlone: (n) => `Node ${n} revives and there is no live leader: in ~1s an election starts.`,
  bullies: (n) => `Node ${n} has a higher id than the current leader: it starts an election to "bully" it.`,
  ringStart: (n) => `Node ${n} starts the election: it sends ELECTION[${n}] to its neighbour.`,
  bullyStart: (n, higher) => `Node ${n} sends ELECTION to the higher ones: {${higher.join(', ')}}.`,
  proclaims: (n) => `Node ${n} got no OK from anyone higher: it PROCLAIMS itself leader and sends COORDINATOR to everyone.`,
  bullyDone: (m, l) => `Bully election finished: <strong>${m} messages</strong>. Leader: node ${l}.`,
  ringDone: (m, l) => `Ring election finished: <strong>${m} messages</strong>. Leader: node ${l}.`,
  winnerDead: (m, l) =>
    `Election finished: <strong>${m} messages</strong>. Node ${l} won, but it is already dead: in ~1s someone notices the silence and starts another one.`,
  cut: 'The election was cut short: the nodes running it died. In ~1s another one starts.',
  cutKeeps: (l) => `The election was cut short: the node running it died. Node ${l} is still the leader.`,
  lap: (list, max) => `ELECTION made a full lap: the maximum of [${list.join(', ')}] is ${max}. Second lap: COORDINATOR.`,
  backsOff: (n, from) => `Node ${n} got OK from ${from}: it backs off the election (there is a bigger one).`,
};

type Text = typeof ES;

const N = 6;
/** topología: los 6 nodos sobre una elipse, el 0 arriba */
const POS = Array.from({ length: N }, (_, i) => {
  const a = (i * 2 * Math.PI) / N - Math.PI / 2;
  return { x: Math.round(240 + 170 * Math.cos(a)), y: Math.round(170 + 120 * Math.sin(a)) };
});
const NW = 92;
const NH = 42;
/** secuencia: una columna por nodo y el tiempo hacia abajo */
const COLS = Array.from({ length: N }, (_, i) => 40 + i * 80);
const SEQ_W = 480;
const HEAD_H = 46; // la franja fija con los nodos
/** alto visible del cuerpo; si la elección dura más, se scrollea */
const BODY_MIN_H = 294;
const SEQ_TOP = 14;
const SEQ_BOT = 16;
/** px por ms, siempre la misma escala: una elección larga se alarga hacia abajo, no se aplasta */
const SEQ_K = 0.07;

const KIND: Record<MsgType, string> = { ELECTION: 'el', OK: 'ok', COORD: 'co' };

/**
 * Elección de líder: anillo (como ring.rs: junta los ids vivos, estilo LeLann) vs bully (bully.rs).
 * Click en un nodo lo mata/revive. Matá al líder y mirá la elección correr;
 * compará cuántos mensajes cuesta cada algoritmo. La vista de secuencia dibuja
 * cada mensaje en el tiempo: sale del emisor y llega al receptor más abajo.
 */
@Component({
  selector: 'app-leader-detail',
  imports: [EventLog, Icon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="anim">
      <div class="head">
        <div class="titles">
          <div class="title">{{ t().title }}</div>
          <div class="caption">{{ t().caption }}</div>
        </div>
        <div class="controls">
          <button type="button" class="btn primary" (click)="toggleRun()">
            @if (running()) { <app-icon name="pause" /> {{ t().pause }} } @else { <app-icon name="play" /> {{ t().play }} }
          </button>
          <div class="seg" role="group" [attr.aria-label]="t().algorithm">
            <button type="button" [class.on]="mode() === 'ring'" [attr.aria-pressed]="mode() === 'ring'" (click)="setMode('ring')">{{ t().ring }}</button>
            <button type="button" [class.on]="mode() === 'bully'" [attr.aria-pressed]="mode() === 'bully'" (click)="setMode('bully')">{{ t().bully }}</button>
          </div>
          <button type="button" class="btn" (click)="reset()"><app-icon name="reset" /> {{ t().reset }}</button>
        </div>
      </div>

      <div class="board">
        <div class="stage">
          <div class="stage-top">
            <div class="tabs" role="tablist" [attr.aria-label]="t().view">
              <button type="button" role="tab" [class.on]="view() === 'topo'" [attr.aria-selected]="view() === 'topo'" (click)="setView('topo')">{{ t().topo }}</button>
              <button type="button" role="tab" [class.on]="view() === 'seq'" [attr.aria-selected]="view() === 'seq'" (click)="setView('seq')">{{ t().seq }}</button>
            </div>
            @if (allDead()) {
              <span class="chip dead">{{ t().nobodyAlive }}</span>
            } @else if (electing()) {
              <span class="chip want">{{ t().electing(msgCount()) }}</span>
            } @else {
              <span class="chip">{{ t().stable }}</span>
            }
          </div>

          <div class="scroll">
            @if (view() === 'topo') {
              <svg class="topo" viewBox="0 0 480 340">
                @if (mode() === 'ring') {
                  @for (p of pos; track $index; let i = $index) {
                    <line [attr.x1]="p.x" [attr.y1]="p.y" [attr.x2]="pos[(i + 1) % count].x" [attr.y2]="pos[(i + 1) % count].y" class="link" />
                  }
                }

                @for (w of wires(); track w.hid) {
                  <line [attr.x1]="pos[w.from].x" [attr.y1]="pos[w.from].y" [attr.x2]="wx(w)" [attr.y2]="wy(w)" [attr.class]="'msg ' + kind[w.type]" />
                }

                @for (n of nodes(); track n.id) {
                  <g class="node" role="button" tabindex="0" [attr.aria-label]="n.alive ? t().kill(n.id) : t().revive(n.id)"
                     (click)="toggleNode(n.id)" (keydown.enter)="toggleNode(n.id)" (keydown.space)="toggleNode(n.id); $event.preventDefault()">
                    <rect [attr.x]="pos[n.id].x - nw / 2" [attr.y]="pos[n.id].y - nh / 2" [attr.width]="nw" [attr.height]="nh" rx="8"
                          [attr.class]="'box ' + nodeSt(n.id)" />
                    <text [attr.x]="pos[n.id].x" [attr.y]="pos[n.id].y - 3" text-anchor="middle" [attr.class]="'bx-t ' + nodeSt(n.id)">{{ t().node }} {{ n.id }}</text>
                    <text [attr.x]="pos[n.id].x" [attr.y]="pos[n.id].y + 13" text-anchor="middle" [attr.class]="'bx-s ' + nodeSt(n.id)">{{ nodeLabel(n.id) }}</text>
                  </g>
                }

                @for (w of wires(); track w.hid) {
                  <circle [attr.cx]="wx(w)" [attr.cy]="wy(w)" r="5" [attr.class]="'dot ' + kind[w.type]" />
                  <text [attr.x]="wx(w)" [attr.y]="wy(w) - 9" text-anchor="middle" [attr.class]="'mlabel ' + kind[w.type]">{{ w.label }}</text>
                }
              </svg>
            } @else {
              <div class="seqwrap">
              <!-- encabezados fijos (clickeables): no se van al scrollear -->
              <div class="seq-head">
                <svg class="seq" [attr.viewBox]="'0 0 ' + seqW + ' ' + headH">
                  @for (x of cols; track $index; let i = $index) {
                    <line [attr.x1]="x" [attr.x2]="x" y1="38" [attr.y2]="headH" class="lifeline" [class.dead]="nodeSt(i) === 'dead'" />
                    <g class="node" role="button" tabindex="0" [attr.aria-label]="isAlive(i) ? t().kill(i) : t().revive(i)"
                       (click)="toggleNode(i)" (keydown.enter)="toggleNode(i)" (keydown.space)="toggleNode(i); $event.preventDefault()">
                      <rect [attr.x]="x - 32" y="8" width="64" height="30" rx="7" [attr.class]="'box ' + nodeSt(i)" />
                      <text [attr.x]="x" y="28" text-anchor="middle" [attr.class]="'bx-t ' + nodeSt(i)">N{{ i }}</text>
                    </g>
                  }
                </svg>
              </div>
              <!-- el tiempo hacia abajo a escala fija: alto fijo con scroll, sigue a lo más nuevo -->
              <div class="seq-body" #seqBody (scroll)="onSeqScroll()" [style.aspect-ratio]="seqW + ' / ' + bodyMinH">
              <svg class="seq" [attr.viewBox]="'0 0 ' + seqW + ' ' + seq().h">
                <defs>
                  @for (k of markerKinds; track k) {
                    <marker [attr.id]="'le-' + k" orient="auto" viewBox="0 0 8 8" markerWidth="5" markerHeight="5" refX="7" refY="4">
                      <path d="M0 0 L8 4 L0 8 Z" [attr.fill]="headFill[k]" />
                    </marker>
                  }
                </defs>
                @for (x of cols; track $index; let i = $index) {
                  <line [attr.x1]="x" [attr.x2]="x" y1="0" [attr.y2]="seq().h" class="lifeline" [class.dead]="nodeSt(i) === 'dead'" />
                }
                @if (seq().msgs.length === 0) {
                  <text [attr.x]="seqW / 2" [attr.y]="bodyMinH / 2" text-anchor="middle" class="seq-empty">{{ t().seqEmpty }}</text>
                }
                @for (m of seq().msgs; track $index) {
                  <line [attr.x1]="m.x1" [attr.y1]="m.y1" [attr.x2]="m.x2" [attr.y2]="m.y2" [attr.class]="'msg ' + m.cls"
                        [attr.marker-end]="'url(#le-' + m.cls + ')'" />
                  @if (m.label) {
                    <text [attr.x]="m.lx" [attr.y]="m.y1 - 4" [attr.text-anchor]="m.anchor" [attr.class]="'mlabel sm ' + m.cls">{{ m.label }}</text>
                  }
                }
                @for (e of seq().evs; track $index) {
                  <circle [attr.cx]="e.x" [attr.cy]="e.y" r="4" [attr.class]="'ev ' + e.cls" />
                  <text [attr.x]="e.x + (e.x > 400 ? -8 : 8)" [attr.y]="e.y + 4" [attr.text-anchor]="e.x > 400 ? 'end' : 'start'" [attr.class]="'ev-t ' + e.cls">{{ e.label }}</text>
                }
              </svg>
              </div>
              </div>
            }
          </div>

          <div class="legend">
            <span class="lg"><i class="sw el"></i>ELECTION</span>
            <span class="lg"><i class="sw ok"></i>OK</span>
            <span class="lg"><i class="sw co"></i>COORDINATOR</span>
            <span class="lg"><i class="sw lost"></i>{{ t().lost }}</span>
          </div>
        </div>

        <aside class="side">
          <div class="panel">
            <div class="p-title">{{ t().currentLeader }}</div>
            @if (hasLeader()) {
              <span class="chip act">{{ t().nodeChip(leader()!) }}</span>
            } @else {
              <span class="chip dead">{{ t().noLeader }}</span>
            }
          </div>
          @if (mode() === 'ring' && ringList(); as rl) {
            <div class="panel hot">
              <div class="p-title">{{ t().candidates }}</div>
              <div class="cand">[ {{ rl.join(' → ') }} ]</div>
              <div class="p-note" [innerHTML]="t().candNote"></div>
            </div>
          }
          <div class="panel">
            <div class="p-title">{{ t().lastCost }}</div>
            <div class="cmp">
              <span class="cmp-mode">{{ t().ringMode }}</span>
              <span class="cmp-val">{{ lastRing() === null ? '-' : t().msgs(lastRing()!) }}</span>
            </div>
            <div class="cmp">
              <span class="cmp-mode">{{ t().bullyMode }}</span>
              <span class="cmp-val">{{ lastBully() === null ? '-' : t().msgs(lastBully()!) }}</span>
            </div>
            <div class="p-note">{{ t().costNote }}</div>
          </div>
          <div class="panel">
            <div class="p-title">{{ t().modeRules }}</div>
            <div class="p-note" [innerHTML]="modeRules()"></div>
          </div>
        </aside>
      </div>

      <app-event-log [entries]="events()">
        <span empty>{{ t().logEmpty(leader()) }}</span>
      </app-event-log>
    </div>
  `,
  styles: `
    .board { display: flex; gap: 12px; align-items: stretch; }
    .stage { flex: 1; }
    .side { width: 250px; flex-shrink: 0; }
    .stage-top { display: flex; justify-content: space-between; align-items: center; gap: 8px; margin-bottom: 6px; flex-wrap: wrap; }
    .tabs { display: flex; gap: 4px; }
    .tabs button { background: transparent; border: none; border-bottom: 2px solid transparent; color: var(--text-dim); padding: 4px 8px 6px; cursor: pointer; font: inherit; font-size: 0.8rem; font-weight: 600; }
    .tabs button.on { color: var(--text); border-bottom-color: var(--st-act); }
    .scroll { flex: 1; display: flex; align-items: center; }
    .topo, .seq { display: block; width: 100%; max-width: 500px; height: auto; margin: 0 auto; }
    .seqwrap { width: 100%; max-width: 500px; margin: 0 auto; }
    /* mismo canal de scrollbar arriba y abajo para que las columnas queden alineadas */
    .seq-head, .seq-body { scrollbar-gutter: stable; scrollbar-width: thin; scrollbar-color: #3a4554 transparent; }
    .seq-head { overflow: hidden; }
    .seq-body { overflow-x: hidden; overflow-y: auto; }

    svg text { paint-order: stroke; stroke: var(--w-stage); stroke-width: 3px; stroke-linejoin: round; }
    .link { stroke: #2f3a48; stroke-width: 1.5; stroke-dasharray: 2 5; }
    .lifeline { stroke: #3a4554; stroke-width: 1.5; stroke-dasharray: 3 5; }
    .lifeline.dead { stroke: var(--st-dead); opacity: 0.45; }
    .node { cursor: pointer; outline: none; }
    .node:focus-visible .box { stroke: #e6edf3; stroke-width: 2; }

    .msg { stroke-width: 2; fill: none; }
    .msg.el { stroke: #9aa7b5; }
    .msg.ok { stroke: var(--st-act); stroke-dasharray: 6 5; }
    .msg.co { stroke: var(--st-ok); }
    .msg.lost { stroke: var(--st-dead); stroke-dasharray: 3 4; }
    .seq .msg { stroke-width: 1.6; }
    .dot { stroke: var(--w-stage); stroke-width: 2; }
    .dot.el { fill: #9aa7b5; }
    .dot.ok { fill: var(--st-act); }
    .dot.co { fill: var(--st-ok); }
    .mlabel { font-family: Consolas, monospace; font-size: 11px; font-weight: 700; }
    .mlabel.sm { font-size: 9.5px; }
    .mlabel.el { fill: #c3ccd6; }
    .mlabel.ok { fill: #7fb0ff; }
    .mlabel.co { fill: var(--st-ok-fg); }
    .mlabel.lost { fill: var(--st-dead-fg); }

    .box { fill: var(--w-card); stroke: var(--st-idle-line); stroke-width: 1; }
    .box.want { fill: var(--st-wait-bg); stroke: var(--st-wait); stroke-dasharray: 4 3; stroke-width: 1.5; }
    .box.cs { fill: var(--st-act-bg); stroke: var(--st-act); stroke-width: 2; }
    .box.dead { fill: var(--st-dead-bg); stroke: var(--st-dead); stroke-dasharray: 3 3; }
    .bx-t { fill: #e6edf3; font-size: 14px; font-weight: 700; stroke: none; }
    .bx-t.dead { fill: var(--st-dead-fg); }
    .bx-s { fill: var(--st-idle); font-size: 10px; font-weight: 700; letter-spacing: 0.05em; stroke: none; }
    .bx-s.want { fill: var(--st-wait-fg); }
    .bx-s.cs { fill: var(--st-act-fg); }
    .bx-s.dead { fill: var(--st-dead-fg); }

    .ev { stroke: var(--w-stage); stroke-width: 2; fill: #e6edf3; }
    .ev.dead { fill: var(--st-dead); }
    .ev.cs { fill: var(--st-act); }
    .ev-t { font-size: 10px; font-weight: 700; fill: #a8b3c0; }
    .ev-t.dead { fill: var(--st-dead-fg); }
    .ev-t.cs { fill: var(--st-act-fg); }
    .seq-empty { fill: var(--st-idle); font-size: 12px; font-style: italic; }

    .legend { justify-content: center; gap: 14px; margin-top: 6px; }
    .lg { display: inline-flex; align-items: center; gap: 6px; font-size: 0.68rem; color: var(--text-dim); font-family: Consolas, monospace; }
    .sw { display: inline-block; width: 18px; height: 0; border-top: 2px solid #9aa7b5; }
    .sw.ok { border-top: 2px dashed var(--st-act); }
    .sw.co { border-top-color: var(--st-ok); }
    .sw.lost { border-top: 2px dotted var(--st-dead); }

    .panel.hot { border-color: var(--st-wait); border-style: dashed; }
    .cand { font-family: Consolas, monospace; font-weight: 800; font-size: 0.95rem; color: var(--st-wait-fg); margin-bottom: 4px; }
    .cmp { display: flex; justify-content: space-between; font-size: 0.8rem; padding: 3px 0; }
    .cmp-mode { color: var(--text-dim); }
    .cmp-val { font-family: Consolas, monospace; font-weight: 800; color: var(--text); }
    .p-note { margin-top: 4px; }

    @media (max-width: 760px) {
      .board { flex-direction: column; }
      .side { width: 100%; }
      .scroll { overflow-x: auto; }
      .topo, .seqwrap { min-width: 440px; }
    }
  `,
})
export class LeaderDetail implements OnDestroy {
  readonly count = N;
  readonly pos = POS;
  readonly nw = NW;
  readonly nh = NH;
  readonly cols = COLS;
  readonly kind = KIND;
  readonly markerKinds = ['el', 'ok', 'co', 'lost'];
  readonly headFill: Record<string, string> = { el: '#9aa7b5', ok: '#4c8dff', co: '#3fb950', lost: '#ef5350' };

  readonly seqW = SEQ_W;
  readonly headH = HEAD_H;
  readonly bodyMinH = BODY_MIN_H;

  readonly view = signal<'topo' | 'seq'>('topo');

  readonly running = signal(false);
  readonly mode = signal<LMode>('ring');
  readonly nodes = signal<DNode[]>(this.fresh());
  readonly wires = signal<Wire[]>([]);
  readonly leader = signal<number | null>(N - 1);
  readonly electing = signal(false);
  readonly msgCount = signal(0);
  readonly lastRing = signal<number | null>(null);
  readonly lastBully = signal<number | null>(null);
  /** lista de candidatos que va juntando el ELECTION (solo modo anillo) */
  readonly ringList = signal<number[] | null>(null);
  readonly t = injectText(ES, EN);
  /** el log guarda funciones de los textos, así se vuelve a armar al cambiar de idioma */
  private readonly log = signal<((t: Text) => string)[]>([]);
  readonly events = computed(() => {
    const t = this.t();
    return this.log().map((f) => f(t));
  });
  /** bully: nodos que arrancaron su propia elección en esta ronda (para pintarlos) */
  readonly bullyIn = signal<number[]>([]);

  /* --- historial para el diagrama de secuencia --- */
  /** reloj de la simulación en ms (solo avanza mientras corre) */
  readonly simT = signal(0);
  readonly hist = signal<HMsg[]>([]);
  readonly hev = signal<HEv[]>([]);
  /** tiempo en que arranca y termina el episodio que se dibuja */
  private readonly seqT0 = signal(0);
  private readonly seqEnd = signal<number | null>(null);

  readonly allDead = computed(() => this.nodes().every((n) => !n.alive));
  /** hay líder y está vivo (el signal guarda al último, aunque haya muerto) */
  readonly hasLeader = computed(() => {
    const l = this.leader();
    return l !== null && this.nodes()[l].alive;
  });

  private timers: Timer[] = [];
  /** número de la elección en curso: avanza al cerrarla */
  private election = 0;
  /** bully: nodos que ya arrancaron su elección en esta ronda */
  private inElection = new Set<number>();
  /** bully: nodos esperando OK (si no llega, se proclaman) */
  private awaitingOk = new Set<number>();
  private rafId = 0;
  private lastTs = 0;
  private msgSeq = 0;
  /** el diagrama de secuencia sigue a lo más nuevo, salvo que hayas subido a mirar */
  private stickSeq = true;
  private readonly seqRef = viewChild<ElementRef<HTMLDivElement>>('seqBody');

  constructor() {
    afterRenderEffect(() => {
      this.seq();
      // seqRef cambia al abrir la pestaña: arranca mostrando lo más nuevo
      const body = this.seqRef()?.nativeElement;
      if (body && this.stickSeq) body.scrollTop = body.scrollHeight;
    });
  }

  private fresh(): DNode[] {
    return Array.from({ length: N }, (_, id) => ({ id, alive: true }));
  }

  /* --- geometría --- */
  wx(w: Wire): number {
    const p = Math.min(w.t / w.dur, 1);
    return POS[w.from].x + (POS[w.to].x - POS[w.from].x) * p;
  }
  wy(w: Wire): number {
    const p = Math.min(w.t / w.dur, 1);
    return POS[w.from].y + (POS[w.to].y - POS[w.from].y) * p;
  }

  /** estado del nodo con el código de color del kit */
  nodeSt(id: number): 'idle' | 'want' | 'cs' | 'dead' {
    if (!this.nodes()[id].alive) return 'dead';
    if (this.leader() === id) return 'cs';
    if (!this.electing()) return 'idle';
    const inIt = this.mode() === 'ring' ? (this.ringList() ?? []).includes(id) : this.bullyIn().includes(id);
    return inIt ? 'want' : 'idle';
  }
  nodeLabel(id: number): string {
    return this.t().states[this.nodeSt(id)];
  }

  /** el episodio actual dibujado en el tiempo: flechas inclinadas de emisor a receptor */
  readonly seq = computed(() => {
    const now = this.simT();
    const tx = this.t();
    const t0 = this.seqT0();
    // sin elección en curso (ni terminada), el eje llega hasta el último evento y no crece solo
    const end = this.seqEnd() ?? (this.electing() ? now : Math.max(t0, ...this.hev().map((e) => e.t)) + 150);
    const y = (t: number) => SEQ_TOP + (t - t0) * SEQ_K;
    const h = Math.max(BODY_MIN_H, Math.ceil(y(end) + SEQ_BOT));
    const seen = new Set<string>();
    const msgs = this.hist().map((m) => {
      const tEnd = Math.min(now, m.t1);
      const p = m.t1 > m.t0 ? (tEnd - m.t0) / (m.t1 - m.t0) : 1;
      const x1 = COLS[m.from];
      const x2 = x1 + (COLS[m.to] - x1) * p;
      // en un abanico (mismo emisor, tipo e instante) se rotula solo la primera flecha
      const key = m.from + m.type + Math.round(m.t0);
      const first = !seen.has(key);
      seen.add(key);
      const right = COLS[m.to] > x1;
      return {
        x1, y1: y(m.t0), x2, y2: y(tEnd),
        cls: m.lost ? 'lost' : KIND[m.type],
        label: first ? m.label : '',
        lx: x1 + (right ? 6 : -6),
        anchor: right ? 'start' : 'end',
      };
    });
    const evs = this.hev()
      .filter((e) => e.t >= t0 && e.t <= end)
      .map((e) => ({ x: COLS[e.node], y: y(e.t), label: tx.ev[e.ev], cls: e.cls }));
    return { msgs, evs, h };
  });

  /** arranca un episodio nuevo en la secuencia (se conserva el evento que lo disparó) */
  private beginEpisode(): void {
    const now = this.simT();
    const kept = this.hev().filter((e) => e.t >= now - 2500);
    this.hev.set(kept);
    this.hist.set([]);
    this.seqT0.set(Math.min(now, ...kept.map((e) => e.t)) - 150);
    this.seqEnd.set(null);
    this.stickSeq = true;
  }

  /** el eje de tiempo termina con la última entrega, no con el timeout que cierra la elección */
  private endEpisode(): void {
    const last = Math.max(0, ...this.hist().map((m) => m.t1), ...this.hev().map((e) => e.t));
    this.seqEnd.set(Math.min(this.simT(), last) + 150);
  }

  private note(node: number, ev: EvKind, cls: HEv['cls']): void {
    this.hev.update((es) => [...es, { node, t: this.simT(), ev, cls }]);
  }

  setView(v: 'topo' | 'seq'): void {
    this.stickSeq = true;
    this.view.set(v);
  }

  onSeqScroll(): void {
    const el = this.seqRef()?.nativeElement;
    if (el) this.stickSeq = el.scrollTop + el.clientHeight >= el.scrollHeight - 6;
  }

  isAlive(id: number): boolean {
    return this.nodes()[id].alive;
  }

  modeRules(): string {
    return this.mode() === 'ring' ? this.t().rulesRing : this.t().rulesBully;
  }

  setMode(m: LMode): void {
    if (this.mode() === m) return;
    this.mode.set(m);
    this.softReset();
    this.logEv((t) => (m === 'ring' ? t.setRing : t.setBully));
  }

  toggleNode(id: number): void {
    const ns = this.nodes().map((n) => ({ ...n }));
    ns[id].alive = !ns[id].alive;
    this.nodes.set(ns);
    this.note(id, ns[id].alive ? 'up' : 'down', ns[id].alive ? 'idle' : 'dead');
    // acá solo se cuenta lo que pasó: si hace falta una elección lo decide watch()
    if (!ns[id].alive) {
      const wasLeader = this.leader() === id;
      this.logEv((t) => (wasLeader ? t.leaderDied(id) : t.died(id)));
    } else {
      const alone = !this.hasLeader() && !this.electing();
      this.logEv((t) => (alone ? t.revivedAlone(id) : t.revived(id)));
    }
    if (!this.running()) this.toggleRun();
  }

  /** bully: el vivo de id más alto, si es mayor que el líder y le tiene que disputar el puesto */
  private challenger(): number | null {
    const top = Math.max(...this.aliveIds());
    return this.mode() === 'bully' && top > this.leader()! ? top : null;
  }

  /**
   * Con todo quieto (nada en vuelo ni pendiente) revisa que mande quien tiene que mandar. Una
   * elección que sigue abierta quedó trunca, porque murieron los que la llevaban: se cierra. Si
   * hace falta otra, la arranca un timer: el timeout de heartbeat o, en bully, el nodo mayor.
   */
  private watch(): void {
    if (this.wires().length > 0 || this.timers.length > 0) return;
    if (this.electing()) {
      // si la vuelta de COORDINATOR quedó a medias, no todos saben quién ganó
      if (this.mode() === 'ring') this.leader.set(null);
      this.closeElection();
      const l = this.hasLeader() ? this.leader() : null;
      if (!this.allDead()) this.logEv((t) => (l === null ? t.cut : t.cutKeeps(l)));
    }
    if (this.allDead()) this.leader.set(null);
    else if (!this.hasLeader()) this.timers.push({ t: 1200, fn: () => this.elect() });
    else if (this.challenger() !== null) this.timers.push({ t: 900, fn: () => this.elect() });
  }

  /** venció el timer: se vuelve a mirar, porque en el medio pudo morir o revivir alguien */
  private elect(): void {
    if (this.allDead()) return;
    if (!this.hasLeader()) {
      this.startElection(this.aliveIds()[0]);
      return;
    }
    const id = this.challenger();
    if (id !== null) {
      this.logEv((t) => t.bullies(id));
      this.startElection(id);
    }
  }

  private aliveIds(): number[] {
    return this.nodes().filter((n) => n.alive).map((n) => n.id);
  }

  private nextAlive(after: number): number | null {
    for (let k = 1; k <= N; k++) {
      const cand = (after + k) % N;
      if (this.nodes()[cand].alive) return cand;
    }
    return null;
  }

  private send(from: number, to: number, type: MsgType, label: string, payload?: Wire['payload']): void {
    const dist = Math.hypot(POS[to].x - POS[from].x, POS[to].y - POS[from].y);
    const dur = 260 + dist * 1.9;
    const hid = ++this.msgSeq;
    const t0 = this.simT();
    this.hist.update((h) => [...h, { id: hid, from, to, type, label, t0, t1: t0 + dur, lost: false }]);
    this.wires.update((ws) => [...ws, { from, to, t: 0, dur, type, label, payload, hid }]);
    this.msgCount.update((m) => m + 1);
  }

  private startElection(starter: number): void {
    if (this.mode() === 'ring') {
      if (this.electing()) return;
      this.beginEpisode();
      this.electing.set(true);
      this.msgCount.set(0);
      this.ringList.set([starter]);
      const next = this.nextAlive(starter);
      if (next === null) return;
      this.logEv((t) => t.ringStart(starter));
      if (next === starter) {
        // está solo
        this.finishElection(starter);
        return;
      }
      this.send(starter, next, 'ELECTION', `E[${starter}]`, { list: [starter], starter });
    } else {
      if (this.inElection.has(starter) || !this.isAlive(starter)) return;
      if (!this.electing()) {
        this.beginEpisode();
        this.electing.set(true);
        this.msgCount.set(0);
      }
      this.inElection.add(starter);
      this.bullyIn.set([...this.inElection]);
      // no sabe quién está caído: les escribe a todos los mayores y espera un OK hasta el timeout
      const higher = this.nodes().map((n) => n.id).filter((id) => id > starter);
      if (higher.length === 0) {
        this.becomeLeader(starter);
        return;
      }
      this.logEv((t) => t.bullyStart(starter, higher));
      this.awaitingOk.add(starter);
      for (const h of higher) this.send(starter, h, 'ELECTION', 'ELEC');
      this.timers.push({
        t: 2200,
        el: this.election,
        fn: () => {
          if (this.awaitingOk.has(starter) && this.isAlive(starter)) {
            this.awaitingOk.delete(starter);
            this.becomeLeader(starter);
          }
        },
      });
    }
  }

  private becomeLeader(id: number): void {
    this.leader.set(id);
    this.note(id, 'leader', 'cs');
    this.logEv((t) => t.proclaims(id));
    for (const m of this.nodes()) {
      if (m.id !== id) this.send(id, m.id, 'COORD', 'COORD');
    }
    this.timers.push({ t: 1200, el: this.election, fn: () => this.finishBully() });
  }

  /** cierra la elección en curso: sus timers pendientes quedan sin efecto */
  private closeElection(): void {
    this.election++;
    this.electing.set(false);
    this.ringList.set(null);
    this.inElection.clear();
    this.awaitingOk.clear();
    this.bullyIn.set([]);
    this.endEpisode();
  }

  private finishBully(): void {
    const m = this.msgCount();
    const l = this.leader();
    const alive = this.hasLeader();
    this.lastBully.set(m);
    this.closeElection();
    this.logEv((t) => (alive ? t.bullyDone(m, l) : t.winnerDead(m, l)));
  }

  private finishElection(leaderId: number): void {
    this.leader.set(leaderId);
    const m = this.msgCount();
    const alive = this.hasLeader();
    this.lastRing.set(m);
    if (alive) this.note(leaderId, 'leader', 'cs');
    this.closeElection();
    this.logEv((t) => (alive ? t.ringDone(m, leaderId) : t.winnerDead(m, leaderId)));
  }

  private deliver(w: Wire): void {
    const to = w.to;
    if (!this.isAlive(to)) {
      this.hist.update((h) => h.map((m) => (m.id === w.hid ? { ...m, lost: true } : m)));
      // el destino está caído: en el anillo, el emisor se lo manda al siguiente vivo. Si el emisor
      // también murió no hay quién lo reenvíe, y la elección queda trunca. En bully se pierde
      if (this.mode() === 'ring' && this.isAlive(w.from)) {
        const next = this.nextAlive(to);
        if (next === w.from) {
          // el emisor quedó solo en su tramo del anillo: el mensaje "le vuelve" a él
          this.deliver({ ...w, to: w.from });
        } else if (next !== null) {
          this.send(w.from, next, w.type, w.label, w.payload);
        }
      }
      return;
    }

    if (this.mode() === 'ring') {
      if (w.type === 'ELECTION') {
        const { list = [], starter = 0 } = w.payload ?? {};
        // la vuelta termina cuando el mensaje llega a alguien que ya está en la lista:
        // normalmente el que la empezó; si ese murió, el primero que se encuentra a sí mismo
        if (to === starter || list.includes(to)) {
          const alive = list.filter((id) => this.isAlive(id));
          const max = Math.max(...alive);
          this.logEv((t) => t.lap(alive, max));
          const next = this.nextAlive(to);
          if (next === null || next === to) {
            this.finishElection(max);
          } else {
            this.send(to, next, 'COORD', `C:${max}`, { leader: max, starter: to });
          }
        } else {
          const newList = [...list, to];
          this.ringList.set(newList);
          const next = this.nextAlive(to);
          if (next === null) return;
          this.send(to, next, 'ELECTION', `E[${newList.join(',')}]`, { list: newList, starter });
        }
      } else if (w.type === 'COORD') {
        const { leader = 0, starter = 0, seen = [starter] } = w.payload ?? {};
        this.leader.set(leader);
        // igual que ELECTION: la vuelta se cierra al volver a alguien que ya lo recibió
        // (no solo al que la empezó, que puede haber muerto en el medio)
        if (seen.includes(to)) {
          this.finishElection(leader);
          return;
        }
        const next = this.nextAlive(to);
        if (next === null || next === to) {
          // quedó solo: no hay a quién avisarle
          this.finishElection(leader);
        } else {
          this.send(to, next, 'COORD', `C:${leader}`, { ...w.payload, seen: [...seen, to] });
        }
      }
    } else {
      // bully
      if (w.type === 'ELECTION') {
        this.send(to, w.from, 'OK', 'OK');
        this.startElection(to);
      } else if (w.type === 'OK') {
        if (this.awaitingOk.has(to)) {
          this.awaitingOk.delete(to);
          const from = w.from;
          this.logEv((t) => t.backsOff(to, from));
        }
      } else if (w.type === 'COORD') {
        this.leader.set(w.from);
      }
    }
  }

  toggleRun(): void {
    if (this.running()) {
      this.running.set(false);
      cancelAnimationFrame(this.rafId);
    } else {
      this.running.set(true);
      this.lastTs = performance.now();
      this.rafId = requestAnimationFrame(this.tick);
    }
  }

  private readonly tick = (now: number): void => {
    if (!this.running()) return;
    const dt = Math.min(now - this.lastTs, 100);
    this.lastTs = now;
    this.simT.update((t) => t + dt);

    // mensajes en vuelo
    const ws = this.wires().map((w) => ({ ...w, t: w.t + dt }));
    const arrived = ws.filter((w) => w.t >= w.dur);
    this.wires.set(ws.filter((w) => w.t < w.dur));
    for (const w of arrived) this.deliver(w);

    // timers: los de una elección que ya se cerró se descartan
    const valid = (tm: Timer) => tm.el === undefined || tm.el === this.election;
    const due: Timer[] = [];
    this.timers = this.timers.filter((tm) => {
      tm.t -= dt;
      if (tm.t <= 0) {
        due.push(tm);
        return false;
      }
      return valid(tm);
    });
    for (const tm of due) if (valid(tm)) tm.fn();
    this.watch();

    this.rafId = requestAnimationFrame(this.tick);
  };

  private logEv(f: (t: Text) => string): void {
    this.log.update((e) => [...e.slice(-199), f]);
  }

  private softReset(): void {
    this.nodes.set(this.fresh());
    this.wires.set([]);
    this.leader.set(N - 1);
    this.electing.set(false);
    this.msgCount.set(0);
    this.ringList.set(null);
    this.timers = [];
    this.inElection.clear();
    this.awaitingOk.clear();
    this.bullyIn.set([]);
    this.hist.set([]);
    this.hev.set([]);
    this.seqT0.set(this.simT());
    this.seqEnd.set(null);
    this.stickSeq = true;
  }

  reset(): void {
    this.running.set(false);
    cancelAnimationFrame(this.rafId);
    this.softReset();
    this.lastRing.set(null);
    this.lastBully.set(null);
    this.log.set([]);
  }

  ngOnDestroy(): void {
    cancelAnimationFrame(this.rafId);
  }
}
