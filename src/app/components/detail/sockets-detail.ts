import { ChangeDetectionStrategy, Component, OnDestroy, computed } from '@angular/core';
import { SteppedAnim } from './stepped';
import { StepControls } from '../kit/step-controls';
import { StepFooter } from '../kit/step-footer';

interface Box {
  id: string;
  label: string;
  y: number;
  blocking?: boolean;
}

interface Arrow {
  dir: 'c2s' | 's2c';
  y: number;
  label: string;
  kind?: 'hs' | 'data' | 'close';
}

interface SockStep {
  active: string[]; // ids de cajas resaltadas
  wait?: string[]; // llamadas bloqueadas en este paso (esperando, todavía no retornaron)
  arrows: Arrow[];
  established?: boolean;
  msg: string;
}

const SERVER: Box[] = [
  { id: 's_socket', label: 'socket()', y: 7 },
  { id: 's_bind', label: 'bind()', y: 15.5 },
  { id: 's_listen', label: 'listen()', y: 24 },
  { id: 's_accept', label: 'accept()', y: 34.5, blocking: true },
  { id: 's_read', label: 'read()', y: 60, blocking: true },
  { id: 's_write', label: 'write()', y: 70 },
  { id: 's_close', label: 'close()', y: 84 },
];

const CLIENT: Box[] = [
  { id: 'c_socket', label: 'socket()', y: 34.5 },
  { id: 'c_connect', label: 'connect()', y: 43, blocking: true },
  { id: 'c_write', label: 'write()', y: 60 },
  { id: 'c_read', label: 'read()', y: 70, blocking: true },
  { id: 'c_close', label: 'close()', y: 84 },
];

const STEPS: SockStep[] = [
  {
    active: ['s_socket'], arrows: [],
    msg: 'El <strong>servidor</strong> crea el socket: <code>socket(family, type, protocol)</code> <strong>reserva recursos</strong> y retorna el <strong>file descriptor</strong> (o −1 si falla). Todavía no está atado a ninguna dirección.',
  },
  {
    active: ['s_bind'], arrows: [],
    msg: '<code>bind()</code> le asigna una <strong>dirección local</strong>. Es <strong>imprescindible en el servidor</strong>: el cliente tiene que saber a dónde conectarse. <em>(En Rust, <code>TcpListener::bind</code> hace el socket y el bind en un solo paso.)</em>',
  },
  {
    active: ['s_listen'], arrows: [],
    msg: '<code>listen(fd, backlog)</code> convierte el socket en <strong>PASIVO</strong>: empieza a escuchar solicitudes y las va <strong>encolando</strong>. Cada una queda en distintas etapas del handshake hasta quedar establecida.',
  },
  {
    active: ['s_accept'], wait: ['s_accept'], arrows: [],
    msg: '<code>accept()</code> extrae de la cola una conexión <strong>ya establecida</strong>. Es una <strong>operación BLOQUEANTE</strong>: si no hay ninguna, el programa queda a la espera de que se conecte algún cliente. El servidor es <strong>pasivo</strong>: espera.',
  },
  {
    active: ['c_socket'], wait: ['s_accept'], arrows: [],
    msg: 'El <strong>cliente</strong> crea su socket. Notá que <strong>no hace bind</strong>: no es necesario, porque nadie tiene que buscarlo a él — el SO le asigna un puerto efímero cuando se conecte.',
  },
  {
    active: ['c_connect'], wait: ['c_connect', 's_accept'], arrows: [{ dir: 'c2s', y: 45, label: 'SYN', kind: 'hs' }],
    msg: '<code>connect()</code> lanza la conexión TCP hacia el servidor: arranca el <strong>handshake</strong>. También es <strong>bloqueante</strong>. El cliente es <strong>activo</strong>: él inicia la interacción.',
  },
  {
    active: ['c_connect', 's_accept'],
    arrows: [
      { dir: 's2c', y: 49, label: 'SYN-ACK', kind: 'hs' },
      { dir: 'c2s', y: 53, label: 'ACK', kind: 'hs' },
    ],
    msg: '<strong>Three-way handshake</strong> completo (SYN → SYN-ACK ← ACK →). Recién ahora la conexión está <strong>establecida</strong> y pasa a la cola de <code>accept()</code>.',
  },
  {
    active: ['s_accept'], arrows: [], established: true,
    msg: '<code>accept()</code> <strong>retorna un file descriptor NUEVO</strong>, exclusivo para hablar con este cliente. El socket pasivo original <strong>sigue escuchando</strong> — por eso un servidor concurrente puede atender a varios a la vez (un thread o tarea por cada fd nuevo).',
  },
  {
    active: ['c_write'], arrows: [{ dir: 'c2s', y: 62, label: 'request', kind: 'data' }], established: true,
    msg: 'Con la conexión abierta se usan <code>read()</code> / <code>write()</code> (o <code>send()</code> / <code>recv()</code>, que es lo mismo con una "distinción" de que son para sockets). El cliente envía su pedido.',
  },
  {
    active: ['s_read'], wait: ['c_read'], arrows: [], established: true,
    msg: 'El servidor lee del socket. <code>read()</code> <strong>bloquea</strong> hasta que haya datos disponibles. <em>(En Rust, <code>write</code> se acompaña de <code>flush()</code>: previene que el programa continúe sin haber escrito todos los bytes en la conexión.)</em>',
  },
  {
    active: ['s_write'], wait: ['c_read'], arrows: [{ dir: 's2c', y: 72, label: 'response', kind: 'data' }], established: true,
    msg: 'El servidor procesa y responde por el mismo socket. La comunicación es <strong>bidireccional</strong> (full-duplex): ambos extremos pueden leer y escribir.',
  },
  {
    active: ['c_read'], arrows: [], established: true,
    msg: 'El cliente recibe la respuesta. Con esto se completa el ciclo request/response.',
  },
  {
    active: ['c_close', 's_close'],
    arrows: [
      { dir: 'c2s', y: 86, label: 'close', kind: 'close' },
      { dir: 's2c', y: 90, label: 'ACK + close', kind: 'close' },
      { dir: 'c2s', y: 94, label: 'ACK', kind: 'close' },
    ],
    msg: '<strong>El cierre en TCP es UNILATERAL</strong>: cualquiera de los dos puede iniciarlo, y <strong>cada parte cierra su lado</strong>. Por eso son 4 mensajes: close → ACK ← close ← ACK →. <em>(En Rust la conexión se cierra sola cuando el <code>TcpStream</code> se dropea; <code>shutdown()</code> permite cerrar solo lectura, solo escritura o ambas.)</em>',
  },
];

