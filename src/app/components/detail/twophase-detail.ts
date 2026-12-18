import { ChangeDetectionStrategy, Component, ElementRef, OnDestroy, afterRenderEffect, computed, signal, viewChild } from '@angular/core';
import { Icon } from '../kit/icon';
import { EventLog } from '../kit/event-log';
import { COMMON_EN, COMMON_ES } from '../kit/text';
import { injectText } from '../../i18n';

type PState = 'init' | 'ready' | 'committed' | 'aborted';
type MsgType = 'PREPARE' | 'VOTE-YES' | 'VOTE-NO' | 'COMMIT' | 'ABORT' | 'ACK' | 'QUERY';
type St = 'idle' | 'want' | 'ok' | 'bad' | 'dead';

interface Part {
  id: number; // 1..3
  alive: boolean;
  voteNo: boolean;
  state: PState;
  log: string[];
}

interface Wire {
  from: number; // 0 = coordinador
  to: number;
  t: number;
  dur: number;
  type: MsgType;
  /** id del mensaje en el historial de la secuencia */
  hid: number;
}

interface Timer {
  t: number;
  fn: () => void;
}

/** mensaje dibujado en la secuencia (tiempos en ms de simulación) */
interface HMsg {
  id: number;
  from: number;
  to: number;
  type: MsgType;
  t0: number;
  t1: number;
  lost: boolean;
}

type EvKind = 'down' | 'up' | 'timeout' | 'recover' | 'dies' | 'writeCommit' | 'writeAbort';

/** evento local: cae, revive, escribe la decisión… (el texto sale de t().ev) */
interface HEv {
  node: number;
  t: number;
  ev: EvKind;
  cls: 'dead' | 'ok' | 'bad' | 'idle';
}

const ES = {
  ...COMMON_ES,
  title: 'Two-Phase Commit: todos o ninguno',
  caption: 'Configurá fallas en los participantes y lanzá la transacción. Lo interesante es cuando falla.',
  start: 'Iniciar transacción',
  coordDoes: 'Qué hace el coordinador',
  stable: 'Coordinador estable',
  diesTitle: 'El coordinador muere después de recibir los votos, antes de mandar la decisión',
  dies: 'Muere tras los votos',
  view: 'Vista',
  topo: 'Topología',
  seq: 'Secuencia',
  coord: 'Coordinador',
  seqEmpty: 'Iniciá una transacción para verla en el tiempo.',
  readyBar: 'READY (incierto)',
  empty: 'vacío',
  recover: 'Recuperar coordinador',
  voteOf: (n: number) => `Voto de P${n}`,
  voteYes: 'vota SÍ',
  voteNo: 'vota NO',
  kill: 'Matar',
  revive: 'Revivir',
  globalCommit: 'COMMIT global: los 3 aplicaron los cambios',
  globalAbort: 'ABORT global: nadie aplicó nada',
  atomic: '(atomicidad preservada)',
  decisionPending: (commit: boolean, ids: number[]) => {
    const who = ids.map((i) => `P${i}`).join(', ');
    const one = ids.length === 1;
    return (
      `Decisión: ${commit ? 'COMMIT' : 'ABORT'} (ya está en el log del coordinador). ` +
      `${who} todavía no ${one ? 'la recibió: sigue READY, incierto' : 'la recibieron: siguen READY, inciertos'} y con los locks tomados.`
    );
  },
  blocked:
    '<strong>El problema del BLOQUEO de 2PC</strong>: los participantes votaron SÍ y quedaron READY, pero el coordinador murió antes de comunicar la decisión. No pueden abortar (quizá la decisión fue COMMIT) ni commitear (quizá fue ABORT) → quedan <strong>bloqueados con los locks tomados</strong> hasta que el coordinador vuelva. Esta es LA debilidad de 2PC (3PC y los protocolos de consenso existen por esto). Tocá "Recuperar coordinador".',
  protocol: 'el protocolo',
  phase1:
    '<strong>Fase 1 (votación):</strong> PREPARE → cada participante escribe en su log y vota SÍ/NO. Votar SÍ = promesa: "puedo commitear aunque me caiga".',
  phase2:
    '<strong>Fase 2 (decisión):</strong> todos SÍ → COMMIT; algún NO o timeout → ABORT. La decisión se escribe en el log ANTES de enviarse.',
  goldenRules: 'reglas de oro',
  rules:
    '· El que vota NO puede abortar solo.<br />· El que votó SÍ queda <strong>INCIERTO</strong>: no puede ni commitear ni abortar hasta saber la decisión, y con los locks tomados.<br />· Un caído sin votar = NO (timeout).',
  logEmpty:
    'Probá primero la transacción feliz. Después: un participante que vota NO, uno caído, y el gran final: el coordinador que muere tras los votos.',
  chipBlocked: 'BLOQUEADA',
  chipPhase1: (v: number, n: number) => `FASE 1 · VOTOS ${v}/${n}`,
  chipCommit: 'COMMIT GLOBAL',
  chipAbort: 'ABORT GLOBAL',
  chipNone: 'SIN TRANSACCIÓN',
  waiting: 'ESPERANDO',
  collecting: (v: number, n: number) => `JUNTA VOTOS ${v}/${n}`,
  decidedCommit: 'DECIDIÓ COMMIT',
  decidedAbort: 'DECIDIÓ ABORT',
  down: 'CAÍDO',
  blockedLabel: 'BLOQUEADO',
  uncertain: 'READY · INCIERTO',
  ev: {
    down: 'cae',
    up: 'revive',
    timeout: 'timeout',
    recover: 'vuelve → abort',
    dies: 'muere',
    writeCommit: 'escribe commit',
    writeAbort: 'escribe abort',
  } as Record<EvKind, string>,
  partUp: (n: number) => `P${n} revive.`,
  partAsks: (n: number) =>
    `P${n} revive con <code>prepared</code> en su log y sin decisión: está <strong>INCIERTO</strong>, así que le pregunta al coordinador qué se decidió.`,
  answers: (n: number, d: string) =>
    `El coordinador busca la decisión en su log y se la reenvía a P${n}: <strong>${d}</strong>.`,
  partDown: (n: number) => `P${n} se cae: no va a responder al PREPARE.`,
  partDownReady: (n: number) =>
    `P${n} se cae después de votar SÍ: al volver va a encontrar <code>prepared</code> en su log, sin la decisión, y va a tener que preguntarla.`,
  partDownKnows: (n: number, d: string) =>
    `P${n} se cae, pero su log ya tiene el resultado (<strong>${d}</strong>): al volver no tiene nada que preguntar.`,
  begin: '<strong>Fase 1</strong>: el coordinador escribe <code>begin</code> en su log y manda PREPARE a los 3.',
  timedOut: (who: string) => `Timeout: ${who} no votó. El coordinador lo cuenta como <strong>NO</strong>.`,
  recovered:
    'El coordinador vuelve y lee su log: hay <code>begin</code> pero NO hay decisión escrita → lo único seguro es <strong>ABORT</strong>. Avisa a los participantes bloqueados.',
  votesNo: (n: number) => `P${n} vota <strong>NO</strong> y aborta local: el que vota NO puede abortar solo.`,
  coordDies:
    '<strong>El coordinador MUERE</strong> justo después de juntar los votos, ANTES de escribir y comunicar la decisión. Mirá a los que votaron SÍ…',
  allYes: '<strong>Fase 2</strong>: todos votaron SÍ → el coordinador escribe <code>commit</code> y lo comunica.',
  someNo: '<strong>Fase 2</strong>: hubo al menos un NO (o timeout) → ABORT global. Los READY hacen rollback.',
};

