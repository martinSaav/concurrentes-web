import { GEdge, GNode, graph, petri } from './diagrams';

/*
 * Los diagramas de los ejercicios tipo final, en los dos idiomas (ver finales-diagrams.ts).
 * content.ts usa ejerciciosDiagrams('es') y en/ejercicios.ts, ejerciciosDiagrams('en').
 */
export function ejerciciosDiagrams(lang: 'es' | 'en') {
  const t = (es: string, en: string): string => (lang === 'es' ? es : en);

  // grafo de alcance de la impresora y el escáner: el ciclo de P1 a la izquierda, el de P2 a
  // la derecha; marcados en el orden (p1, p2, p3, p4, p5, p6, printer, scanner)
  const reach = (p2Second: string, dead: boolean): { nodes: GNode[]; edges: GEdge[] } => ({
    nodes: [
      { id: 'm0', x: 370, y: 45, label: 'M0', sub: '(1,0,0,1,0,0,1,1)', k: 'act' },
      { id: 'm1', x: 220, y: 145, label: 'M1', sub: '(0,1,0,1,0,0,0,1)' },
      { id: 'm3', x: 90, y: 45, label: 'M3', sub: '(0,0,1,1,0,0,0,0)' },
      { id: 'm2', x: 520, y: 145, label: 'M2', sub: p2Second },
      { id: 'm5', x: 650, y: 45, label: dead ? 'M5' : 'M4', sub: '(1,0,0,0,0,1,0,0)' },
      ...(dead
        ? [{ id: 'm4', x: 370, y: 245, label: t('M4 · muerto', 'M4 · dead'), sub: '(0,1,0,0,1,0,0,0)', k: 'err' as const }]
        : []),
    ],
    edges: [
      { a: 'm0', b: 'm1', label: 't1' },
      { a: 'm1', b: 'm3', label: 't2' },
      { a: 'm3', b: 'm0', label: 't3' },
      { a: 'm0', b: 'm2', label: 't4' },
      { a: 'm2', b: 'm5', label: 't5' },
      { a: 'm5', b: 'm0', label: 't6' },
      ...(dead
        ? [
            { a: 'm1', b: 'm4', label: 't4', k: 'err' as const },
            { a: 'm2', b: 'm4', label: 't1', k: 'err' as const },
          ]
        : []),
    ],
  });
  const conDeadlock = reach('(1,0,0,0,1,0,1,0)', true);
  const arreglado = reach('(1,0,0,0,1,0,0,1)', false);

  return {
    /** la red original: cada proceso pide los recursos en un orden distinto */
    impresoraRed: petri(
      740,
      380,
      [
        { id: 'p1', x: 140, y: 40, tokens: 1, lp: 'r' },
        { id: 'p2', x: 140, y: 160, lp: 'r' },
        { id: 'p3', x: 140, y: 280, lp: 'r' },
        { id: 'scanner', x: 300, y: 190, tokens: 1 },
        { id: 'printer', x: 440, y: 190, tokens: 1 },
        { id: 'p4', x: 600, y: 40, tokens: 1, lp: 'l' },
        { id: 'p5', x: 600, y: 160, lp: 'l' },
        { id: 'p6', x: 600, y: 280, lp: 'l' },
      ],
      [
        { id: 't1', x: 140, y: 100, horiz: true, lp: 'l' },
        { id: 't2', x: 140, y: 220, horiz: true, lp: 'l' },
        { id: 't3', x: 140, y: 340, horiz: true, lp: 'l' },
        { id: 't4', x: 600, y: 100, horiz: true, lp: 'r' },
        { id: 't5', x: 600, y: 220, horiz: true, lp: 'r' },
        { id: 't6', x: 600, y: 340, horiz: true, lp: 'r' },
      ],
      [
        // P1: impresora, después escáner
        { a: 'p1', b: 't1' },
        { a: 'printer', b: 't1' },
        { a: 't1', b: 'p2' },
        { a: 'p2', b: 't2' },
        { a: 'scanner', b: 't2' },
        { a: 't2', b: 'p3' },
        { a: 'p3', b: 't3' },
        { a: 't3', b: 'printer' },
        { a: 't3', b: 'scanner' },
        { a: 't3', b: 'p1', bend: 150 },
        // P2: escáner, después impresora
        { a: 'p4', b: 't4' },
        { a: 'scanner', b: 't4' },
        { a: 't4', b: 'p5' },
        { a: 'p5', b: 't5' },
        { a: 'printer', b: 't5' },
        { a: 't5', b: 'p6' },
        { a: 'p6', b: 't6' },
        { a: 't6', b: 'printer' },
        { a: 't6', b: 'scanner' },
        { a: 't6', b: 'p4', bend: -150 },
      ],
      t(
        'P1 a la izquierda y P2 a la derecha. Los arcos que se cruzan arriba son el problema: P1 pide primero la impresora y P2, el escáner.',
        'P1 on the left and P2 on the right. The arcs that cross at the top are the problem: P1 asks for the printer first and P2 for the scanner.',
      ),
    ),

    impresoraGrafo: graph(
      740,
      290,
      conDeadlock.nodes,
      conDeadlock.edges,
      t(
        'M4 no tiene salida: P1 tiene la impresora y espera el escáner, y P2 tiene el escáner y espera la impresora.',
        'M4 has no way out: P1 holds the printer and waits for the scanner, and P2 holds the scanner and waits for the printer.',
      ),
    ),

    impresoraGrafoArreglado: graph(
      740,
      195,
      arreglado.nodes,
      arreglado.edges,
      t(
        'Con el mismo orden para los dos, todos los marcados tienen salida y todos vuelven a M0.',
        'With the same order for both, every marking has a way out and they all lead back to M0.',
      ),
    ),
  };
}