/**
 * Diagrama de secuencia de sockets TCP: la danza
 * socket/bind/listen/accept vs socket/connect, marcando qué llamadas
 * bloquean y por qué accept() devuelve un fd nuevo.
 */
@Component({
  selector: 'app-sockets-detail',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [StepControls, StepFooter],
  template: `
    <div class="anim">
      <div class="head">
        <div class="titles">
          <div class="title">Sockets TCP: la secuencia cliente-servidor</div>
          <div class="caption">
            Borde punteado = llamada <strong>bloqueante</strong>. <span class="chip act">EJECUTA</span> <span class="chip want">BLOQUEADA ESPERANDO</span> <span class="chip ok">RETORNÓ</span>
          </div>
        </div>
        <div class="controls">
          <app-step-controls [anim]="this" />
        </div>
      </div>

      <div class="canvas">
        <svg viewBox="0 0 160 100">
          <defs>
            <marker id="sarrow" viewBox="0 0 8 8" markerWidth="4" markerHeight="4" refX="7" refY="4" orient="auto">
              <path d="M0,0 L8,4 L0,8 z" fill="#8b97a6" />
            </marker>
            <marker id="sarrow-data" viewBox="0 0 8 8" markerWidth="4" markerHeight="4" refX="7" refY="4" orient="auto">
              <path d="M0,0 L8,4 L0,8 z" fill="#4c8dff" />
            </marker>
          </defs>

          <!-- encabezados -->
          <text x="36" y="3.4" text-anchor="middle" class="colhead">CLIENTE (activo)</text>
          <text x="124" y="3.4" text-anchor="middle" class="colhead">SERVIDOR (pasivo)</text>

          <!-- líneas de vida -->
          <line x1="36" y1="5" x2="36" y2="98" class="life" />
          <line x1="124" y1="5" x2="124" y2="98" class="life" />

          <!-- zona de conexión establecida -->
          @if (established()) {
            <rect x="54" y="55" width="52" height="24" class="estab" />
            <text x="80" y="58.5" text-anchor="middle" class="estab-t">conexión establecida</text>
          }

          <!-- cajas del servidor -->
          @for (b of server; track b.id) {
            <g>
              <rect x="108" [attr.y]="b.y" width="32" height="7" rx="1.2"
                    class="box" [class.on]="isActive(b.id)" [class.past]="isDone(b.id) && !isWaiting(b.id)"
                    [class.blk]="b.blocking" [class.wait]="isWaiting(b.id)" />
              <text x="124" [attr.y]="b.y + 4.6" text-anchor="middle" class="bl"
                    [class.on-t]="isActive(b.id) || isWaiting(b.id)">{{ b.label }}</text>
            </g>
          }

          <!-- cajas del cliente -->
          @for (b of client; track b.id) {
            <g>
              <rect x="20" [attr.y]="b.y" width="32" height="7" rx="1.2"
                    class="box" [class.on]="isActive(b.id)" [class.past]="isDone(b.id) && !isWaiting(b.id)"
                    [class.blk]="b.blocking" [class.wait]="isWaiting(b.id)" />
              <text x="36" [attr.y]="b.y + 4.6" text-anchor="middle" class="bl"
                    [class.on-t]="isActive(b.id) || isWaiting(b.id)">{{ b.label }}</text>
            </g>
          }

          <!-- flechas del paso actual -->
          @for (a of arrows(); track $index) {
            <g>
              <line
                [attr.x1]="a.dir === 'c2s' ? 53 : 107" [attr.y1]="a.y"
                [attr.x2]="a.dir === 'c2s' ? 107 : 53" [attr.y2]="a.y"
                class="msg" [class.hs]="a.kind === 'hs'" [class.data]="a.kind === 'data'"
                [class.close]="a.kind === 'close'" [attr.marker-end]="a.kind === 'data' ? 'url(#sarrow-data)' : 'url(#sarrow)'" />
              <text x="80" [attr.y]="a.y - 1.4" text-anchor="middle" class="msgl">{{ a.label }}</text>
            </g>
          }
        </svg>
      </div>

      <app-step-footer [anim]="this" [total]="steps.length" [msg]="statusMsg()" />
    </div>
  `,
  styles: `
    .caption .chip { margin-left: 4px; vertical-align: 1px; }
    .canvas { background: var(--w-stage); border: 1px solid var(--w-line); border-radius: 10px; padding: 8px; }
    svg { width: 100%; max-width: 680px; height: auto; display: block; margin: 0 auto; }
    @media (max-width: 720px) {
      /* en móvil conserva un ancho legible y se scrollea dentro del canvas */
      .canvas { overflow-x: auto; }
      svg { min-width: 560px; }
    }

    .colhead { font-size: 2.7px; font-weight: 800; fill: #e6edf3; letter-spacing: 0.1px; }
    .life { stroke: var(--st-idle-line); stroke-width: 0.3; stroke-dasharray: 1 1.4; }

    .box { fill: var(--w-card); stroke: var(--st-idle-line); stroke-width: 0.4; transition: fill 0.25s, stroke 0.25s; }
    .box.blk { stroke-dasharray: 1.2 0.8; stroke: var(--st-idle); }
    .box.past { fill: var(--st-ok-bg); stroke: var(--st-ok); }
    .box.on { fill: var(--st-act-bg); stroke: var(--st-act); stroke-width: 0.6; }
    .box.wait { fill: var(--st-wait-bg); stroke: var(--st-wait); stroke-width: 0.6; }
    .bl { fill: #9aa4bf; font-size: 2.9px; font-family: Consolas, monospace; }
    .bl.on-t { fill: #fff; font-weight: 700; }

    .estab { fill: rgba(63, 185, 80, 0.06); stroke: var(--st-ok); stroke-width: 0.3; stroke-dasharray: 1 1; }
    .estab-t { fill: var(--st-ok-fg); font-size: 2.4px; }

    .msg { stroke: var(--st-idle); stroke-width: 0.45; }
    .msg.data { stroke: var(--st-act); }
    .msg.close { stroke-dasharray: 1.2 0.8; }
    .msgl { fill: #c8d0e4; font-size: 2.5px; font-family: Consolas, monospace; }

  `,
})
export class SocketsDetail extends SteppedAnim implements OnDestroy {
  readonly steps = STEPS;
  readonly server = SERVER;
  readonly client = CLIENT;