const EN: typeof ES = {
  ...COMMON_EN,
  title: 'Two-Phase Commit: all or nothing',
  caption: 'Set up failures in the participants and launch the transaction. The interesting part is when it fails.',
  start: 'Start transaction',
  coordDoes: 'What the coordinator does',
  stable: 'Stable coordinator',
  diesTitle: 'The coordinator dies after receiving the votes, before sending the decision',
  dies: 'Dies after the votes',
  view: 'View',
  topo: 'Topology',
  seq: 'Sequence',
  coord: 'Coordinator',
  seqEmpty: 'Start a transaction to see it over time.',
  readyBar: 'READY (uncertain)',
  empty: 'empty',
  recover: 'Recover coordinator',
  voteOf: (n) => `P${n}'s vote`,
  voteYes: 'votes YES',
  voteNo: 'votes NO',
  kill: 'Kill',
  revive: 'Revive',
  globalCommit: 'Global COMMIT: all 3 applied the changes',
  globalAbort: 'Global ABORT: nobody applied anything',
  atomic: '(atomicity preserved)',
  decisionPending: (commit, ids) => {
    const who = ids.map((i) => `P${i}`).join(', ');
    return (
      `Decision: ${commit ? 'COMMIT' : 'ABORT'} (already in the coordinator's log). ` +
      `${who} ${ids.length === 1 ? "hasn't" : "haven't"} received it yet: still READY, uncertain and holding locks.`
    );
  },
  blocked:
    "<strong>2PC's BLOCKING problem</strong>: the participants voted YES and are READY, but the coordinator died before communicating the decision. They can't abort (maybe the decision was COMMIT) or commit (maybe it was ABORT) → they stay <strong>blocked holding their locks</strong> until the coordinator comes back. This is THE weakness of 2PC (3PC and consensus protocols exist because of it). Press \"Recover coordinator\".",
  protocol: 'the protocol',
  phase1:
    '<strong>Phase 1 (voting):</strong> PREPARE → each participant writes to its log and votes YES/NO. Voting YES = a promise: "I can commit even if I crash".',
  phase2:
    '<strong>Phase 2 (decision):</strong> all YES → COMMIT; any NO or timeout → ABORT. The decision is written to the log BEFORE it is sent.',
  goldenRules: 'golden rules',
  rules:
    "· Whoever votes NO can abort on its own.<br />· Whoever voted YES is <strong>UNCERTAIN</strong>: it can neither commit nor abort until it learns the decision, all while holding its locks.<br />· A node that's down and didn't vote = NO (timeout).",
  logEmpty:
    'Try the happy transaction first. Then: a participant that votes NO, one that is down, and the grand finale: the coordinator that dies after the votes.',
  chipBlocked: 'BLOCKED',
  chipPhase1: (v, n) => `PHASE 1 · VOTES ${v}/${n}`,
  chipCommit: 'GLOBAL COMMIT',
  chipAbort: 'GLOBAL ABORT',
  chipNone: 'NO TRANSACTION',
  waiting: 'WAITING',
  collecting: (v, n) => `COLLECTING VOTES ${v}/${n}`,
  decidedCommit: 'DECIDED COMMIT',
  decidedAbort: 'DECIDED ABORT',
  down: 'DOWN',
  blockedLabel: 'BLOCKED',
  uncertain: 'READY · UNCERTAIN',
  ev: {
    down: 'goes down',
    up: 'revives',
    timeout: 'timeout',
    recover: 'back → abort',
    dies: 'dies',
    writeCommit: 'writes commit',
    writeAbort: 'writes abort',
  },
  partUp: (n) => `P${n} revives.`,
  partAsks: (n) =>
    `P${n} revives with <code>prepared</code> in its log and no decision: it is <strong>UNCERTAIN</strong>, so it asks the coordinator what was decided.`,
  answers: (n, d) => `The coordinator looks up the decision in its log and resends it to P${n}: <strong>${d}</strong>.`,
  partDown: (n) => `P${n} goes down: it won't reply to the PREPARE.`,
  partDownReady: (n) =>
    `P${n} goes down after voting YES: when it comes back it will find <code>prepared</code> in its log, without the decision, and will have to ask for it.`,
  partDownKnows: (n, d) =>
    `P${n} goes down, but its log already has the outcome (<strong>${d}</strong>): when it comes back it has nothing to ask.`,
  begin: '<strong>Phase 1</strong>: the coordinator writes <code>begin</code> to its log and sends PREPARE to all 3.',
  timedOut: (who) => `Timeout: ${who} didn't vote. The coordinator counts it as <strong>NO</strong>.`,
  recovered:
    'The coordinator comes back and reads its log: there is a <code>begin</code> but NO decision written → the only safe option is <strong>ABORT</strong>. It notifies the blocked participants.',
  votesNo: (n) => `P${n} votes <strong>NO</strong> and aborts locally: whoever votes NO can abort on its own.`,
  coordDies:
    '<strong>The coordinator DIES</strong> right after collecting the votes, BEFORE writing and communicating the decision. Watch the ones that voted YES…',
  allYes: '<strong>Phase 2</strong>: everyone voted YES → the coordinator writes <code>commit</code> and communicates it.',
  someNo: '<strong>Phase 2</strong>: there was at least one NO (or a timeout) → global ABORT. The READY ones roll back.',
};

