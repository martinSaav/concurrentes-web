import type { Topic } from './content';

/*
 * Arma la sección "Finales resueltos" a partir de los finales escritos como datos.
 * Cada ejercicio muestra el enunciado y deja la respuesta plegada (<details>), así se
 * puede intentar antes de mirar. Los temas de cada ejercicio (k) alimentan el cuadro
 * de "qué se repite" y la línea "También en" que linkea a los otros finales.
 */

/** los temas que se toman, para agrupar los ejercicios que se repiten */
export type Theme =
  | 'sc'
  | 'problemas'
  | 'sem'
  | 'fj'
  | 'modelos'
  | 'async'
  | 'actores'
  | 'petri'
  | 'petriModelo'
  | 'redes'
  | 'amb'
  | 'em'
  | 'lider'
  | 'deadlock'
  | 'tx'
  | 'cc'
  | 'diseno';

/** un ejercicio de final */
export interface Ej {
  /** enunciado (HTML) */
  q: string;
  /** respuesta (HTML) */
  a: string;
  /** temas que toma, por clave: para el cuadro de repetidos y los links entre finales */
  k?: Theme[];
}

export interface Final {
  /** título del tema, ej. "Final 1 · 2C 2024" */
  title: string;
  /** rótulo corto para los links entre finales, ej. "F1 2C24" */
  short: string;
  /** aclaración sobre el enunciado (HTML), si hace falta */
  note?: string;
  /** simulador al pie del tema (en los ejercicios resueltos paso a paso) */
  widget?: Topic['widget'];
  ejs: Ej[];
}

export interface FinalesText {
  /** texto del botón que despliega la respuesta */
  answer: string;
  /** antes de los links a otros finales que tomaron lo mismo */
  alsoIn: string;
  /** nombre de cada tema (clave → rótulo) */
  themes: Record<Theme, string>;
  /** encabezados del cuadro de repetidos: tema, veces, dónde */
  cols: [string, string, string];
}

/** subtítulo dentro de una respuesta con varias partes */
export const sub = (t: string): string => `<p class="ej-sub">${t}</p>`;

/** las partes de un enunciado: a), b), c)… */
export const parts = (...xs: string[]): string => `<ul class="ej-parts">${xs.map((x) => `<li>${x}</li>`).join('')}</ul>`;

/** un pedazo de respuesta y los temas del resumen que lo explican */
export interface Part {
  h: string;
  t: string[];
}
export const part = (h: string, ...t: string[]): Part => ({ h, t });

/**
 * Arma respuestas con pedazos del banco (o HTML suelto) y les pone un solo pie con los
 * temas del resumen, sin repetidos. `label` es el texto del pie ("📖 En el resumen:").
 */
export function answerWith(label: string): (...ps: (Part | string)[]) => string {
  return (...ps) => {
    const links: string[] = [];
    let html = '';
    for (const p of ps) {
      if (typeof p === 'string') {
        html += p;
        continue;
      }
      html += p.h;
      for (const l of p.t) if (!links.includes(l)) links.push(l);
    }
    return links.length ? `${html}\n<p class="ej-teo">${label} ${links.join(' · ')}</p>` : html;
  };
}

/** link a un tema del resumen; el click lo resuelve el router (ver SectionPage) */
export function topicLink(slug: string, idx: number, text: string): string {
  return `<a href="/s/${slug}#t${idx}">${text}</a>`;
}

/** posición de cada ejercicio resuelto paso a paso entre los temas de la sección: van en este orden, después de la guía */
export const WORKED = { pasajes: 1, carga: 2 } as const;
/** posición del primer final (después de la guía y de los ejercicios resueltos) */
const FIRST = 1 + Object.keys(WORKED).length;

/**
 * Los temas de la sección: la guía (con el cuadro de repetidos), los ejercicios resueltos
 * paso a paso, un tema por final y,
 * al final, los temas extra. Los extra (preguntas sueltas, situaciones para practicar) se
 * arman igual que un final y linkean a los finales por tema, pero no suman al cuadro.
 */
export function finalesTopics(
  guide: { title: string; before: string; after: string },
  worked: Record<keyof typeof WORKED, Final>,
  finales: Final[],
  extra: Final[],
  tx: FinalesText,
): Topic[] {
  // dónde aparece cada tema: índices de los finales, sin repetir
  const where = new Map<Theme, number[]>();
  const count = new Map<Theme, number>();
  finales.forEach((f, fi) =>
    f.ejs.forEach((ej) =>
      (ej.k ?? []).forEach((k) => {
        const list = where.get(k) ?? [];
        if (!list.includes(fi)) list.push(fi);
        where.set(k, list);
        count.set(k, (count.get(k) ?? 0) + 1);
      }),
    ),
  );

  const link = (fi: number) => topicLink('finales', FIRST + fi, finales[fi].short);

  const rows = [...where.keys()]
    .sort((a, b) => (count.get(b) ?? 0) - (count.get(a) ?? 0) || tx.themes[a].localeCompare(tx.themes[b]))
    .map(
      (k) =>
        `<tr><td>${tx.themes[k]}</td><td>${count.get(k)}</td><td>${(where.get(k) ?? []).map(link).join(' · ')}</td></tr>`,
    )
    .join('\n');

  const guideTopic: Topic = {
    title: guide.title,
    html: `${guide.before}
<div class="tablewrap"><table>
<tr><th>${tx.cols[0]}</th><th>${tx.cols[1]}</th><th>${tx.cols[2]}</th></tr>
${rows}
</table></div>
${guide.after}`,
  };

  /** un tema con sus ejercicios; fi es la posición entre los finales (-1 para los ejercicios resueltos y los extra) */
  const render = (f: Final, fi: number): Topic => {
    const blocks = f.ejs.map((ej, ei) => {
      const others = new Set<number>();
      for (const k of ej.k ?? []) for (const o of where.get(k) ?? []) if (o !== fi) others.add(o);
      const also = others.size
        ? `<p class="ej-also">${tx.alsoIn} ${[...others].sort((a, b) => a - b).map(link).join(' · ')}</p>`
        : '';
      return `<div class="ej">
<div class="ej-q"><span class="ej-n">${ei + 1}</span><div>${ej.q}</div></div>
${also}<details class="ej-a"><summary>${tx.answer}</summary><div class="ej-body">
${ej.a}
</div></details>
</div>`;
    });
    return { title: f.title, html: (f.note ? `<p class="ej-note">${f.note}</p>\n` : '') + blocks.join('\n'), widget: f.widget };
  };

  const solved = (Object.keys(WORKED) as (keyof typeof WORKED)[]).map((k) => render(worked[k], -1));

  return [guideTopic, ...solved, ...finales.map((f, fi) => render(f, fi)), ...extra.map((f) => render(f, -1))];
}
