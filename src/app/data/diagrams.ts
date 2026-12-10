/*
 * Diagramas estáticos para el contenido (los finales resueltos): generan SVG en línea a partir
 * de datos chicos, así el mismo dibujo sirve en castellano y en inglés con otros rótulos.
 *
 *   seq()   diagrama de secuencia: carriles, mensajes, estados y notas al costado
 *   petri() red de Petri: lugares, transiciones, arcos con peso, arcos inhibidores
 *   graph() nodos y aristas: grafos de alcance, grafos de espera, anillos, máquinas de estado,
 *           y diagramas de actores
 *
 * Los colores salen de clases (ver .dg en styles.css): el dibujo sigue el tema del sitio.
 * Las puntas de flecha se dibujan como triángulos y no con <marker>: el mismo diagrama puede
 * aparecer varias veces en una página (una respuesta que se repite en varios finales), y con
 * ids repetidos una figura plegada dentro de un <details> le borraría las puntas a las demás.
 * El texto usa fuente monoespaciada para poder estimar el ancho sin medir.
 */

/** tipo de un elemento, que decide su color: neutro, ok, error, espera, activo, apagado */
export type Kind = 'n' | 'ok' | 'err' | 'warn' | 'act' | 'dim';

const FONT = 12;
const LINE = FONT + 3;
const CH = 7.2; // ancho aproximado de un carácter monoespaciado de 12px
const HEAD = 9; // largo de la punta de flecha

const esc = (s: string): string => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const textW = (s: string): number => Math.max(...s.split('\n').map((l) => l.length)) * CH;
const r1 = (n: number): number => Math.round(n * 10) / 10;
const pt = (x: number, y: number): string => `${r1(x)},${r1(y)}`;

/** texto de una o varias líneas, centrado en (x, y) salvo que se pida otro anclaje */
function text(x: number, y: number, s: string, cls = '', anchor: 'start' | 'middle' | 'end' = 'middle'): string {
  const lines = s.split('\n');
  const y0 = y - ((lines.length - 1) * LINE) / 2;
  const tspans = lines.map((l, i) => `<tspan x="${r1(x)}" y="${r1(y0 + i * LINE)}">${esc(l)}</tspan>`).join('');
  return `<text class="${cls}" text-anchor="${anchor}" dominant-baseline="central">${tspans}</text>`;
}

/** rótulo sobre una línea: un fondo del color del lienzo para que la línea no lo tache */
function chip(x: number, y: number, s: string, k: Kind): string {
  const w = textW(s) + 8;
  const h = s.split('\n').length * LINE + 3;
  return `<rect class="chip" x="${r1(x - w / 2)}" y="${r1(y - h / 2)}" width="${r1(w)}" height="${r1(h)}" rx="3"/>${text(x, y, s, `lbl k-${k}`)}`;
}

/** punta de flecha con la punta en (x, y), apuntando en la dirección (ux, uy) (unitaria) */
function head(x: number, y: number, ux: number, uy: number, k: Kind): string {
  const bx = x - ux * HEAD;
  const by = y - uy * HEAD;
  const nx = -uy * 4.2;
  const ny = ux * 4.2;
  return `<path class="ah k-${k}" d="M${pt(x, y)} L${pt(bx + nx, by + ny)} L${pt(bx - nx, by - ny)} z"/>`;
}

/** la figura completa: escala con el ancho disponible, con un mínimo para que el texto se lea */
function figure(w: number, h: number, body: string, caption?: string, label?: string): string {
  const aria = esc((label ?? caption ?? '').replace(/<[^>]+>/g, ''));
  const cap = caption ? `<figcaption>${caption}</figcaption>` : '';
  return `<figure class="dg"><div class="dg-scroll"><svg viewBox="0 0 ${r1(w)} ${r1(h)}" style="min-width:${Math.round(w * 0.75)}px;max-width:${Math.round(w * 1.15)}px" role="img" aria-label="${aria}">${body}</svg></div>${cap}</figure>`;
}

/* ------------------------------------------------------------------ */
/* diagrama de secuencia                                                */
/* ------------------------------------------------------------------ */

export interface SeqRow {
  /** mensaje de un carril a otro (índices de `lanes`) */
  m?: [number, number];
  /** estado o acción en un carril (un recuadro sobre su línea de vida) */
  s?: number;
  label: string;
  /** comentario a la derecha, a la altura de la fila */
  note?: string;
  k?: Kind;
}

export interface SeqOpts {
  caption?: string;
  /** ancho mínimo de cada carril */
  colW?: number;
}