type Text = typeof ES;

/** tramo en el que un participante quedó READY (incierto) */
interface HBar {
  node: number;
  t0: number;
  t1: number | null;
}

/** topología: coordinador arriba, los tres participantes abajo */
const POS = [
  { x: 240, y: 52 },
  { x: 90, y: 232 },
  { x: 240, y: 232 },
  { x: 390, y: 232 },
];
const NW = 124;
const NH = 46;
/** secuencia: una columna por nodo, el tiempo hacia abajo */
const COLS = [96, 208, 320, 432];
const SEQ_W = 480;
const HEAD_H = 46; // la franja fija con los nodos
/** alto visible del cuerpo; si la transacción dura más, se scrollea */
const BODY_MIN_H = 244;
const SEQ_TOP = 14;
const SEQ_BOT = 16;
/** px por ms, siempre la misma escala: una transacción larga se alarga hacia abajo, no se aplasta */
const SEQ_K = 0.075;
const FLIGHT = 900;

const KIND: Record<MsgType, string> = {
  PREPARE: 'req',
  QUERY: 'req',
  'VOTE-YES': 'yes',
  ACK: 'yes',
  'VOTE-NO': 'no',
  COMMIT: 'commit',
  ABORT: 'abort',
};

/**
 * Two-phase commit (twophase_coordinator.rs / twophase_stakeholder.rs):
 * PREPARE/votos + COMMIT/ABORT. Inyectá fallas: voto NO, participante caído,
 * o matá al coordinador tras los votos para ver el problema del BLOQUEO.
 * El reloj de la secuencia solo corre mientras pasa algo (mensajes o timeouts).
 */
