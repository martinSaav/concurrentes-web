import { graph, petri, seq } from './diagrams';

/*
 * Los diagramas de los finales resueltos. La geometría es una sola y cambian los rótulos:
 * finales.ts usa finalesDiagrams('es') y en/finales.ts, finalesDiagrams('en'). Los nombres
 * de lugares, mensajes y estados son los mismos que usa el texto de cada respuesta.
 */
export function finalesDiagrams(lang: 'es' | 'en') {
  const t = (es: string, en: string): string => (lang === 'es' ? es : en);
  const CS = t('SC', 'CS');

  return {
    /* ---------------- Redes de Petri ---------------- */

    /** grafo de alcance del mutex entre A y B */
    grafoMutex: graph(
      640,
      150,
      [
        { id: 'm1', x: 100, y: 75, label: 'M1 (0,1,0,1,0)', sub: t('A en la SC', 'A in the CS'), k: 'act' },
        { id: 'm0', x: 320, y: 75, label: 'M0 (1,1,1,0,0)', sub: t('marcado inicial', 'initial marking') },
        { id: 'm2', x: 540, y: 75, label: 'M2 (1,0,0,0,1)', sub: t('B en la SC', 'B in the CS'), k: 'act' },
      ],
      [
        { a: 'm0', b: 'm1', label: 'T0', bend: 32 },
        { a: 'm1', b: 'm0', label: 'T2', bend: 32 },
        { a: 'm0', b: 'm2', label: 'T1', bend: 32 },
        { a: 'm2', b: 'm0', label: 'T3', bend: 32 },
      ],
      t(
        'Tres marcados, ninguno con P3 y P4 a la vez (exclusión mutua) y ninguno sin salida (sin deadlock).',
        'Three markings, none with P3 and P4 at once (mutual exclusion) and none without a way out (no deadlock).',
      ),
    ),

    /** productor-consumidor con buffer de N lugares */
    prodCons: petri(
      720,
      340,
      [
        { id: 'p1', x: 70, y: 70, tokens: 1, label: t('p1 · listo', 'p1 · ready') },
        { id: 'p2', x: 310, y: 70, label: t('p2 · con ítem', 'p2 · has item') },
        { id: 'p5', x: 365, y: 165, label: t('p5 · ítems', 'p5 · items'), lp: 'l' },
        { id: 'p6', x: 455, y: 165, tokens: 'N', label: t('p6 · libres', 'p6 · free'), lp: 'r' },
        { id: 'p3', x: 310, y: 260, tokens: 1, label: t('p3 · listo', 'p3 · ready'), lp: 't' },
        { id: 'p4', x: 530, y: 260, label: t('p4 · con ítem', 'p4 · has item'), lp: 't' },
      ],
      [
        { id: 't1', x: 190, y: 70, label: t('t1 · producir', 't1 · produce'), lp: 'b' },
        { id: 't2', x: 410, y: 70, label: t('t2 · depositar', 't2 · deposit'), lp: 'r' },
        { id: 't3', x: 410, y: 260, label: t('t3 · retirar', 't3 · take'), lp: 'b' },
        { id: 't4', x: 650, y: 260, label: t('t4 · consumir', 't4 · consume'), lp: 't' },
      ],
      [
        { a: 'p1', b: 't1' },
        { a: 't1', b: 'p2' },
        { a: 'p2', b: 't2' },
        { a: 't2', b: 'p1', bend: -90 },
        { a: 'p6', b: 't2' },
        { a: 't2', b: 'p5' },
        { a: 'p5', b: 't3' },
        { a: 't3', b: 'p6' },
        { a: 'p3', b: 't3' },
        { a: 't3', b: 'p4' },
        { a: 'p4', b: 't4' },
        { a: 't4', b: 'p3', bend: 120 },
      ],
      t(
        'Arriba el productor, abajo el consumidor y en el medio el buffer: t2 necesita un lugar libre (p6) y t3 un ítem (p5).',
        'The producer on top, the consumer below and the buffer in the middle: t2 needs a free slot (p6) and t3 an item (p5).',
      ),
    ),

    /** cliente-servidor: dos ciclos unidos por los canales p4 y p5 */
    cliSrv: petri(
      700,
      335,
      [
        { id: 'p1', x: 190, y: 45, tokens: 1, label: t('p1 · listo', 'p1 · ready'), lp: 'r' },
        { id: 'p2', x: 190, y: 175, label: t('p2 · esperando', 'p2 · waiting'), lp: 'r' },
        { id: 'p3', x: 190, y: 305, label: t('p3 · con respuesta', 'p3 · has reply'), lp: 'r' },
        { id: 'p4', x: 360, y: 110, label: t('p4 · pedido', 'p4 · request'), lp: 't' },
        { id: 'p5', x: 360, y: 240, label: t('p5 · respuesta', 'p5 · reply'), lp: 'b' },
        { id: 'p6', x: 530, y: 45, tokens: 1, label: t('p6 · libre', 'p6 · idle'), lp: 'l' },
        { id: 'p7', x: 530, y: 175, label: t('p7 · procesando', 'p7 · working'), lp: 'l' },
        { id: 'p8', x: 530, y: 305, label: t('p8 · respondió', 'p8 · replied'), lp: 'l' },
      ],
      [
        { id: 't2', x: 190, y: 110, horiz: true, label: t('t2 · pedir', 't2 · request'), lp: [56, -15] },
        { id: 't3', x: 190, y: 240, horiz: true, label: t('t3 · recibir', 't3 · receive'), lp: [56, 15] },
        { id: 't1', x: 110, y: 175, label: t('t1 · usar', 't1 · use'), lp: 'l' },
        { id: 't4', x: 530, y: 110, horiz: true, label: t('t4 · atender', 't4 · serve'), lp: [-58, -15] },
        { id: 't5', x: 530, y: 240, horiz: true, label: t('t5 · responder', 't5 · reply'), lp: [-62, 15] },
        { id: 't6', x: 610, y: 175, label: t('t6 · libre', 't6 · idle'), lp: 'r' },
      ],
      [
        { a: 'p1', b: 't2' },
        { a: 't2', b: 'p2' },
        { a: 't2', b: 'p4' },
        { a: 'p2', b: 't3' },
        { a: 'p5', b: 't3' },
        { a: 't3', b: 'p3' },
        { a: 'p3', b: 't1' },
        { a: 't1', b: 'p1' },
        { a: 'p6', b: 't4' },
        { a: 'p4', b: 't4' },
        { a: 't4', b: 'p7' },
        { a: 'p7', b: 't5' },
        { a: 't5', b: 'p8' },
        { a: 't5', b: 'p5' },
        { a: 'p8', b: 't6' },
        { a: 't6', b: 'p6' },
      ],
      t(
        'A la izquierda el cliente, a la derecha el servidor; p4 y p5 son los canales de ida y de vuelta.',
        'The client on the left, the server on the right; p4 and p5 are the outbound and return channels.',
      ),
    ),

    /** grafo de alcance de la red cliente-servidor: 9 marcados */
    cliSrvGrafo: graph(
      700,
      360,
      [
        { id: 'm0', x: 75, y: 180, label: 'M0', sub: '{p1,p6}', k: 'act' },
        { id: 'm1', x: 200, y: 50, label: 'M1', sub: '{p2,p4,p6}' },
        { id: 'm2', x: 500, y: 50, label: 'M2', sub: '{p2,p7}' },
        { id: 'm3', x: 625, y: 180, label: 'M3', sub: '{p2,p5,p8}' },
        { id: 'm5', x: 500, y: 310, label: 'M5', sub: '{p2,p5,p6}' },
        { id: 'm7', x: 200, y: 310, label: 'M7', sub: '{p3,p6}' },
        { id: 'm4', x: 450, y: 180, label: 'M4', sub: '{p3,p8}' },
        { id: 'm6', x: 270, y: 180, label: 'M6', sub: '{p1,p8}' },
        { id: 'm8', x: 330, y: 95, label: 'M8', sub: '{p2,p4,p8}' },
      ],
      [
        { a: 'm0', b: 'm1', label: 't2' },
        { a: 'm1', b: 'm2', label: 't4' },
        { a: 'm2', b: 'm3', label: 't5' },
        { a: 'm3', b: 'm5', label: 't6' },
        { a: 'm5', b: 'm7', label: 't3' },
        { a: 'm7', b: 'm0', label: 't1' },
        { a: 'm3', b: 'm4', label: 't3' },
        { a: 'm4', b: 'm7', label: 't6' },
        { a: 'm4', b: 'm6', label: 't1' },
        { a: 'm6', b: 'm0', label: 't6' },
        { a: 'm6', b: 'm8', label: 't2' },
        { a: 'm8', b: 'm1', label: 't6' },
      ],
      t(
        'Cada marcado tiene al menos un disparo posible y desde todos se vuelve a M0: viva, segura y reversible.',
        'Every marking has at least one possible firing and M0 can be reached from all of them: live, safe and reversible.',
      ),
    ),

    /** estación de bicis: arcos de peso 3 y arco inhibidor */
    bicis: petri(
      520,
      220,
      [
        { id: 'disp', x: 110, y: 110, tokens: 5, label: t('disp', 'avail'), lp: 'l' },
        { id: 'libres', x: 410, y: 110, label: t('libres', 'free'), lp: 'r' },
      ],
      [
        { id: 'retirar', x: 260, y: 45, label: t('retirar', 'take'), lp: 't' },
        { id: 'reponer', x: 260, y: 175, label: t('reponer (camión)', 'restock (truck)'), lp: 'b' },
      ],
      [
        { a: 'disp', b: 'retirar' },
        { a: 'retirar', b: 'libres' },
        { a: 'libres', b: 'reponer', w: 3 },
        { a: 'reponer', b: 'disp', w: 3, bend: -6, wo: [6, -10] },
        { a: 'disp', b: 'reponer', inhib: true, bend: -46 },
      ],
      t(
        'La punta redonda es el arco inhibidor: reponer solo se habilita con disp = 0. Los arcos de peso 3 mueven tres bicis en un solo disparo.',
        'The round tip is the inhibitor arc: restock is only enabled when avail = 0. The weight-3 arcs move three bikes in a single firing.',
      ),
    ),

    /** grafo de alcance de la estación de bicis */
    bicisGrafo: graph(
      700,
      135,
      [
        { id: 'a', x: 50, y: 45, label: '(5,0)', k: 'act' },
        { id: 'b', x: 170, y: 45, label: '(4,1)' },
        { id: 'c', x: 290, y: 45, label: '(3,2)' },
        { id: 'd', x: 410, y: 45, label: '(2,3)' },
        { id: 'e', x: 530, y: 45, label: '(1,4)' },
        { id: 'f', x: 650, y: 45, label: '(0,5)' },
      ],
      [
        { a: 'a', b: 'b', label: t('retirar', 'take'), lo: [0, -14] },
        { a: 'b', b: 'c', label: t('retirar', 'take'), lo: [0, -14] },
        { a: 'c', b: 'd', label: t('retirar', 'take'), lo: [0, -14] },
        { a: 'd', b: 'e', label: t('retirar', 'take'), lo: [0, -14] },
        { a: 'e', b: 'f', label: t('retirar', 'take'), lo: [0, -14] },
        { a: 'f', b: 'c', label: t('reponer', 'restock'), bend: 62, k: 'act' },
      ],
      t(
        'Marcados (disp, libres). En (0,5), con disp = 0, retirar no está habilitada y reponer sí.',
        'Markings (avail, free). At (0,5), with avail = 0, take is disabled and restock is enabled.',
      ),
    ),

    /** estación de carga: cupo de cargas y mantenimiento */
    carga: petri(
      520,
      380,
      [
        { id: 'esp', x: 250, y: 45, tokens: 3, label: t('esp', 'wait'), lp: 't' },
        { id: 'lib', x: 250, y: 130, tokens: 2, label: t('lib', 'free'), lp: 'b' },
        { id: 'carg', x: 250, y: 230, label: t('carg', 'chg'), lp: [34, 14] },
        { id: 'cupo', x: 90, y: 290, tokens: 4, label: t('cupo', 'quota'), lp: 'l' },
        { id: 'fin', x: 410, y: 290, label: t('fin', 'done'), lp: 'r' },
      ],
      [
        { id: 't1', x: 120, y: 150, label: t('t1 · iniciar', 't1 · start'), lp: 'l' },
        { id: 't2', x: 380, y: 150, label: t('t2 · finalizar', 't2 · finish'), lp: 'r' },
        { id: 't3', x: 250, y: 330, horiz: true, label: t('t3 · mantenimiento', 't3 · maintenance'), lp: 'b' },
      ],
      [
        { a: 'esp', b: 't1' },
        { a: 'lib', b: 't1' },
        { a: 'cupo', b: 't1' },
        { a: 't1', b: 'carg' },
        { a: 'carg', b: 't2' },
        { a: 't2', b: 'esp' },
        { a: 't2', b: 'lib' },
        { a: 't2', b: 'fin' },
        { a: 'fin', b: 't3', w: 4 },
        { a: 't3', b: 'cupo', w: 4 },
        { a: 'carg', b: 't3', inhib: true },
      ],
      t(
        't3 necesita las 4 cargas terminadas (peso 4) y nadie cargando (inhibidor desde carg), y devuelve el cupo.',
        't3 needs the 4 finished charges (weight 4) and nobody charging (inhibitor from chg), and gives the quota back.',
      ),
    ),

    /** drones: dos tipos de misión, la pista y los cargadores */
    drones: petri(
      760,
      480,
      [
        { id: 'vueloM', x: 380, y: 45, label: t('vueloM', 'flightM'), lp: 't' },
        { id: 'drones', x: 380, y: 125, tokens: 3, label: 'drones', lp: [0, 27] },
        { id: 'vueloR', x: 380, y: 215, label: t('vueloR', 'flightR'), lp: 'b' },
        { id: 'pista', x: 380, y: 315, tokens: 1, label: t('pista', 'runway'), lp: 'b' },
        { id: 'cargadas', x: 55, y: 325, tokens: 3, label: t('cargadas', 'charged'), lp: 'b' },
        { id: 'descargadas', x: 705, y: 325, label: t('descargadas', 'flat'), lp: 'b' },
        { id: 'recarga', x: 380, y: 405, label: t('recarga', 'charging'), lp: 't' },
        { id: 'cargadores', x: 380, y: 455, tokens: 2, label: t('cargadores', 'chargers'), lp: 'r' },
      ],
      [
        { id: 'despegaM', x: 110, y: 215, label: t('despegaM', 'takeoffM'), lp: 'l' },
        { id: 'despegaR', x: 245, y: 215, label: t('despegaR', 'takeoffR'), lp: 'l' },
        { id: 'aterrizaR', x: 515, y: 215, label: t('aterrizaR', 'landR'), lp: 'r' },
        { id: 'aterrizaM', x: 650, y: 215, label: t('aterrizaM', 'landM'), lp: 'r' },
        { id: 'finRecarga', x: 200, y: 405, label: t('finRecarga', 'endCharge'), lp: 't' },
        { id: 'iniRecarga', x: 560, y: 405, label: t('iniRecarga', 'startCharge'), lp: 't' },
      ],
      [
        // misiones de reconocimiento (al medio) y de mapeo (por arriba)
        { a: 'despegaR', b: 'vueloR' },
        { a: 'vueloR', b: 'aterrizaR' },
        { a: 'despegaM', b: 'vueloM' },
        { a: 'vueloM', b: 'aterrizaM' },
        // drones: los toma el despegue y los devuelve el aterrizaje
        { a: 'drones', b: 'despegaR' },
        { a: 'drones', b: 'despegaM', w: 2, wo: [-70, 20] },
        { a: 'aterrizaR', b: 'drones' },
        { a: 'aterrizaM', b: 'drones', w: 2, wo: [70, 20] },
        // pista: se toma y se devuelve en el mismo disparo
        { a: 'pista', b: 'despegaR', both: true },
        { a: 'pista', b: 'despegaM', both: true },
        { a: 'pista', b: 'aterrizaR', both: true },
        { a: 'pista', b: 'aterrizaM', both: true },
        // baterías
        { a: 'cargadas', b: 'despegaM', w: 2 },
        { a: 'cargadas', b: 'despegaR' },
        { a: 'aterrizaR', b: 'descargadas' },
        { a: 'aterrizaM', b: 'descargadas', w: 2 },
        { a: 'descargadas', b: 'iniRecarga' },
        { a: 'iniRecarga', b: 'recarga' },
        { a: 'recarga', b: 'finRecarga' },
        { a: 'finRecarga', b: 'cargadas' },
        { a: 'cargadores', b: 'iniRecarga' },
        { a: 'finRecarga', b: 'cargadores' },
      ],
      t(
        'Los arcos con dos puntas toman la pista y la devuelven en el mismo disparo; los de peso 2 son los del mapeo, que usa dos drones y dos baterías.',
        'The double-headed arcs take the runway and return it in the same firing; the weight-2 arcs belong to mapping, which uses two drones and two batteries.',
      ),
    ),

    /* ---------------- Exclusión mutua distribuida ---------------- */

    emCentral: seq(
      ['P1', t('Coordinador', 'Coordinator'), 'P2'],
      [
        { m: [0, 1], label: 'REQUEST' },
        { m: [1, 0], label: 'OK', k: 'ok' },
        { s: 0, label: CS, k: 'act', note: t('P1 entra', 'P1 enters') },
        { m: [2, 1], label: 'REQUEST' },
        { s: 1, label: t('cola: P2', 'queue: P2'), k: 'warn', note: t('encola a P2 y no le responde', 'queues P2 and does not reply') },
        { m: [0, 1], label: 'RELEASE' },
        { m: [1, 2], label: 'OK', k: 'ok', note: t('el primero de la cola', 'head of the queue') },
        { s: 2, label: CS, k: 'act', note: t('P2 entra', 'P2 enters') },
      ],
    ),

    emRicart: seq(
      ['A (ts 10)', 'B', 'C (ts 15)'],
      [
        { m: [0, 1], label: 'REQ(10,A)' },
        { m: [0, 2], label: 'REQ(10,A)', note: t('C pidió con 15 > 10: le da OK', 'C asked with 15 > 10: says OK') },
        { m: [2, 0], label: 'REQ(15,C)', note: t('A pidió con 10 < 15: lo encola', 'A asked with 10 < 15: queues it') },
        { m: [2, 1], label: 'REQ(15,C)' },
        { m: [1, 0], label: 'OK', k: 'ok', note: t('B no quiere entrar: OK a todos', 'B does not want in: OK to all') },
        { m: [1, 2], label: 'OK', k: 'ok' },
        { m: [2, 0], label: 'OK', k: 'ok' },
        { s: 0, label: CS, k: 'act', note: t('A tiene 2 OK: entra. C tiene 1: espera', 'A has 2 OKs: enters. C has 1: waits') },
        { m: [0, 2], label: 'OK', k: 'ok', note: t('A sale y responde lo encolado', 'A leaves and answers its queue') },
        { s: 2, label: CS, k: 'act', note: t('C tiene 2 OK: entra', 'C has 2 OKs: enters') },
      ],
    ),

    emToken: graph(
      420,
      240,
      [
        { id: 'p0', x: 210, y: 35, label: 'P0' },
        { id: 'p1', x: 360, y: 120, label: 'P1', sub: t('tiene el token', 'holds the token'), k: 'act' },
        { id: 'p2', x: 210, y: 205, label: 'P2' },
        { id: 'p3', x: 60, y: 120, label: 'P3' },
      ],
      [
        { a: 'p0', b: 'p1', bend: 30 },
        { a: 'p1', b: 'p2', bend: 30, label: 'token', k: 'act', lo: [12, 6] },
        { a: 'p2', b: 'p3', bend: 30 },
        { a: 'p3', b: 'p0', bend: 30 },
      ],
      t(
        'Solo entra a la SC quien tiene el token; si no lo necesita, lo pasa al siguiente.',
        'Only the token holder enters the CS; if it does not need it, it passes it on.',
      ),
    ),

    /* ---------------- Elección de líder ---------------- */

    lider: graph(
      560,
      260,
      [
        { id: 'n3', x: 110, y: 50, label: '3', sub: t('inicia', 'starts'), w: 76 },
        { id: 'n9', x: 450, y: 50, label: '9', sub: t('caído', 'down'), k: 'err', w: 76 },
        { id: 'n5', x: 450, y: 210, label: '5', sub: t('nuevo líder', 'new leader'), k: 'ok', w: 96 },
        { id: 'n2', x: 110, y: 210, label: '2', w: 76 },
      ],
      [
        { a: 'n3', b: 'n9', label: t('no responde', 'no answer'), k: 'err', dash: true },
        { a: 'n9', b: 'n5', k: 'dim', dash: true },
        { a: 'n3', b: 'n5', label: 'ELECTION[3]' },
        { a: 'n5', b: 'n2', label: 'ELECTION[3, 5]' },
        { a: 'n2', b: 'n3', label: 'ELECTION[3, 5, 2]', lo: [4, 0] },
      ],
      t(
        'Anillo 3 → 9 → 5 → 2 → 3. Después, COORDINATOR(5) da la misma vuelta: 3 → 5 → 2 → 3.',
        'Ring 3 → 9 → 5 → 2 → 3. Then COORDINATOR(5) goes around the same way: 3 → 5 → 2 → 3.',
      ),
    ),

    /* ---------------- Deadlock distribuido ---------------- */

    dlCentral: graph(
      560,
      310,
      [
        { id: 'a', x: 110, y: 45, label: t('Nodo A', 'Node A'), sub: t('T1 espera a T2', 'T1 waits for T2') },
        { id: 'b', x: 450, y: 45, label: t('Nodo B', 'Node B'), sub: t('T2 espera a T1', 'T2 waits for T1') },
        { id: 'c', x: 280, y: 135, label: t('Coordinador', 'Coordinator'), sub: t('une los grafos', 'merges the graphs') },
        { id: 't1', x: 180, y: 258, label: 'T1', k: 'err', w: 60 },
        { id: 't2', x: 380, y: 258, label: 'T2', k: 'err', w: 60 },
      ],
      [
        { a: 'a', b: 'c', label: t('grafo local', 'local graph'), dash: true },
        { a: 'b', b: 'c', label: t('grafo local', 'local graph'), dash: true },
        { a: 'c', b: 'g' },
        { a: 't1', b: 't2', label: t('espera (A)', 'waits (A)'), k: 'err', bend: 26 },
        { a: 't2', b: 't1', label: t('espera (B)', 'waits (B)'), k: 'err', bend: 26 },
      ],
      t(
        'Ningún nodo ve el ciclo entero; el coordinador lo encuentra en el grafo global.',
        'No node sees the whole cycle; the coordinator finds it in the global graph.',
      ),
      [{ id: 'g', x: 280, y: 250, w: 340, h: 92, label: t('grafo global: hay un ciclo', 'global graph: there is a cycle') }],
    ),

    dlProbe: graph(
      520,
      270,
      [
        { id: 'p1', x: 260, y: 40, label: 'P1', sub: t('nodo A', 'node A'), k: 'err' },
        { id: 'p2', x: 430, y: 225, label: 'P2', sub: t('nodo B', 'node B') },
        { id: 'p3', x: 90, y: 225, label: 'P3', sub: t('nodo C', 'node C') },
      ],
      [
        { a: 'p1', b: 'p2', label: '1. probe(1, 1, 2)', lo: [40, -6] },
        { a: 'p2', b: 'p3', label: '2. probe(1, 2, 3)' },
        { a: 'p3', b: 'p1', label: '3. probe(1, 3, 1)', k: 'err', lo: [-40, -6] },
      ],
      t(
        'Cada flecha es una espera (P1 espera a P2) y el probe viaja por ellas. Vuelve a P1, que lo inició: hay un ciclo, deadlock.',
        'Each arrow is a wait (P1 waits for P2) and the probe travels along them. It comes back to P1, which started it: there is a cycle, deadlock.',
      ),
    ),

    /* ---------------- Transacciones ---------------- */

    twoPC: seq(
      [t('Coordinador', 'Coordinator'), t('Participante 1', 'Participant 1'), t('Participante 2', 'Participant 2')],
      [
        { m: [0, 1], label: 'PREPARE' },
        { m: [0, 2], label: 'PREPARE' },
        { m: [1, 0], label: 'YES', k: 'ok', note: t('log: listo', 'log: ready') },
        { m: [2, 0], label: 'YES', k: 'ok', note: t('log: listo', 'log: ready') },
        { s: 0, label: 'log: COMMIT', k: 'act' },
        { m: [0, 1], label: 'COMMIT', k: 'ok' },
        { m: [0, 2], label: 'COMMIT', k: 'ok', note: t('aplican y liberan los locks', 'apply and release the locks') },
        { m: [1, 0], label: 'ACK' },
        { m: [2, 0], label: 'ACK' },
      ],
    ),

    conciertos: seq(
      [t('Usuario', 'User'), t('Órdenes', 'Orders'), t('Asientos', 'Seats'), t('Pagos', 'Payments')],
      [
        { m: [0, 1], label: t('elige A1, A2', 'picks A1, A2') },
        { m: [1, 2], label: t('reservar', 'hold'), note: t('lock A1, A2 en orden de id', 'lock A1, A2 in id order') },
        {
          s: 2,
          label: t('RESERVADO', 'HELD'),
          k: 'warn',
          note: t('vence en 10 min; commit y suelta los locks', 'expires in 10 min; commit, locks released'),
        },
        { m: [2, 1], label: 'ok', k: 'ok' },
        { m: [1, 0], label: t('pagá en 10 min', 'pay within 10') },
        { m: [0, 1], label: t('pagar', 'pay') },
        { m: [1, 2], label: 'PREPARE' },
        { m: [1, 3], label: 'PREPARE' },
        { m: [2, 1], label: 'YES', k: 'ok', note: t('RESERVADO → PREPARADO', 'HELD → PREPARED') },
        { m: [3, 1], label: 'YES', k: 'ok', note: t('cobro autorizado', 'charge authorized') },
        { m: [1, 2], label: 'COMMIT', k: 'ok', note: t('PREPARADO → VENDIDO', 'PREPARED → SOLD') },
        { m: [1, 3], label: 'COMMIT', k: 'ok', note: t('captura el cobro', 'captures the charge') },
        { m: [1, 0], label: t('entradas', 'tickets'), k: 'ok' },
      ],
    ),

    aviones: seq(
      [t('Órdenes', 'Orders'), t('Asientos', 'Seats'), t('Pago base', 'Base fare'), t('Cargo VIP', 'VIP fee')],
      [
        { m: [0, 1], label: 'PREPARE' },
        { m: [0, 2], label: 'PREPARE' },
        { m: [0, 3], label: 'PREPARE' },
        { m: [1, 0], label: 'YES', k: 'ok' },
        { m: [2, 0], label: 'YES', k: 'ok', note: t('tarifa autorizada', 'fare authorized') },
        { m: [3, 0], label: 'NO', k: 'err', note: t('cargo extra rechazado', 'extra fee declined') },
        { s: 0, label: 'ABORT', k: 'err', note: t('basta un NO', 'one NO is enough') },
        { m: [0, 1], label: 'ABORT', k: 'err', note: t('el asiento vuelve a LIBRE', 'the seat goes back to FREE') },
        { m: [0, 2], label: 'ABORT', k: 'err', note: t('se anula la autorización', 'the authorization is voided') },
        { m: [0, 3], label: 'ABORT', k: 'err' },
      ],
    ),

    hotel: seq(
      [t('Usuario', 'User'), t('Reservas', 'Bookings'), t('Inventario', 'Inventory'), t('Pagos', 'Payments')],
      [
        { m: [0, 1], label: t('hab 12, 10-12', 'room 12, 10-12') },
        { m: [1, 2], label: t('reservar 10, 11', 'hold 10, 11'), note: t('lock (12,10) y (12,11), en orden', 'lock (12,10) and (12,11), in order') },
        {
          s: 2,
          label: t('PENDIENTE', 'PENDING'),
          k: 'warn',
          note: t('las dos noches o ninguna; vence en 15 min', 'both nights or none; expires in 15 min'),
        },
        { m: [2, 1], label: 'ok', k: 'ok' },
        { m: [1, 0], label: t('pagá en 15 min', 'pay within 15') },
        { m: [0, 1], label: t('pagar', 'pay') },
        { m: [1, 2], label: 'PREPARE' },
        { m: [1, 3], label: 'PREPARE' },
        { m: [2, 1], label: 'YES', k: 'ok' },
        { m: [3, 1], label: 'YES', k: 'ok' },
        { m: [1, 2], label: 'COMMIT', k: 'ok', note: t('noches → CONFIRMADA', 'nights → CONFIRMED') },
        { m: [1, 3], label: 'COMMIT', k: 'ok', note: t('captura el cobro', 'captures the charge') },
        { m: [1, 0], label: t('confirmada', 'confirmed'), k: 'ok' },
      ],
    ),

    colectivos: seq(
      [t('Pasajero A', 'Passenger A'), t('Asientos', 'Seats'), t('Pasajero B', 'Passenger B')],
      [
        { m: [0, 1], label: t('reservar 14', 'hold 14') },
        { m: [2, 1], label: t('reservar 14', 'hold 14'), k: 'warn', note: t('B espera el lock de la fila 14', 'B waits for the lock on row 14') },
        { s: 1, label: t('14: RESERVADO A', '14: HELD BY A'), k: 'warn', note: t('commit: suelta el lock', 'commit: lock released') },
        { m: [1, 0], label: t('ok, pagá en 10', 'ok, pay in 10'), k: 'ok' },
        { m: [1, 2], label: t('ocupado', 'taken'), k: 'err', note: t('B toma el lock y ve RESERVADO', 'B gets the lock and sees HELD') },
        { m: [2, 1], label: t('reservar 15', 'hold 15') },
        { m: [1, 2], label: 'ok', k: 'ok' },
      ],
    ),

    restaurante: graph(
      680,
      200,
      [
        { id: 'libre', x: 80, y: 100, label: t('LIBRE', 'FREE') },
        { id: 'pend', x: 340, y: 100, label: t('PENDIENTE', 'PENDING'), sub: t('vence en 5 min', 'expires in 5 min'), k: 'warn' },
        { id: 'conf', x: 610, y: 100, label: t('CONFIRMADA', 'CONFIRMED'), k: 'ok' },
      ],
      [
        { a: 'libre', b: 'pend', label: t('reservar\n(lock corto)', 'book\n(short lock)'), bend: 60 },
        { a: 'pend', b: 'conf', label: t('pago aprobado\nantes de que venza', 'payment approved\nbefore expiry'), k: 'ok', lo: [0, -26] },
        { a: 'pend', b: 'libre', label: t('vence, o\npago rechazado', 'expires, or\npayment declined'), bend: 60, k: 'err' },
      ],
      t(
        'Los estados de una reserva. El lock dura lo que tarda reservar, y una reserva sin pagar vuelve sola a LIBRE.',
        'The states of a booking. The lock lasts as long as booking takes, and an unpaid booking goes back to FREE on its own.',
      ),
    ),

    /* ---------------- Actores ---------------- */

    /** tienda con actores: quién le manda qué a quién */
    tiendaActores: graph(
      720,
      345,
      [
        { id: 'cli', x: 90, y: 45, label: t('Cliente', 'Client'), k: 'dim' },
        { id: 'sup', x: 360, y: 45, label: 'OrderSupervisor' },
        { id: 'proc', x: 360, y: 165, label: 'OrderProcessor #7', sub: t('uno por pedido', 'one per order'), k: 'act' },
        { id: 'inv', x: 110, y: 300, label: 'Inventory', sub: t('dueño del stock', 'owns the stock') },
        { id: 'pay', x: 610, y: 300, label: 'PaymentGateway', sub: t('timeouts, reintentos', 'timeouts, retries') },
        { id: 'per', x: 625, y: 100, label: 'Persistence', sub: t('log de eventos', 'event log') },
      ],
      [
        { a: 'cli', b: 'sup', label: t('NuevoPedido', 'NewOrder') },
        { a: 'sup', b: 'proc', label: t('crea y supervisa', 'spawns, supervises'), dash: true },
        { a: 'proc', b: 'inv', label: t('Reservar\nConfirmar · Liberar', 'Reserve\nConfirm · Release'), bend: 40, lo: [14, 24] },
        { a: 'inv', b: 'proc', label: t('Reservado\nSinStock', 'Reserved\nOutOfStock'), bend: 40, lo: [-14, -24] },
        { a: 'proc', b: 'pay', label: t('Cobrar', 'Charge'), bend: 40, lo: [10, -16] },
        { a: 'pay', b: 'proc', label: t('PagoOk\nPagoRechazado', 'PaymentOk\nPaymentDeclined'), bend: 40, lo: [-14, 24] },
        { a: 'proc', b: 'per', label: t('Guardar', 'Save'), bend: 26 },
        { a: 'per', b: 'proc', label: t('Guardado', 'Saved'), bend: 26 },
      ],
      t(
        'Cada flecha es un mensaje. El stock y el pago son de un solo actor cada uno: su mailbox serializa los pedidos.',
        'Each arrow is a message. Stock and payments belong to one actor each: its mailbox serializes the requests.',
      ),
    ),

    tiendaSeq: seq(
      ['Supervisor', t('Pedido #7', 'Order #7'), t('Inventario', 'Inventory'), t('Pagos', 'Payments')],
      [
        { m: [0, 1], label: t('crea', 'spawn') },
        { s: 1, label: t('CREADO', 'CREATED'), note: t('lo guarda la persistencia', 'persisted') },
        { m: [1, 2], label: t('Reservar(7, items)', 'Reserve(7, items)') },
        { m: [2, 1], label: t('Reservado(7)', 'Reserved(7)'), k: 'ok' },
        { s: 1, label: t('RESERVADO', 'RESERVED') },
        { m: [1, 3], label: t('Cobrar(7, $, clave)', 'Charge(7, $, key)') },
        { m: [3, 1], label: t('PagoOk(7)', 'PaymentOk(7)'), k: 'ok' },
        { m: [1, 2], label: t('Confirmar(7)', 'Confirm(7)') },
        { s: 1, label: t('CONFIRMADO', 'CONFIRMED'), k: 'ok', note: t('guarda y avisa al cliente', 'persists and notifies the client') },
      ],
    ),

    /** robots que arman pedidos: actores y mensajes */
    robotsActores: graph(
      660,
      345,
      [
        { id: 'router', x: 100, y: 45, label: t('Router de pedidos', 'Order router') },
        { id: 'tienda', x: 420, y: 45, label: t('Tienda', 'Store'), sub: t('cola de pendientes', 'pending queue') },
        { id: 'r1', x: 180, y: 180, label: 'Robot 1' },
        { id: 'r2', x: 560, y: 180, label: 'Robot 2' },
        { id: 'stock', x: 370, y: 310, label: t('Stock(leche)', 'Stock(milk)'), sub: t('coordinador', 'coordinator'), k: 'act' },
      ],
      [
        { a: 'router', b: 'tienda', label: t('Pedido', 'Order') },
        { a: 'tienda', b: 'r1', label: t('Armar', 'Assemble'), bend: 36, lo: [8, 12] },
        { a: 'r1', b: 'tienda', label: t('PedidoListo', 'OrderReady'), bend: 36, lo: [-8, -12] },
        { a: 'tienda', b: 'r2', label: t('Armar', 'Assemble'), bend: -36, lo: [-8, 12] },
        { a: 'r2', b: 'tienda', label: t('PedidoListo', 'OrderReady'), bend: -36, lo: [8, -12] },
        { a: 'r1', b: 'stock', label: 'Request\nRelease', bend: 36, lo: [10, -14] },
        { a: 'stock', b: 'r1', label: 'Grant', bend: 36, k: 'ok', lo: [-8, 12] },
        { a: 'r2', b: 'stock', label: 'Request\nRelease', bend: -36, lo: [-10, -14] },
        { a: 'stock', b: 'r2', label: 'Grant', bend: -36, k: 'ok', lo: [8, 12] },
      ],
      t(
        'Hay un actor Stock por producto y tienda: es el coordinador de su propia exclusión mutua.',
        'There is one Stock actor per product and store: it coordinates its own mutual exclusion.',
      ),
    ),

    robotsSeq: seq(
      ['Robot 1', t('Stock(leche)', 'Stock(milk)'), 'Robot 2'],
      [
        { m: [0, 1], label: 'REQUEST' },
        { m: [1, 0], label: 'GRANT', k: 'ok', note: t('libre: se lo da a R1', 'free: granted to R1') },
        { m: [2, 1], label: 'REQUEST', note: t('ocupado: R2 a la cola', 'busy: R2 is queued') },
        { s: 0, label: CS, k: 'act', note: t('R1 saca sus unidades', 'R1 takes its units') },
        { m: [0, 1], label: 'RELEASE' },
        { m: [1, 2], label: 'GRANT', k: 'ok', note: t('el primero de la cola', 'head of the queue') },
        { s: 2, label: CS, k: 'act' },
        { m: [2, 1], label: 'RELEASE' },
      ],
    ),

    /** editor de canciones: actores y mensajes */
    cancionesActores: graph(
      620,
      380,
      [
        { id: 'ea', x: 150, y: 45, label: 'Editor A' },
        { id: 'eb', x: 470, y: 45, label: 'Editor B' },
        { id: 'co', x: 310, y: 160, label: t('Coordinador', 'Coordinator'), sub: t('solo enruta', 'only routes') },
        { id: 'c7', x: 150, y: 260, label: t('Canción 7', 'Song 7'), k: 'act' },
        { id: 'c9', x: 470, y: 260, label: t('Canción 9', 'Song 9'), k: 'act' },
        { id: 'au', x: 310, y: 345, label: t('Auditoría', 'Audit'), k: 'dim' },
      ],
      [
        { a: 'ea', b: 'co', label: t('AplicarCambio', 'ApplyChange') },
        { a: 'eb', b: 'co', label: t('AplicarCambio', 'ApplyChange') },
        { a: 'co', b: 'c7', label: t('reenvía', 'forwards') },
        { a: 'co', b: 'c9', label: t('reenvía', 'forwards') },
        { a: 'c7', b: 'ea', label: t('Confirmación\no Rechazo', 'Confirmed\nor Rejected'), k: 'ok' },
        { a: 'c9', b: 'eb', label: t('Confirmación\no Rechazo', 'Confirmed\nor Rejected'), k: 'ok' },
        { a: 'c7', b: 'au', label: t('CambioConfirmado', 'ChangeConfirmed'), dash: true, lo: [-22, 4] },
        { a: 'c9', b: 'au', label: t('CambioConfirmado', 'ChangeConfirmed'), dash: true, lo: [22, 4] },
      ],
      t(
        'Un actor por canción: los cambios a una misma canción van de a uno y las canciones distintas avanzan en paralelo. A la auditoría no se le espera respuesta.',
        'One actor per song: changes to the same song go one at a time and different songs progress in parallel. Nobody waits for the audit to reply.',
      ),
    ),

    cancionesSeq: seq(
      [t('Editores', 'Editors'), t('Coordinador', 'Coordinator'), t('Canción 7', 'Song 7'), t('Auditoría', 'Audit')],
      [
        { m: [0, 1], label: t('AplicarCambio(op1)', 'ApplyChange(op1)'), note: t('de A, sobre la canción 7', 'from A, on song 7') },
        { m: [0, 1], label: t('AplicarCambio(op2)', 'ApplyChange(op2)'), note: t('de B, sobre la misma', 'from B, on the same song') },
        { m: [1, 2], label: t('AplicarCambio(op1)', 'ApplyChange(op1)'), note: t('las reenvía sin esperar', 'forwards them, no waiting') },
        { m: [1, 2], label: t('AplicarCambio(op2)', 'ApplyChange(op2)') },
        { s: 2, label: 'v5', k: 'act', note: t('aplica op1: v4 → v5', 'applies op1: v4 → v5') },
        { m: [2, 0], label: t('Confirmación(op1, v5)', 'Confirmed(op1, v5)'), k: 'ok', note: t('a A', 'to A') },
        { m: [2, 3], label: t('CambioConfirmado', 'ChangeConfirmed'), note: t('sin esperar respuesta', 'no reply awaited') },
        { s: 2, label: 'v6', k: 'act', note: t('recién ahora aplica op2', 'only now applies op2') },
        { m: [2, 0], label: t('Confirmación(op2, v6)', 'Confirmed(op2, v6)'), k: 'ok', note: t('a B', 'to B') },
        { m: [2, 3], label: t('CambioConfirmado', 'ChangeConfirmed') },
        { s: 3, label: 'log', k: 'dim', note: t('registra más tarde, a su ritmo', 'records later, at its own pace') },
      ],
    ),
  };
}
