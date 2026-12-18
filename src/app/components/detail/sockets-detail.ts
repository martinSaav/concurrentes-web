import { ChangeDetectionStrategy, Component, OnDestroy, computed } from '@angular/core';
import { SteppedAnim } from './stepped';
import { StepControls } from '../kit/step-controls';
import { StepFooter } from '../kit/step-footer';
import { injectText } from '../../i18n';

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
  },
  {
    active: ['s_bind'], arrows: [],
  },
  {
    active: ['s_listen'], arrows: [],
  },
  {
    active: ['s_accept'], wait: ['s_accept'], arrows: [],
  },
  {
    active: ['c_socket'], wait: ['s_accept'], arrows: [],
  },
  {
    active: ['c_connect'], wait: ['c_connect', 's_accept'], arrows: [{ dir: 'c2s', y: 45, label: 'SYN', kind: 'hs' }],
  },
  {
    active: ['c_connect', 's_accept'],
    arrows: [
      { dir: 's2c', y: 49, label: 'SYN-ACK', kind: 'hs' },
      { dir: 'c2s', y: 53, label: 'ACK', kind: 'hs' },
    ],
  },
  {
    active: ['s_accept'], arrows: [], established: true,
  },
  {
    active: ['c_write'], arrows: [{ dir: 'c2s', y: 62, label: 'request', kind: 'data' }], established: true,
  },
  {
    active: ['s_read'], wait: ['c_read'], arrows: [], established: true,
  },
  {
    active: ['s_write'], wait: ['c_read'], arrows: [{ dir: 's2c', y: 72, label: 'response', kind: 'data' }], established: true,
  },
  {
    active: ['c_read'], arrows: [], established: true,
  },
  {
    active: ['c_close', 's_close'],
    arrows: [
      { dir: 'c2s', y: 85, label: 'close', kind: 'close' },
      { dir: 's2c', y: 89, label: 'ACK', kind: 'close' },
      { dir: 's2c', y: 93, label: 'close', kind: 'close' },
      { dir: 'c2s', y: 97, label: 'ACK', kind: 'close' },
    ],
  },
];

const ES = {
  title: 'Sockets TCP: la secuencia cliente-servidor',
  caption:
    'Borde punteado = llamada <strong>bloqueante</strong>. <span class="chip act">EJECUTA</span> <span class="chip want">BLOQUEADA ESPERANDO</span> <span class="chip ok">RETORNÓ</span>',
  client: 'CLIENTE (activo)',
  server: 'SERVIDOR (pasivo)',
  established: 'conexión establecida',
  intro: 'Tocá Reproducir. Vamos a seguir la secuencia completa de una conexión TCP, desde que el servidor abre el socket hasta el cierre.',
  outro:
    '<strong>El resumen:</strong> el servidor es pasivo y hace <code>socket → bind → listen → accept</code>; el cliente es activo y hace <code>socket → connect</code>. Las bloqueantes son <code>accept</code>, <code>connect</code> y <code>read</code>. Y la clave: <code>accept()</code> devuelve un <strong>fd nuevo por cliente</strong>, mientras el socket pasivo sigue escuchando.',
  steps: [
    'El <strong>servidor</strong> crea el socket: <code>socket(family, type, protocol)</code> <strong>reserva recursos</strong> y retorna el <strong>file descriptor</strong> (o −1 si falla). Todavía no está atado a ninguna dirección.',
    '<code>bind()</code> le asigna una <strong>dirección local</strong>. Es <strong>imprescindible en el servidor</strong>: el cliente tiene que saber a dónde conectarse. <em>(En Rust, <code>TcpListener::bind</code> hace <code>socket</code>, <code>bind</code> y <code>listen</code> en un solo paso.)</em>',
    '<code>listen(fd, backlog)</code> convierte el socket en <strong>PASIVO</strong>: empieza a escuchar solicitudes y las va <strong>encolando</strong>. Cada una queda en distintas etapas del handshake hasta quedar establecida.',
    '<code>accept()</code> extrae de la cola una conexión <strong>ya establecida</strong>. Es una <strong>operación BLOQUEANTE</strong>: si no hay ninguna, el programa queda a la espera de que se conecte algún cliente. El servidor es <strong>pasivo</strong>: espera.',
    'El <strong>cliente</strong> crea su socket. Notá que <strong>no hace bind</strong>: no es necesario, porque nadie tiene que buscarlo a él: el SO le asigna un puerto efímero cuando se conecte.',
    '<code>connect()</code> lanza la conexión TCP hacia el servidor: arranca el <strong>handshake</strong>. También es <strong>bloqueante</strong>. El cliente es <strong>activo</strong>: él inicia la interacción.',
    '<strong>Three-way handshake</strong> completo (SYN → SYN-ACK ← ACK →). Recién ahora la conexión está <strong>establecida</strong> y pasa a la cola de <code>accept()</code>.',
    '<code>accept()</code> <strong>retorna un file descriptor NUEVO</strong>, exclusivo para hablar con este cliente. El socket pasivo original <strong>sigue escuchando</strong>, y por eso un servidor concurrente puede atender a varios a la vez (un thread o tarea por cada fd nuevo).',
    'Con la conexión abierta se usan <code>read()</code> / <code>write()</code> (o <code>send()</code> / <code>recv()</code>, que es lo mismo con una "distinción" de que son para sockets). El cliente envía su pedido.',
    'El servidor lee del socket. <code>read()</code> <strong>bloquea</strong> hasta que haya datos disponibles. <em>(Del lado que escribe, en Rust conviene <code>write_all()</code>: un <code>write()</code> suelto puede escribir solo una parte del buffer. <code>flush()</code> importa si envolvés el stream en un <code>BufWriter</code>; sobre un <code>TcpStream</code> pelado no hace nada.)</em>',
    'El servidor procesa y responde por el mismo socket. La comunicación es <strong>bidireccional</strong> (full-duplex): ambos extremos pueden leer y escribir.',
    'El cliente recibe la respuesta. Con esto se completa el ciclo request/response.',
    '<strong>El cierre en TCP es UNILATERAL</strong>: cualquiera de los dos puede iniciarlo, y <strong>cada parte cierra su lado</strong>. Por eso son 4 mensajes: close → ACK ← close ← ACK → (a veces el ACK y el close del servidor viajan juntos en un mismo segmento, y son 3). <em>(En Rust la conexión se cierra sola cuando el <code>TcpStream</code> se dropea; <code>shutdown()</code> permite cerrar solo lectura, solo escritura o ambas.)</em>',
  ],
};