export function seq(lanes: string[], rows: SeqRow[], opts: SeqOpts = {}): string {
  const PAD = 10;
  const ROW = 30;
  const TOP = 52;
  // cada carril tiene que alojar su título y los rótulos de los mensajes que lo cruzan
  let colW = Math.max(opts.colW ?? 0, ...lanes.map((l) => textW(l) + 26), 96);
  for (const r of rows) {
    if (r.m) colW = Math.max(colW, (textW(r.label) + 34) / Math.max(1, Math.abs(r.m[1] - r.m[0])));
    if (r.s !== undefined) colW = Math.max(colW, textW(r.label) + 26);
  }
  colW = Math.ceil(colW);
  const lanesW = lanes.length * colW;
  const noteW = Math.max(0, ...rows.map((r) => (r.note ? textW(r.note) + 14 : 0)));
  const w = PAD * 2 + lanesW + noteW;
  const h = TOP + rows.length * ROW + 6;
  const lx = (i: number) => PAD + colW / 2 + i * colW;

  let body = '';
  lanes.forEach((l, i) => {
    const bw = textW(l) + 18;
    body += `<line class="life" x1="${r1(lx(i))}" y1="38" x2="${r1(lx(i))}" y2="${h - 4}"/>`;
    body += `<rect class="lane" x="${r1(lx(i) - bw / 2)}" y="8" width="${r1(bw)}" height="28" rx="6"/>`;
    body += text(lx(i), 22, l, 'lane-t');
  });
  rows.forEach((r, i) => {
    const y = TOP + i * ROW + ROW / 2;
    const k = r.k ?? 'n';
    if (r.m) {
      const [a, b] = r.m;
      const dir = Math.sign(b - a);
      const x1 = lx(a) + dir * 3;
      const x2 = lx(b) - dir * 3;
      const ly = y + 6;
      body += `<line class="msg k-${k}" x1="${r1(x1)}" y1="${r1(ly)}" x2="${r1(x2 - dir * (HEAD - 1))}" y2="${r1(ly)}"/>`;
      body += head(x2, ly, dir, 0, k);
      body += text((lx(a) + lx(b)) / 2, y - 5, r.label, `lbl k-${k}`);
    } else if (r.s !== undefined) {
      const bw = textW(r.label) + 14;
      body += `<rect class="state k-${k}" x="${r1(lx(r.s) - bw / 2)}" y="${r1(y - 9)}" width="${r1(bw)}" height="21" rx="4"/>`;
      body += text(lx(r.s), y + 1.5, r.label, `lbl k-${k}`);
    }
    if (r.note) body += text(PAD + lanesW + 8, y + 1, r.note, 'note', 'start');
  });
  return figure(w, h, body, opts.caption, lanes.join(', '));
}

/* ------------------------------------------------------------------ */
/* geometría compartida por petri() y graph()                          */
/* ------------------------------------------------------------------ */

interface Shape {
  x: number;
  y: number;
  /** radio (círculo) o medio ancho y medio alto (rectángulo) */
  r?: number;
  hw?: number;
  hh?: number;
}

/** punto del borde de la forma en la dirección (dx, dy) desde su centro, más `gap` */
function edgePoint(s: Shape, dx: number, dy: number, gap = 0): [number, number] {
  const len = Math.hypot(dx, dy) || 1;
  const ux = dx / len;
  const uy = dy / len;
  let t: number;
  if (s.r !== undefined) t = s.r;
  else {
    const tx = Math.abs(ux) > 1e-6 ? (s.hw ?? 0) / Math.abs(ux) : Infinity;
    const ty = Math.abs(uy) > 1e-6 ? (s.hh ?? 0) / Math.abs(uy) : Infinity;
    t = Math.min(tx, ty);
  }
  return [s.x + ux * (t + gap), s.y + uy * (t + gap)];
}

type End = 'arrow' | 'inhib' | 'none';

/**
 * Arco de `a` a `b`, recto o curvo (bend > 0 lo curva hacia la izquierda de la dirección de
 * avance, en coordenadas de pantalla). Devuelve el trazo, las puntas y el punto medio.
 */