  protected stepCount(): number {
    return STEPS.length;
  }
  protected override stepTravel(_i: number): number {
    return 600;
  }
  protected override stepDwell(_i: number): number {
    return 3800;
  }

  private cur(): SockStep | null {
    const i = this.index();
    if (i < 0) return null;
    return this.finished() ? STEPS[STEPS.length - 1] : STEPS[i];
  }

  isActive(id: string): boolean {
    return !!this.cur()?.active.includes(id);
  }

  isWaiting(id: string): boolean {
    return !!this.cur()?.wait?.includes(id);
  }

  /** una caja está "hecha" si se activó en algún paso anterior al actual */
  isDone(id: string): boolean {
    const i = this.finished() ? STEPS.length - 1 : this.index();
    if (i < 0) return false;
    for (let k = 0; k < i; k++) {
      if (STEPS[k].active.includes(id) && !STEPS[i].active.includes(id)) return true;
    }
    return false;
  }

  readonly arrows = computed<Arrow[]>(() => this.cur()?.arrows ?? []);
  readonly established = computed(() => !!this.cur()?.established);

  readonly statusMsg = computed(() => {
    if (this.finished()) {
      return '<strong>El resumen:</strong> el servidor es pasivo y hace <code>socket → bind → listen → accept</code>; el cliente es activo y hace <code>socket → connect</code>. Las bloqueantes son <code>accept</code>, <code>connect</code> y <code>read</code>. Y la clave: <code>accept()</code> devuelve un <strong>fd nuevo por cliente</strong>, mientras el socket pasivo sigue escuchando.';
    }
    const i = this.index();
    if (i < 0) {
      return 'Tocá Reproducir. Vamos a seguir la secuencia completa de una conexión TCP, desde que el servidor abre el socket hasta el cierre.';
    }
    return STEPS[i].msg;
  });

  ngOnDestroy(): void {
    this.destroy();
  }
}
