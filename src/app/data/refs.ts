/**
 * Referencias al final de cada tema: material de la cátedra, código de ejemplo, papers,
 * libros y documentación. Viven solo acá y en el contenido en castellano; el contenido en
 * inglés las toma del tema en la misma posición (las URLs no se traducen).
 *
 * Títulos y autores van tal como se publicaron, así que no dependen del idioma de la página.
 */
export type RefKind = 'lecture' | 'lab' | 'code' | 'paper' | 'book' | 'docs';

export interface Ref {
  kind: RefKind;
  title: string;
  /** autores y dónde salió, o el archivo y la carpeta */
  by: string;
  /** capítulo, con su título tal como figura en el libro */
  chapter?: string;
  url: string;
  /** se puede leer entero gratis (y legalmente) desde ese link */
  free?: boolean;
  /** idioma de la fuente, solo si no es inglés: en la página en inglés se avisa */
  lang?: 'es';
}

const COURSE = 'https://concurrentes-fiuba.github.io/clases/';
// fijado a un commit: si el repo cambia, el link sigue apuntando al archivo que se describe
const REPO = 'https://github.com/concurrentes-fiuba/ejemplos-concurrentes/blob/25bc0c1200c1825f0ca50d4edaaaffd276edf4ed/';

const lecture = (file: string, title: string): Ref => ({ kind: 'lecture', title, by: file, url: COURSE + file, lang: 'es' });
const lab = (file: string, title: string): Ref => ({ kind: 'lab', title, by: file, url: COURSE + file, lang: 'es' });
const code = (path: string): Ref => {
  const cut = path.lastIndexOf('/');
  return { kind: 'code', title: path.slice(cut + 1), by: 'ejemplos-concurrentes · ' + path.slice(0, cut).replace('/examples', ''), url: REPO + path };
};
const doi = (id: string) => 'https://doi.org/' + id;

/* ------------------------------------------------------------------ */
/* cátedra                                                             */
/* ------------------------------------------------------------------ */

const LECTURE_8 = lecture('8-distrib.pdf', 'Concurrencia Distribuida: Algoritmos de Exclusión Mutua - Repaso de Redes. Sockets en UNIX');
const LECTURE_9 = lecture('9-distrib2.pdf', 'Concurrencia Distribuida (parte 2): Algoritmos de Elección - Sockets en Rust');
const LECTURE_10 = lecture('10-distrib3.pdf', 'Concurrencia Distribuida (parte 3): Transacciones - Deadlocks');
const LECTURE_11 = lecture('11-ambientes-distrib.pdf', 'Ambientes Distribuidos');
const LAB_8 = lab('8-practica-sockets.pdf', 'Práctica sobre Sockets y Exclusión Mutua distribuida');
const LAB_9 = lab('9-practica-lider.pdf', 'Práctica de Algoritmos de Elección');
const LAB_10 = lab('10-practica-transacciones-distribuidas.pdf', 'Práctica de Transacciones Distribuidas');

/* ------------------------------------------------------------------ */
/* libros                                                              */
/* ------------------------------------------------------------------ */

const vanSteen = (chapter: string): Ref => ({
  kind: 'book',
  title: 'Distributed Systems, 4th edition',
  by: 'Maarten van Steen, Andrew S. Tanenbaum · 2023',
  chapter,
  free: true,
  url: 'https://www.distributed-systems.net/index.php/books/ds4/',
});

const SANTORO_CH1: Ref = {
  kind: 'book',
  title: 'Design and Analysis of Distributed Algorithms',
  by: 'Nicola Santoro · Wiley, 2006',
  chapter: 'Distributed Computing Environments',
  url: doi('10.1002/9780470072646.ch1'),
};

const BERNSTEIN_BOOK: Ref = {
  kind: 'book',
  title: 'Concurrency Control and Recovery in Database Systems',
  by: 'Philip A. Bernstein, Vassos Hadzilacos, Nathan Goodman · Addison-Wesley, 1987',
  free: true,
  url: 'https://www.microsoft.com/en-us/research/people/philbe/book/',
};

/* ------------------------------------------------------------------ */
/* papers                                                              */
/* ------------------------------------------------------------------ */

const paper = (title: string, by: string, id: string): Ref => ({ kind: 'paper', title, by, url: doi(id) });