function arc(a: Shape, b: Shape, bend: number, cls: string, k: Kind, end: End, start: End = 'none') {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const len = Math.hypot(dx, dy) || 1;
  const cx = (a.x + b.x) / 2 + (dy / len) * bend;
  const cy = (a.y + b.y) / 2 + (-dx / len) * bend;
  const [x1, y1] = edgePoint(a, cx - a.x, cy - a.y, 1.5);
  const [x2, y2] = edgePoint(b, cx - b.x, cy - b.y, 1.5);
  // dirección en cada extremo: la tangente de la curva
  const tx = bend ? x2 - cx : x2 - x1;
  const ty = bend ? y2 - cy : y2 - y1;
  const tl = Math.hypot(tx, ty) || 1;
  const [ux, uy] = [tx / tl, ty / tl];
  const sx = bend ? x1 - cx : x1 - x2;
  const sy = bend ? y1 - cy : y1 - y2;
  const sl = Math.hypot(sx, sy) || 1;
  const [vx, vy] = [sx / sl, sy / sl];
  // el trazo termina antes de la punta, para que no asome por delante
  const cut = (e: End) => (e === 'arrow' ? HEAD - 1 : e === 'inhib' ? 9 : 0);
  const ex = x2 - ux * cut(end);
  const ey = y2 - uy * cut(end);
  const bx = x1 - vx * cut(start);
  const by = y1 - vy * cut(start);
  const d = bend ? `M${pt(bx, by)} Q${pt(cx, cy)} ${pt(ex, ey)}` : `M${pt(bx, by)} L${pt(ex, ey)}`;
  let svg = `<path class="${cls}" d="${d}"/>`;
  const tip = (e: End, x: number, y: number, u: number, v: number) =>
    e === 'arrow'
      ? head(x, y, u, v, k)
      : e === 'inhib'
        ? `<circle class="inh" cx="${r1(x - u * 4.5)}" cy="${r1(y - v * 4.5)}" r="4.5"/>`
        : '';
  svg += tip(end, x2, y2, ux, uy) + tip(start, x1, y1, vx, vy);
  const mx = bend ? 0.25 * x1 + 0.5 * cx + 0.25 * x2 : (x1 + x2) / 2;
  const my = bend ? 0.25 * y1 + 0.5 * cy + 0.25 * y2 : (y1 + y2) / 2;
  return { svg, mx, my };
}

/** dónde va el rótulo de un nodo: abajo, arriba, izquierda, derecha, o un desplazamiento */
export type LabelPos = 'b' | 't' | 'l' | 'r' | [number, number];

function labelAt(s: Shape, pos: LabelPos, label: string, cls: string): string {
  if (Array.isArray(pos)) return text(s.x + pos[0], s.y + pos[1], label, cls);
  const hw = s.r ?? s.hw ?? 0;
  const hh = s.r ?? s.hh ?? 0;
  const half = (label.split('\n').length * LINE) / 2;
  switch (pos) {
    case 't':
      return text(s.x, s.y - hh - 4 - half, label, cls);
    case 'l':
      return text(s.x - hw - 6, s.y, label, cls, 'end');
    case 'r':
      return text(s.x + hw + 6, s.y, label, cls, 'start');
    default:
      return text(s.x, s.y + hh + 4 + half, label, cls);
  }
}

/* ------------------------------------------------------------------ */
/* red de Petri                                                         */
/* ------------------------------------------------------------------ */

export interface PPlace {
  id: string;
  x: number;
  y: number;
  /** tokens: hasta 5 se dibujan como puntos; más, o un texto como "N", se escriben */
  tokens?: number | string;
  label?: string;
  lp?: LabelPos;
}

export interface PTrans {
  id: string;
  x: number;
  y: number;
  label?: string;
  lp?: LabelPos;
  /** barra horizontal (para flujos verticales) */
  horiz?: boolean;
}

export interface PArc {
  a: string;
  b: string;
  /** peso, si es mayor que 1 */
  w?: number;
  bend?: number;
  /** arco inhibidor (de un lugar a una transición) */
  inhib?: boolean;
  /** punta en los dos extremos: el lugar se toma y se devuelve en el mismo disparo */
  both?: boolean;
  /** desplazamiento del rótulo del peso */
  wo?: [number, number];
}

export function petri(w: number, h: number, places: PPlace[], trans: PTrans[], arcs: PArc[], caption?: string): string {
  const R = 16;
  const shapes = new Map<string, Shape>();
  for (const p of places) shapes.set(p.id, { x: p.x, y: p.y, r: R });
  for (const t of trans) shapes.set(t.id, { x: t.x, y: t.y, hw: t.horiz ? 17 : 5, hh: t.horiz ? 5 : 17 });

  let body = '';
  let chips = '';
  for (const a of arcs) {
    const sa = shapes.get(a.a);
    const sb = shapes.get(a.b);
    if (!sa || !sb) throw new Error(`petri: arco ${a.a} -> ${a.b} con un extremo que no existe`);
    const p = arc(sa, sb, a.bend ?? 0, `arc${a.inhib ? ' inhib' : ''}`, 'n', a.inhib ? 'inhib' : 'arrow', a.both ? 'arrow' : 'none');
    body += p.svg;
    if (a.w && a.w > 1) {
      const [ox, oy] = a.wo ?? [0, 0];
      chips += chip(p.mx + ox, p.my + oy, String(a.w), 'n');
    }
  }
  body += chips;
  for (const p of places) {
    body += `<circle class="place" cx="${p.x}" cy="${p.y}" r="${R}"/>`;
    body += tokens(p.x, p.y, p.tokens);
    body += labelAt({ x: p.x, y: p.y, r: R }, p.lp ?? 'b', p.label ?? p.id, 'nm');
  }
  for (const t of trans) {
    const s = shapes.get(t.id)!;
    body += `<rect class="trans" x="${s.x - s.hw!}" y="${s.y - s.hh!}" width="${s.hw! * 2}" height="${s.hh! * 2}" rx="1.5"/>`;
    body += labelAt(s, t.lp ?? 't', t.label ?? t.id, 'nm');
  }
  return figure(w, h, body, caption);
}