@Component({
  selector: 'app-twophase-detail',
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
          <button type="button" class="btn primary" (click)="start()" [disabled]="phase() === 'prepare' || !coordAlive()">
            <app-icon name="play" /> {{ t().start }}
          </button>
          <div class="seg" role="group" [attr.aria-label]="t().coordDoes">
            <button type="button" [class.on]="!killAfterVotes()" [attr.aria-pressed]="!killAfterVotes()" (click)="killAfterVotes() && toggleKill()">{{ t().stable }}</button>
            <button type="button" [class.on]="killAfterVotes()" [class.bad]="killAfterVotes()" [attr.aria-pressed]="killAfterVotes()"
                    (click)="!killAfterVotes() && toggleKill()"
                    [title]="t().diesTitle">{{ t().dies }}</button>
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
            <span [class]="'chip ' + phaseChip().cls">{{ phaseChip().text }}</span>
          </div>

          <div class="scroll">
            @if (view() === 'topo') {
              <svg class="topo" viewBox="0 0 480 290">
                @for (i of [1, 2, 3]; track i) {
                  <line [attr.x1]="pos[0].x" [attr.y1]="pos[0].y" [attr.x2]="pos[i].x" [attr.y2]="pos[i].y" class="link" />
                }
                @for (w of wires(); track w.hid) {
                  <line [attr.x1]="pos[w.from].x" [attr.y1]="pos[w.from].y" [attr.x2]="wx(w)" [attr.y2]="wy(w)" [attr.class]="'msg ' + kind[w.type]" />
                }
                @for (i of [0, 1, 2, 3]; track i) {
                  <rect [attr.x]="pos[i].x - nw / 2" [attr.y]="pos[i].y - nh / 2" [attr.width]="nw" [attr.height]="nh" rx="8"
                        [attr.class]="'box ' + nodeSt(i)" />
                  <text [attr.x]="pos[i].x" [attr.y]="pos[i].y - 3" text-anchor="middle" [attr.class]="'bx-t ' + nodeSt(i)">{{ i === 0 ? t().coord : 'P' + i }}</text>
                  <text [attr.x]="pos[i].x" [attr.y]="pos[i].y + 13" text-anchor="middle" [attr.class]="'bx-s ' + nodeSt(i)">{{ nodeLabel(i) }}</text>
                }
                @for (w of wires(); track w.hid) {
                  <circle [attr.cx]="wx(w)" [attr.cy]="wy(w)" r="5" [attr.class]="'dot ' + kind[w.type]" />
                  <text [attr.x]="wx(w)" [attr.y]="wy(w) - 9" text-anchor="middle" [attr.class]="'mlabel ' + kind[w.type]">{{ w.type }}</text>
                }
              </svg>
            } @else {
              <div class="seqwrap">
              <!-- encabezados fijos: no se van al scrollear -->
              <div class="seq-head">
                <svg class="seq" [attr.viewBox]="'0 0 ' + seqW + ' ' + headH">
                  @for (x of cols; track $index; let i = $index) {
                    <line [attr.x1]="x" [attr.x2]="x" y1="38" [attr.y2]="headH" class="lifeline" [class.dead]="nodeSt(i) === 'dead'" />
                    <rect [attr.x]="x - 46" y="8" width="92" height="30" rx="7" [attr.class]="'box ' + nodeSt(i)" />
                    <text [attr.x]="x" y="28" text-anchor="middle" [attr.class]="'bx-t sm ' + nodeSt(i)">{{ i === 0 ? t().coord : 'P' + i }}</text>
                  }
                </svg>
              </div>
              <!-- el tiempo hacia abajo a escala fija: alto fijo con scroll, sigue a lo más nuevo -->
              <div class="seq-body" #seqBody (scroll)="onSeqScroll()" [style.aspect-ratio]="seqW + ' / ' + bodyMinH">
              <svg class="seq" [attr.viewBox]="'0 0 ' + seqW + ' ' + seq().h">
                <defs>
                  @for (k of markerKinds; track k) {
                    <marker [attr.id]="'tp-' + k" orient="auto" viewBox="0 0 8 8" markerWidth="5" markerHeight="5" refX="7" refY="4">
                      <path d="M0 0 L8 4 L0 8 Z" [attr.fill]="headFill[k]" />
                    </marker>
                  }
                </defs>
                @for (x of cols; track $index; let i = $index) {
                  <line [attr.x1]="x" [attr.x2]="x" y1="0" [attr.y2]="seq().h" class="lifeline" [class.dead]="nodeSt(i) === 'dead'" />
                }
                @for (b of seq().bars; track $index) {
                  <rect [attr.x]="b.x - 4" [attr.y]="b.y0" width="8" [attr.height]="b.h" rx="2" class="bar want" />
                }
                @if (seq().msgs.length === 0) {
                  <text x="264" [attr.y]="bodyMinH / 2" text-anchor="middle" class="seq-empty">{{ t().seqEmpty }}</text>
                }
                @for (m of seq().msgs; track $index) {
                  <line [attr.x1]="m.x1" [attr.y1]="m.y1" [attr.x2]="m.x2" [attr.y2]="m.y2" [attr.class]="'msg ' + m.cls"
                        [attr.marker-end]="'url(#tp-' + m.cls + ')'" />
                  @if (m.label) {
                    <text [attr.x]="m.lx" [attr.y]="m.y1 - 4" [attr.text-anchor]="m.anchor" [attr.class]="'mlabel sm ' + m.cls">{{ m.label }}</text>
                  }
                }
                @for (e of seq().evs; track $index) {
                  <circle [attr.cx]="e.x" [attr.cy]="e.y" r="4" [attr.class]="'ev ' + e.cls" />
                  <text [attr.x]="e.x + (e.left ? -8 : 8)" [attr.y]="e.y + 4" [attr.text-anchor]="e.left ? 'end' : 'start'" [attr.class]="'ev-t ' + e.cls">{{ e.label }}</text>
                }
              </svg>
              </div>
              </div>
            }
          </div>

          <div class="legend">
            <span class="lg"><i class="sw req"></i>PREPARE</span>
            <span class="lg"><i class="sw yes"></i>VOTE-YES / ACK</span>
            <span class="lg"><i class="sw no"></i>VOTE-NO</span>
            <span class="lg"><i class="sw commit"></i>COMMIT</span>
            <span class="lg"><i class="sw abort"></i>ABORT</span>
            @if (view() === 'seq') { <span class="lg"><i class="sw bar"></i>{{ t().readyBar }}</span> }
          </div>
        </div>

        <aside class="side">
          <div class="panel node" [attr.data-st]="nodeSt(0)">
            <div class="r-head">
              <strong>{{ t().coord }}</strong>
              <span [class]="'chip ' + chipCls(nodeSt(0))">{{ nodeLabel(0) }}</span>
            </div>
            <div class="wal">
              <span class="wal-t">log</span>
              @for (l of coordLog(); track $index) { <span class="wal-e">{{ l }}</span> }
              @if (coordLog().length === 0) { <span class="wal-empty">{{ t().empty }}</span> }
            </div>
            @if (!coordAlive()) {
              <button type="button" class="btn small" (click)="reviveCoord()"><app-icon name="power" /> {{ t().recover }}</button>
            }
          </div>

          @for (p of parts(); track p.id) {
            <div class="panel node" [attr.data-st]="nodeSt(p.id)">
              <div class="r-head">
                <strong>P{{ p.id }}</strong>
                <span [class]="'chip ' + chipCls(nodeSt(p.id))">{{ nodeLabel(p.id) }}</span>
              </div>
              <div class="wal">
                <span class="wal-t">log</span>
                @for (l of p.log; track $index) { <span class="wal-e">{{ l }}</span> }
                @if (p.log.length === 0) { <span class="wal-empty">{{ t().empty }}</span> }
              </div>
              <div class="pbtns">
                <div class="seg sm" role="group" [attr.aria-label]="t().voteOf(p.id)">
                  <button type="button" [class.on]="!p.voteNo" [disabled]="phase() === 'prepare'" (click)="p.voteNo && toggleVote(p.id)">{{ t().voteYes }}</button>
                  <button type="button" [class.on]="p.voteNo" [class.bad]="p.voteNo" [disabled]="phase() === 'prepare'" (click)="!p.voteNo && toggleVote(p.id)">{{ t().voteNo }}</button>
                </div>
                <button type="button" class="btn small" [class.danger]="p.alive" (click)="togglePart(p.id)"
                        [disabled]="phase() === 'prepare' && p.alive">
                  <app-icon name="power" /> {{ p.alive ? t().kill : t().revive }}
                </button>
              </div>
            </div>
          }
        </aside>
      </div>

      @if (result(); as r) {
        <div class="result" [class.ok]="r === 'commit'">
          @if (pendingParts().length === 0) {
            {{ r === 'commit' ? t().globalCommit : t().globalAbort }}
            {{ t().atomic }}
          } @else {
            {{ t().decisionPending(r === 'commit', pendingParts()) }}
          }
        </div>
      }

      @if (blocked()) {
        <div class="blocked" [innerHTML]="t().blocked"></div>
      }

      <div class="notes">
        <div class="panel">
          <div class="p-title">{{ t().protocol }}</div>
          <ol class="proto">
            <li [class.now]="phase() === 'prepare'" [innerHTML]="t().phase1"></li>
            <li [class.now]="phase() === 'done' && !!result()" [innerHTML]="t().phase2"></li>
          </ol>
        </div>
        <div class="panel">
          <div class="p-title">{{ t().goldenRules }}</div>
          <div class="p-note" [innerHTML]="t().rules"></div>
        </div>
      </div>

      <app-event-log [entries]="events()">
        <span empty>{{ t().logEmpty }}</span>
      </app-event-log>
    </div>
  `,
  styles: `
    .board { display: flex; gap: 12px; align-items: stretch; }
    .stage { flex: 1; }
    .side { width: 270px; flex-shrink: 0; gap: 8px; }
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
    .seg button.on.bad { background: var(--st-dead); color: #fff; }

    svg text { paint-order: stroke; stroke: var(--w-stage); stroke-width: 3px; stroke-linejoin: round; }
    .link { stroke: #2f3a48; stroke-width: 1.5; stroke-dasharray: 2 5; }
    .lifeline { stroke: #3a4554; stroke-width: 1.5; stroke-dasharray: 3 5; }
    .lifeline.dead { stroke: var(--st-dead); opacity: 0.45; }

    .msg { stroke-width: 2; fill: none; }
    .seq .msg { stroke-width: 1.6; }
    .msg.req { stroke: #9aa7b5; }
    .msg.yes { stroke: var(--st-act); stroke-dasharray: 6 5; }
    .msg.no { stroke: var(--st-dead); stroke-dasharray: 6 5; }
    .msg.commit { stroke: var(--st-ok); }
    .msg.abort { stroke: var(--st-dead); }
    .msg.lost { stroke: var(--st-dead); stroke-dasharray: 2 4; opacity: 0.8; }
    .dot { stroke: var(--w-stage); stroke-width: 2; }
    .dot.req { fill: #9aa7b5; }
    .dot.yes { fill: var(--st-act); }
    .dot.no, .dot.abort { fill: var(--st-dead); }
    .dot.commit { fill: var(--st-ok); }
    .mlabel { font-family: Consolas, monospace; font-size: 10.5px; font-weight: 700; }
    .mlabel.sm { font-size: 9.5px; }
    .mlabel.req { fill: #c3ccd6; }
    .mlabel.yes { fill: #7fb0ff; }
    .mlabel.no, .mlabel.abort, .mlabel.lost { fill: var(--st-dead-fg); }
    .mlabel.commit { fill: var(--st-ok-fg); }

    .box { fill: var(--w-card); stroke: var(--st-idle-line); stroke-width: 1; }
    .box.want { fill: var(--st-wait-bg); stroke: var(--st-wait); stroke-dasharray: 4 3; stroke-width: 1.5; }
    .box.ok { fill: var(--st-ok-bg); stroke: var(--st-ok); stroke-width: 1.5; }
    .box.bad { fill: var(--st-dead-bg); stroke: var(--st-dead); stroke-width: 1.5; }
    .box.dead { fill: var(--st-dead-bg); stroke: var(--st-dead); stroke-dasharray: 3 3; }
    .bx-t { fill: #e6edf3; font-size: 14px; font-weight: 700; stroke: none; }
    .bx-t.sm { font-size: 12.5px; }
    .bx-t.dead { fill: var(--st-dead-fg); }
    .bx-s { fill: var(--st-idle); font-size: 10px; font-weight: 700; letter-spacing: 0.05em; stroke: none; }
    .bx-s.want { fill: var(--st-wait-fg); }
    .bx-s.ok { fill: var(--st-ok-fg); }
    .bx-s.bad, .bx-s.dead { fill: var(--st-dead-fg); }

    .bar.want { fill: var(--st-wait); opacity: 0.8; }
    .ev { stroke: var(--w-stage); stroke-width: 2; fill: #e6edf3; }
    .ev.dead, .ev.bad { fill: var(--st-dead); }
    .ev.ok { fill: var(--st-ok); }
    .ev-t { font-size: 10px; font-weight: 700; fill: #a8b3c0; }
    .ev-t.dead, .ev-t.bad { fill: var(--st-dead-fg); }
    .ev-t.ok { fill: var(--st-ok-fg); }
    .seq-empty { fill: var(--st-idle); font-size: 12px; font-style: italic; }

    .legend { justify-content: center; gap: 12px; margin-top: 6px; }
    .lg { display: inline-flex; align-items: center; gap: 6px; font-size: 0.66rem; color: var(--text-dim); font-family: Consolas, monospace; }
    .sw { display: inline-block; width: 18px; height: 0; border-top: 2px solid #9aa7b5; }
    .sw.yes { border-top: 2px dashed var(--st-act); }
    .sw.no { border-top: 2px dashed var(--st-dead); }
    .sw.commit { border-top-color: var(--st-ok); }
    .sw.abort { border-top-color: var(--st-dead); }
    .sw.bar { width: 8px; height: 12px; border: none; border-radius: 2px; background: var(--st-wait); }

    .node[data-st='want'] { border-color: var(--st-wait); border-style: dashed; }
    .node[data-st='ok'] { border-color: var(--st-ok); }
    .node[data-st='bad'] { border-color: var(--st-dead); }
    .node[data-st='dead'] { border-color: var(--st-dead); border-style: dashed; }
    .r-head { display: flex; justify-content: space-between; align-items: center; gap: 6px; font-size: 0.8rem; margin-bottom: 6px; }
    .r-head strong { color: #fff; }
    .wal { display: flex; gap: 4px; align-items: center; flex-wrap: wrap; background: var(--w-stage); border: 1px solid var(--w-line); border-radius: 6px; padding: 3px 6px; min-height: 24px; }
    .wal-t { font-size: 0.58rem; color: var(--st-idle); font-weight: 700; text-transform: uppercase; letter-spacing: 0.08em; margin-right: 2px; }
    .wal-e { font-family: Consolas, monospace; font-size: 0.62rem; color: #e6edf3; background: var(--w-card); border: 1px solid var(--w-line); border-radius: 4px; padding: 0 5px; }
    .wal-empty { font-size: 0.6rem; color: var(--st-idle); font-style: italic; }
    .pbtns { display: flex; gap: 6px; align-items: center; justify-content: space-between; margin-top: 7px; }
    .seg.sm { padding: 2px; }
    .seg.sm button { height: 24px; padding: 0 8px; font-size: 0.7rem; }
    .seg.sm button:disabled { opacity: 0.5; cursor: default; }
    .node > .btn.small { margin-top: 7px; }

    .result { margin-top: 12px; background: var(--st-dead-bg); border: 1px solid var(--st-dead); color: var(--st-dead-fg); border-radius: 10px; padding: 9px 14px; font-size: 0.88rem; font-weight: 700; text-align: center; }
    .result.ok { background: var(--st-ok-bg); border-color: var(--st-ok); color: var(--st-ok-fg); }
    .blocked { margin-top: 12px; background: var(--st-wait-bg); border: 1px dashed var(--st-wait); border-radius: 10px; padding: 12px 14px; font-size: 0.88rem; line-height: 1.55; }
    .blocked strong { color: var(--st-wait-fg); }

    .notes { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; margin-top: 12px; }
    .proto { margin: 0; padding-left: 16px; font-size: 0.74rem; color: var(--text-dim); line-height: 1.5; }
    .proto li { margin-bottom: 6px; padding: 2px 4px; border-radius: 5px; }
    .proto li.now { background: var(--st-act-bg); color: var(--text); }
    .proto strong { color: var(--text); }

    @media (max-width: 760px) {
      .board { flex-direction: column; }
      .side { width: 100%; }
      .scroll { overflow-x: auto; }
      .topo, .seqwrap { min-width: 440px; }
      .notes { grid-template-columns: 1fr; }
    }
  `,
})
export class TwophaseDetail implements OnDestroy {
  readonly pos = POS;
  readonly nw = NW;
  readonly nh = NH;
  readonly cols = COLS;
  readonly kind = KIND;
  readonly markerKinds = ['req', 'yes', 'no', 'commit', 'abort', 'lost'];
  readonly headFill: Record<string, string> = {
    req: '#9aa7b5',
    yes: '#4c8dff',
    no: '#ef5350',
    commit: '#3fb950',
    abort: '#ef5350',
    lost: '#ef5350',
  };

  readonly seqW = SEQ_W;
  readonly headH = HEAD_H;
  readonly bodyMinH = BODY_MIN_H;

  readonly view = signal<'topo' | 'seq'>('topo');
  readonly running = signal(false);
  readonly phase = signal<'idle' | 'prepare' | 'done'>('idle');
  readonly coordAlive = signal(true);
  readonly killAfterVotes = signal(false);
  readonly coordLog = signal<string[]>([]);
  readonly parts = signal<Part[]>(this.fresh());
  readonly wires = signal<Wire[]>([]);
  readonly result = signal<'commit' | 'abort' | null>(null);
  readonly t = injectText(ES, EN);
  /** el log guarda funciones de los textos, así se vuelve a armar al cambiar de idioma */
  private readonly log = signal<((t: Text) => string)[]>([]);
  readonly events = computed(() => {
    const t = this.t();
    return this.log().map((f) => f(t));
  });

  /* historial para la secuencia */
  readonly simT = signal(0);
  readonly hist = signal<HMsg[]>([]);
  readonly hev = signal<HEv[]>([]);
  readonly hbars = signal<HBar[]>([]);
  private readonly seqT0 = signal(0);

  private readonly _votesTick = signal(0);
  private votes: Record<number, boolean> = {};
  private acks = 0;
  private timers: Timer[] = [];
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

  readonly aliveParts = computed(() => this.parts().filter((p) => p.alive).length);
  readonly votesIn = computed(() => {
    this._votesTick(); // dependencia reactiva: votes es un campo plano
    return Object.keys(this.votes).length;
  });
  readonly blocked = computed(
    () => !this.coordAlive() && this.parts().some((p) => p.alive && p.state === 'ready'),
  );
  /** ya hay decisión pero estos participantes no la recibieron (mensaje en vuelo o perdido) */
  readonly pendingParts = computed(() => this.parts().filter((p) => p.state === 'ready').map((p) => p.id));

  readonly phaseChip = computed<{ cls: string; text: string }>(() => {
    const t = this.t();
    if (this.blocked()) return { cls: 'want', text: t.chipBlocked };
    if (this.phase() === 'prepare') return { cls: 'want', text: t.chipPhase1(this.votesIn(), this.parts().length) };
    const r = this.result();
    if (r === 'commit') return { cls: 'ok', text: t.chipCommit };
    if (r === 'abort') return { cls: 'dead', text: t.chipAbort };
    return { cls: '', text: t.chipNone };
  });

  /** la transacción dibujada en el tiempo */
  readonly seq = computed(() => {
    const now = this.simT();
    const tx = this.t();
    const t0 = this.seqT0();
    const hist = this.hist();
    const idle = this.wires().length === 0;
    const last = Math.max(t0, ...hist.map((m) => m.t1), ...this.hev().map((e) => e.t));
    const end = idle ? Math.min(now, last) + 150 : now;
    const y = (t: number) => SEQ_TOP + (t - t0) * SEQ_K;
    const h = Math.max(BODY_MIN_H, Math.ceil(y(end) + SEQ_BOT));
    const seen = new Set<string>();
    const msgs = hist.map((m) => {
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
        x1,
        y1: y(m.t0),
        x2,
        y2: y(tEnd),
        cls: m.lost ? 'lost' : KIND[m.type],
        label: first ? m.type : '',
        lx: x1 + (right ? 6 : -6),
        anchor: right ? 'start' : 'end',
      };
    });
    const evs = this.hev()
      .filter((e) => e.t >= t0)
      // las notas del coordinador van a su izquierda, donde no pasan flechas
      .map((e) => ({ x: COLS[e.node], y: y(e.t), label: tx.ev[e.ev], cls: e.cls, left: e.node === 0 || e.node === 3 }));
    const bars = this.hbars().map((b) => {
      const y0 = y(b.t0);
      return { x: COLS[b.node], y0, h: Math.max(2, y(b.t1 ?? end) - y0) };
    });
    return { msgs, evs, bars, h };
  });

  private fresh(): Part[] {
    return [1, 2, 3].map((id) => ({ id, alive: true, voteNo: false, state: 'init' as PState, log: [] }));
  }

  /* --- estado de cada nodo con el código de color del kit --- */
  nodeSt(i: number): St {
    if (i === 0) {
      if (!this.coordAlive()) return 'dead';
      if (this.phase() === 'prepare') return 'want';
      const r = this.result();
      return r === 'commit' ? 'ok' : r === 'abort' ? 'bad' : 'idle';
    }
    const p = this.parts()[i - 1];
    if (!p.alive) return 'dead';
    const map: Record<PState, St> = { init: 'idle', ready: 'want', committed: 'ok', aborted: 'bad' };
    return map[p.state];
  }
  nodeLabel(i: number): string {
    const st = this.nodeSt(i);
    const t = this.t();
    if (i === 0) {
      const map: Record<St, string> = {
        idle: t.waiting,
        want: t.collecting(this.votesIn(), this.parts().length),
        ok: t.decidedCommit,
        bad: t.decidedAbort,
        dead: t.down,
      };
      return map[st];
    }
    if (st === 'want') return this.blocked() ? t.blockedLabel : t.uncertain;
    const map: Record<St, string> = { idle: t.waiting, ok: 'COMMIT', bad: 'ABORT', dead: t.down, want: '' };
    return map[st];
  }
  chipCls(st: St): string {
    return st === 'bad' ? 'dead' : st;
  }

  wx(w: Wire): number {
    const p = Math.min(w.t / w.dur, 1);
    return POS[w.from].x + (POS[w.to].x - POS[w.from].x) * p;
  }
  wy(w: Wire): number {
    const p = Math.min(w.t / w.dur, 1);
    return POS[w.from].y + (POS[w.to].y - POS[w.from].y) * p;
  }

  private note(node: number, ev: EvKind, cls: HEv['cls']): void {
    this.hev.update((es) => [...es, { node, t: this.simT(), ev, cls }]);
  }

  private closeBar(node: number): void {
    const t = this.simT();
    this.hbars.update((bs) => bs.map((b) => (b.node === node && b.t1 === null ? { ...b, t1: t } : b)));
  }

  setView(v: 'topo' | 'seq'): void {
    this.stickSeq = true;
    this.view.set(v);
  }

  onSeqScroll(): void {
    const el = this.seqRef()?.nativeElement;
    if (el) this.stickSeq = el.scrollTop + el.clientHeight >= el.scrollHeight - 6;
  }

  toggleVote(id: number): void {
    const ps = this.parts().map((p) => (p.id === id ? { ...p, voteNo: !p.voteNo } : p));
    this.parts.set(ps);
  }

  togglePart(id: number): void {
    const ps = this.parts().map((p) => (p.id === id ? { ...p, alive: !p.alive } : p));
    this.parts.set(ps);
    const p = ps.find((x) => x.id === id)!;
    this.note(id, p.alive ? 'up' : 'down', p.alive ? 'idle' : 'dead');
    if (!p.alive) this.closeBar(id);
    const alive = p.alive;
    if (alive && p.state === 'ready') {
      // recovery del participante: votó SÍ y no sabe la decisión → se la pregunta al coordinador
      this.logEv((t) => t.partAsks(id));
      this.hbars.update((bs) => [...bs, { node: id, t0: this.simT(), t1: null }]);
      this.send(id, 0, 'QUERY');
      if (!this.running()) this.toggleRun();
      return;
    }
    const { state } = p;
    this.logEv((t) =>
      alive ? t.partUp(id)
      : state === 'ready' ? t.partDownReady(id)
      : state === 'init' ? t.partDown(id)
      : t.partDownKnows(id, state === 'committed' ? 'COMMIT' : 'ABORT'),
    );
  }

  toggleKill(): void {
    this.killAfterVotes.update((v) => !v);
  }

  start(): void {
    if (this.phase() === 'prepare' || !this.coordAlive()) return;
    // la secuencia arranca de cero: se conservan las caídas previas (el reloj está quieto)
    const now = this.simT();
    this.hist.set([]);
    this.hbars.set([]);
    this.hev.update((es) => es.filter((e) => e.t >= now - 1));
    this.seqT0.set(now - 120);
    this.stickSeq = true;
    // limpiar la transacción anterior, con lo que haya quedado en vuelo: si no, su timeout
    // de votos vence en el medio de esta y la aborta
    this.timers = [];
    this.wires.set([]);
    this.parts.update((ps) => ps.map((p) => ({ ...p, state: 'init' as PState, log: [] })));
    this.coordLog.set(['begin']);
    this.result.set(null);
    this.votes = {};
    this._votesTick.update((v) => v + 1);
    this.acks = 0;
    this.phase.set('prepare');
    this.logEv((t) => t.begin);
    for (const p of this.parts()) {
      this.send(0, p.id, 'PREPARE');
    }
    // timeout de votos: un caído cuenta como NO
    this.timers.push({
      t: 3200,
      fn: () => {
        if (this.phase() !== 'prepare' || !this.coordAlive()) return;
        const missing = this.parts().filter((p) => this.votes[p.id] === undefined);
        if (missing.length > 0) {
          const who = missing.map((p) => 'P' + p.id).join(', ');
          this.logEv((t) => t.timedOut(who));
          this.note(0, 'timeout', 'bad');
          for (const m of missing) this.votes[m.id] = false;
          this.decide();
        }
      },
    });
    if (!this.running()) this.toggleRun();
  }

  reviveCoord(): void {
    if (this.coordAlive()) return;
    this.coordAlive.set(true);
    // recovery: el log no tiene decisión → abortar es lo único seguro
    this.coordLog.update((l) => [...l, 'recovery', 'abort']);
    this.note(0, 'recover', 'bad');
    this.logEv((t) => t.recovered);
    for (const p of this.parts()) {
      if (p.alive && p.state === 'ready') this.send(0, p.id, 'ABORT');
    }
    this.result.set('abort');
    this.phase.set('done');
    if (!this.running()) this.toggleRun();
  }

  private send(from: number, to: number, type: MsgType): void {
    const hid = ++this.msgSeq;
    const t0 = this.simT();
    this.hist.update((h) => [...h, { id: hid, from, to, type, t0, t1: t0 + FLIGHT, lost: false }]);
    this.wires.update((ws) => [...ws, { from, to, t: 0, dur: FLIGHT, type, hid }]);
  }

  private markLost(w: Wire): void {
    this.hist.update((h) => h.map((m) => (m.id === w.hid ? { ...m, lost: true } : m)));
  }

  private deliver(w: Wire): void {
    if (w.to === 0) {
      // llega al coordinador
      if (!this.coordAlive()) {
        this.markLost(w);
        return;
      }
      if (w.type === 'VOTE-YES' || w.type === 'VOTE-NO') {
        this.votes[w.from] = w.type === 'VOTE-YES';
        this._votesTick.update((v) => v + 1);
        if (Object.keys(this.votes).length === this.parts().length) this.decide();
      } else if (w.type === 'ACK') {
        this.acks++;
      } else if (w.type === 'QUERY') {
        // responde con lo que tenga escrito; si todavía no decidió, avisará al decidir
        const d = this.coordLog().includes('commit') ? 'COMMIT' : this.coordLog().includes('abort') ? 'ABORT' : null;
        if (d) {
          const id = w.from;
          this.logEv((t) => t.answers(id, d));
          this.send(0, id, d);
        }
      }
      return;
    }
    const ps = this.parts().map((p) => ({ ...p, log: [...p.log] }));
    const p = ps.find((x) => x.id === w.to)!;
    if (!p.alive) {
      this.markLost(w);
      return;
    }
    if (w.type === 'PREPARE') {
      if (p.voteNo) {
        p.log.push('abort');
        p.state = 'aborted';
        this.send(p.id, 0, 'VOTE-NO');
        const id = p.id;
        this.logEv((t) => t.votesNo(id));
      } else {
        p.log.push('prepared');
        p.state = 'ready';
        this.hbars.update((bs) => [...bs, { node: p.id, t0: this.simT(), t1: null }]);
        this.send(p.id, 0, 'VOTE-YES');
      }
    } else if (w.type === 'COMMIT') {
      // un duplicado (respuesta a QUERY que se cruzó con el COMMIT original) no se aplica dos veces
      if (p.state === 'ready') {
        p.log.push('commit');
        p.state = 'committed';
        this.closeBar(p.id);
        this.send(p.id, 0, 'ACK');
      }
    } else if (w.type === 'ABORT') {
      if (p.state === 'ready') {
        p.log.push('rollback');
        p.state = 'aborted';
        this.closeBar(p.id);
      }
    }
    this.parts.set(ps);
  }

  private decide(): void {
    if (this.phase() !== 'prepare') return;
    if (this.killAfterVotes()) {
      // el modo queda elegido: la falla se repite en cada transacción hasta cambiarlo o reiniciar
      this.coordAlive.set(false);
      this.note(0, 'dies', 'dead');
      this.logEv((t) => t.coordDies);
      return;
    }
    const allYes = this.parts().every((p) => this.votes[p.id] === true);
    if (allYes) {
      this.coordLog.update((l) => [...l, 'commit']);
      this.note(0, 'writeCommit', 'ok');
      this.logEv((t) => t.allYes);
      for (const p of this.parts()) {
        if (p.alive && p.state === 'ready') this.send(0, p.id, 'COMMIT');
      }
      this.result.set('commit');
    } else {
      this.coordLog.update((l) => [...l, 'abort']);
      this.note(0, 'writeAbort', 'bad');
      this.logEv((t) => t.someNo);
      for (const p of this.parts()) {
        if (p.alive && p.state === 'ready') this.send(0, p.id, 'ABORT');
      }
      this.result.set('abort');
    }
    this.phase.set('done');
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
    // el reloj de la secuencia solo avanza mientras hay algo en curso: así la espera del
    // bloqueo (lo que tardes en tocar "Recuperar") no aplasta el diagrama
    this.simT.update((t) => t + dt);

    const ws = this.wires().map((w) => ({ ...w, t: w.t + dt }));
    const arrived = ws.filter((w) => w.t >= w.dur);
    this.wires.set(ws.filter((w) => w.t < w.dur));
    for (const w of arrived) this.deliver(w);

    const due: Timer[] = [];
    this.timers = this.timers.filter((tm) => {
      tm.t -= dt;
      if (tm.t <= 0) {
        due.push(tm);
        return false;
      }
      return true;
    });
    for (const tm of due) tm.fn();

    // sin nada en vuelo ni pendiente no hay qué animar: el próximo mensaje lo vuelve a arrancar
    if (this.wires().length === 0 && this.timers.length === 0) this.running.set(false);
    else this.rafId = requestAnimationFrame(this.tick);
  };

  private logEv(f: (t: Text) => string): void {
    this.log.update((e) => [...e.slice(-199), f]);
  }

  reset(): void {
    this.running.set(false);
    cancelAnimationFrame(this.rafId);
    this.phase.set('idle');
    this.coordAlive.set(true);
    this.killAfterVotes.set(false);
    this.coordLog.set([]);
    this.parts.set(this.fresh());
    this.wires.set([]);
    this.result.set(null);
    this.log.set([]);
    this.hist.set([]);
    this.hev.set([]);
    this.hbars.set([]);
    this.seqT0.set(this.simT());
    this.stickSeq = true;
    this.votes = {};
    this._votesTick.update((v) => v + 1);
    this.acks = 0;
    this.timers = [];
  }

  ngOnDestroy(): void {
    cancelAnimationFrame(this.rafId);
  }
}