const LAMPORT_1978 = paper('Time, Clocks, and the Ordering of Events in a Distributed System', 'Leslie Lamport · Communications of the ACM, 1978', '10.1145/359545.359563');
const RICART_1981 = paper('An Optimal Algorithm for Mutual Exclusion in Computer Networks', 'Glenn Ricart, Ashok K. Agrawala · Communications of the ACM, 1981', '10.1145/358527.358537');
const GARCIA_MOLINA_1982 = paper('Elections in a Distributed Computing System', 'Hector Garcia-Molina · IEEE Transactions on Computers, 1982', '10.1109/TC.1982.1675885');
const HAERDER_1983 = paper('Principles of Transaction-Oriented Database Recovery', 'Theo Haerder, Andreas Reuter · ACM Computing Surveys, 1983', '10.1145/289.291');
const ESWARAN_1976 = paper('The Notions of Consistency and Predicate Locks in a Database System', 'K. P. Eswaran, J. N. Gray, R. A. Lorie, I. L. Traiger · Communications of the ACM, 1976', '10.1145/360363.360369');
const KUNG_1981 = paper('On Optimistic Methods for Concurrency Control', 'H. T. Kung, John T. Robinson · ACM Transactions on Database Systems, 1981', '10.1145/319566.319567');
const BERNSTEIN_1981 = paper('Concurrency Control in Distributed Database Systems', 'Philip A. Bernstein, Nathan Goodman · ACM Computing Surveys, 1981', '10.1145/356842.356846');
const GRAY_1978 = paper('Notes on Data Base Operating Systems', 'Jim Gray · Operating Systems: An Advanced Course (LNCS 60), 1978', '10.1007/3-540-08755-9_9');
const CHANDY_1983 = paper('Distributed Deadlock Detection', 'K. Mani Chandy, Jayadev Misra, Laura M. Haas · ACM Transactions on Computer Systems, 1983', '10.1145/357360.357365');
const COFFMAN_1971 = paper('System Deadlocks', 'E. G. Coffman, M. Elphick, A. Shoshani · ACM Computing Surveys, 1971', '10.1145/356586.356588');
const ROSENKRANTZ_1978 = paper('System Level Concurrency Control for Distributed Database Systems', 'Daniel J. Rosenkrantz, Richard E. Stearns, Philip M. Lewis · ACM Transactions on Database Systems, 1978', '10.1145/320251.320260');

/* ------------------------------------------------------------------ */
/* documentación                                                       */
/* ------------------------------------------------------------------ */

const STD_NET: Ref = { kind: 'docs', title: 'std::net', by: 'The Rust Standard Library · TcpListener, TcpStream, UdpSocket', url: 'https://doc.rust-lang.org/std/net/index.html' };

/** referencias por tema, en el orden de los temas de cada sección */
export const REFS = {
  distribuidos: {
    distribute: [LECTURE_8, vanSteen('Introduction')],
    sockets: [LECTURE_8, LECTURE_9, code('practicas/8-sockets/examples/helloworld_server.rs'), code('practicas/8-sockets/examples/helloworld_client.rs'), STD_NET],
    lamport: [LAMPORT_1978, vanSteen('Coordination')],
    mutex: [LECTURE_8, LAB_8, code('practicas/8-sockets/examples/centralizedmutex.rs'), code('practicas/8-sockets/examples/tokenring.rs')],
    ricart: [LECTURE_8, code('practicas/8-sockets/examples/distributedmutex.rs'), RICART_1981],
    election: [LECTURE_9, LAB_9, code('practicas/9-leader/examples/bully.rs'), code('practicas/9-leader/examples/ring.rs'), GARCIA_MOLINA_1982],
    acid: [LECTURE_10, HAERDER_1983],
    implementation: [LECTURE_10, HAERDER_1983],
    twoPhaseLocking: [LECTURE_10, ESWARAN_1976, BERNSTEIN_BOOK],
    optimistic: [LECTURE_10, KUNG_1981, BERNSTEIN_1981],
    choose: [LECTURE_10, BERNSTEIN_BOOK],
    twoPhaseCommit: [LECTURE_10, code('practicas/10-transact/examples/twophase_coordinator.rs'), code('practicas/10-transact/examples/twophase_stakeholder.rs'), GRAY_1978],
    ticketsExercise: [LAB_10, LECTURE_10],
    deadlock: [LECTURE_10, CHANDY_1983, COFFMAN_1971],
    waitDie: [LECTURE_10, ROSENKRANTZ_1978],
    environments: [LECTURE_11, SANTORO_CH1],
  },
} satisfies Record<string, Record<string, Ref[]>>;