const EN: typeof ES = {
  title: 'TCP sockets: the client-server sequence',
  caption:
    'Dashed border = <strong>blocking</strong> call. <span class="chip act">RUNNING</span> <span class="chip want">BLOCKED WAITING</span> <span class="chip ok">RETURNED</span>',
  client: 'CLIENT (active)',
  server: 'SERVER (passive)',
  established: 'connection established',
  intro: "Press Play. We'll follow the full sequence of a TCP connection, from the server opening the socket to the close.",
  outro:
    '<strong>The summary:</strong> the server is passive and does <code>socket → bind → listen → accept</code>; the client is active and does <code>socket → connect</code>. The blocking ones are <code>accept</code>, <code>connect</code> and <code>read</code>. And the key: <code>accept()</code> returns a <strong>new fd per client</strong>, while the passive socket keeps listening.',
  steps: [
    "The <strong>server</strong> creates the socket: <code>socket(family, type, protocol)</code> <strong>reserves resources</strong> and returns the <strong>file descriptor</strong> (or −1 if it fails). It isn't bound to any address yet.",
    '<code>bind()</code> assigns it a <strong>local address</strong>. It is <strong>essential on the server</strong>: the client has to know where to connect. <em>(In Rust, <code>TcpListener::bind</code> does <code>socket</code>, <code>bind</code> and <code>listen</code> in a single step.)</em>',
    '<code>listen(fd, backlog)</code> turns the socket <strong>PASSIVE</strong>: it starts listening for requests and <strong>queues</strong> them. Each one goes through the stages of the handshake until it is established.',
    '<code>accept()</code> takes an <strong>already established</strong> connection off the queue. It is a <strong>BLOCKING operation</strong>: if there is none, the program waits for some client to connect. The server is <strong>passive</strong>: it waits.',
    "The <strong>client</strong> creates its socket. Notice it <strong>doesn't bind</strong>: there's no need, because nobody has to look for it: the OS assigns it an ephemeral port when it connects.",
    '<code>connect()</code> starts the TCP connection to the server: the <strong>handshake</strong> begins. It is also <strong>blocking</strong>. The client is <strong>active</strong>: it starts the interaction.',
    '<strong>Three-way handshake</strong> complete (SYN → SYN-ACK ← ACK →). Only now is the connection <strong>established</strong>, and it moves to the <code>accept()</code> queue.',
    '<code>accept()</code> <strong>returns a NEW file descriptor</strong>, just for talking to this client. The original passive socket <strong>keeps listening</strong>, which is why a concurrent server can serve several at once (one thread or task per new fd).',
    'With the connection open you use <code>read()</code> / <code>write()</code> (or <code>send()</code> / <code>recv()</code>, which are the same thing, "distinguished" as being for sockets). The client sends its request.',
    'The server reads from the socket. <code>read()</code> <strong>blocks</strong> until data is available. <em>(On the writing side, Rust code should use <code>write_all()</code>: a bare <code>write()</code> may write only part of the buffer. <code>flush()</code> matters if you wrap the stream in a <code>BufWriter</code>; on a bare <code>TcpStream</code> it does nothing.)</em>',
    'The server processes it and replies over the same socket. Communication is <strong>bidirectional</strong> (full-duplex): both ends can read and write.',
    'The client receives the response. That completes the request/response cycle.',
    '<strong>Closing in TCP is UNILATERAL</strong>: either side can start it, and <strong>each side closes its own end</strong>. That is why there are 4 messages: close → ACK ← close ← ACK → (sometimes the server\'s ACK and close travel together in one segment, making it 3). <em>(In Rust the connection closes by itself when the <code>TcpStream</code> is dropped; <code>shutdown()</code> lets you close only reading, only writing or both.)</em>',
  ],
};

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
          <div class="title">{{ t().title }}</div>
          <div class="caption" [innerHTML]="t().caption"></div>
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
          <text x="36" y="3.4" text-anchor="middle" class="colhead">{{ t().client }}</text>
          <text x="124" y="3.4" text-anchor="middle" class="colhead">{{ t().server }}</text>

          <!-- líneas de vida -->
          <line x1="36" y1="5" x2="36" y2="98" class="life" />
          <line x1="124" y1="5" x2="124" y2="98" class="life" />

          <!-- zona de conexión establecida -->
          @if (established()) {
            <rect x="54" y="55" width="52" height="24" class="estab" />
            <text x="80" y="58.5" text-anchor="middle" class="estab-t">{{ t().established }}</text>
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
  readonly t = injectText(ES, EN);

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
    const t = this.t();
    if (this.finished()) return t.outro;
    const i = this.index();
    return i < 0 ? t.intro : t.steps[i];
  });

  ngOnDestroy(): void {
    this.destroy();
  }
}