function tokens(x: number, y: number, n: number | string | undefined): string {
  if (n === undefined || n === 0) return '';
  if (typeof n === 'string' || n > 5) return text(x, y + 0.5, String(n), 'tok-n');
  const at: Record<number, [number, number][]> = {
    1: [[0, 0]],
    2: [
      [-5, 0],
      [5, 0],
    ],
    3: [
      [-5, 4],
      [5, 4],
      [0, -5],
    ],
    4: [
      [-5, -5],
      [5, -5],
      [-5, 5],
      [5, 5],
    ],
    5: [
      [-6, -6],
      [6, -6],
      [0, 0],
      [-6, 6],
      [6, 6],
    ],
  };
  return at[n].map(([dx, dy]) => `<circle class="tok" cx="${x + dx}" cy="${y + dy}" r="3.4"/>`).join('');
}

/* ------------------------------------------------------------------ */
/* grafo genérico                                                       */
/* ------------------------------------------------------------------ */

export interface GNode {
  id: string;
  x: number;
  y: number;
  label: string;
  /** segunda línea, más chica */
  sub?: string;
  k?: Kind;
  /** ancho fijo (si no, sale del texto) */
  w?: number;
}

export interface GEdge {
  a: string;
  b: string;
  label?: string;
  bend?: number;
  k?: Kind;
  dash?: boolean;
  /** desplazamiento del rótulo */
  lo?: [number, number];
}

/** un recuadro punteado con título que agrupa nodos; las aristas pueden llegar a él por su id */
export interface GGroup {
  id: string;
  /** centro y tamaño */
  x: number;
  y: number;
  w: number;
  h: number;
  label: string;
}

export function graph(
  w: number,
  h: number,
  nodes: GNode[],
  edges: GEdge[],
  caption?: string,
  groups: GGroup[] = [],
): string {
  const shapes = new Map<string, Shape>();
  for (const g of groups) shapes.set(g.id, { x: g.x, y: g.y, hw: g.w / 2, hh: g.h / 2 });
  for (const n of nodes) {
    const bw = n.w ?? Math.max(textW(n.label), n.sub ? textW(n.sub) * 0.92 : 0) + 18;
    shapes.set(n.id, { x: n.x, y: n.y, hw: bw / 2, hh: n.sub ? 20 : 13 });
  }
  let body = '';
  for (const g of groups) {
    body += `<rect class="grp" x="${r1(g.x - g.w / 2)}" y="${r1(g.y - g.h / 2)}" width="${g.w}" height="${g.h}" rx="8"/>`;
    body += text(g.x - g.w / 2 + 9, g.y - g.h / 2 + 12, g.label, 'gtl', 'start');
  }
  let chips = '';
  for (const e of edges) {
    const k = e.k ?? 'n';
    const sa = shapes.get(e.a);
    const sb = shapes.get(e.b);
    if (!sa || !sb) throw new Error(`graph: arista ${e.a} -> ${e.b} con un extremo que no existe`);
    const p = arc(sa, sb, e.bend ?? 0, `edge k-${k}${e.dash ? ' dash' : ''}`, k, 'arrow');
    body += p.svg;
    if (e.label) {
      const [ox, oy] = e.lo ?? [0, 0];
      chips += chip(p.mx + ox, p.my + oy, e.label, k);
    }
  }
  body += chips;
  for (const n of nodes) {
    const s = shapes.get(n.id)!;
    const k = n.k ?? 'n';
    body += `<rect class="node k-${k}" x="${r1(s.x - s.hw!)}" y="${r1(s.y - s.hh!)}" width="${r1(s.hw! * 2)}" height="${r1(s.hh! * 2)}" rx="6"/>`;
    if (n.sub) {
      body += text(n.x, n.y - 7, n.label, `nl k-${k}`);
      body += text(n.x, n.y + 8, n.sub, 'ns');
    } else body += text(n.x, n.y, n.label, `nl k-${k}`);
  }
  return figure(w, h, body, caption);
}
