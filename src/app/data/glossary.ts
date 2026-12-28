/**
 * Glosario de conceptos: términos de la jerga (starvation, LIFO, "fearless concurrency"…) que
 * aparecen en el texto de los temas. Se marcan solos (la primera aparición en cada tema) y al
 * pasar el mouse se abre la misma ventanita que la de los ítems de Rust, con la definición y
 * un link al tema que lo explica o a una referencia externa.
 *
 * `match` son las formas en que aparece en el texto de ese idioma; el plural con -s/-es ya
 * está contemplado. No se marca en el tema que lo explica (`topic`), y si tiene `sections`,
 * solo en esas secciones (para palabras que fuera de ellas significan otra cosa).
 */

type Lang = 'es' | 'en';

interface TermText {
  term: string;
  match: string[];
  /** definición corta (HTML simple) */
  def: string;
}

export interface Term {
  es: TermText;
  en: TermText;
  /** el tema que lo explica: slug de la sección y el comienzo del título en castellano */
  topic?: { slug: string; title: string };
  /** referencia externa; en inglés salvo que haya `urlEs` */
  url?: string;
  urlEs?: string;
  sections?: string[];
  /** marcarlo también en su tema, cuando ahí solo se lo menciona de pasada */
  markHome?: boolean;
}

const BOOK = 'https://doc.rust-lang.org/book/';
const WIKI_ES = 'https://es.wikipedia.org/wiki/';
const WIKI_EN = 'https://en.wikipedia.org/wiki/';

export const GLOSSARY = {
  /* ---------------- problemas y propiedades ---------------- */
  'race-condition': {
    es: {
      term: 'Race condition',
      match: ['race condition', 'condición de carrera', 'condiciones de carrera'],
      def: 'El resultado depende del orden (o del momento) en que se entrelazan las operaciones de varios hilos, y algún orden da un resultado incorrecto. El caso típico es el lost update: dos hilos leen, suman y escriben el mismo contador.',
    },
    en: {
      term: 'Race condition',
      match: ['race condition'],
      def: "The result depends on the order (or timing) in which several threads' operations interleave, and some order gives a wrong result. The classic case is the lost update: two threads read, add to and write the same counter.",
    },
    topic: { slug: 'estado', title: 'Race condition' },
  },
  'lost-update': {
    es: {
      term: 'Lost update',
      match: ['lost update'],
      def: 'Dos hilos leen el mismo valor, cada uno le suma y escribe: la segunda escritura pisa a la primera y un incremento se pierde. Pasa porque leer-sumar-escribir no es una operación atómica.',
    },
    en: {
      term: 'Lost update',
      match: ['lost update'],
      def: 'Two threads read the same value, each adds to it and writes it back: the second write overwrites the first and one increment is lost. It happens because read-add-write is not an atomic operation.',
    },
    topic: { slug: 'estado', title: 'Race condition' },
  },
  deadlock: {
    es: {
      term: 'Deadlock',
      match: ['deadlock', 'interbloqueo'],
      def: 'Un grupo de procesos se espera en círculo: cada uno tiene un recurso que otro necesita y ninguno lo suelta, así que nadie avanza nunca. Requiere las 4 condiciones de Coffman a la vez; alcanza con romper una para evitarlo.',
    },
    en: {
      term: 'Deadlock',
      match: ['deadlock', 'deadlocked'],
      def: 'A group of processes waits in a circle: each holds a resource another one needs and none releases it, so nobody ever proceeds. It needs all 4 Coffman conditions at once; breaking any one of them prevents it.',
    },
    topic: { slug: 'sincro', title: 'Deadlock: las 4 condiciones' },
  },
  coffman: {
    es: {
      term: 'Condiciones de Coffman',
      match: ['condiciones de Coffman', 'Coffman'],
      def: 'Las 4 condiciones que tienen que darse juntas para que haya deadlock: exclusión mutua, retener y esperar (<em>hold and wait</em>), sin desalojo (<em>no preemption</em>) y espera circular. Romper una alcanza.',
    },
    en: {
      term: 'Coffman conditions',
      match: ['Coffman conditions', 'Coffman'],
      def: 'The 4 conditions that must all hold for a deadlock: mutual exclusion, hold and wait, no preemption and circular wait. Breaking any one is enough.',
    },
    topic: { slug: 'sincro', title: 'Deadlock: las 4 condiciones' },
  },
  starvation: {
    es: {
      term: 'Starvation (inanición)',
      match: ['starvation', 'inanición'],
      def: 'Un proceso listo para avanzar nunca consigue el recurso (o la CPU) porque otros se lo ganan una y otra vez. El sistema progresa, pero él no: es una falla de <strong>liveness</strong>. Se evita con colas FIFO, prioridad por antigüedad o espera acotada.',
    },
    en: {
      term: 'Starvation',
      match: ['starvation', 'starve', 'starved', 'starving'],
      def: "A process that is ready to proceed never gets the resource (or the CPU) because others keep winning it. The system makes progress, but that process doesn't: it is a <strong>liveness</strong> failure. FIFO queues, priority by age or bounded waiting prevent it.",
    },
    topic: { slug: 'estado', title: '¿Qué significa "correcto"?' },
  },
  livelock: {
    es: {
      term: 'Livelock',
      match: ['livelock'],
      def: 'Los procesos no están bloqueados (se mueven todo el tiempo), pero ninguno progresa, porque cada uno reacciona a los otros: por ejemplo, todos sueltan lo que tienen y reintentan sincronizados. Es una falla de liveness, como la starvation.',
    },
    en: {
      term: 'Livelock',
      match: ['livelock'],
      def: "The processes aren't blocked (they keep moving), but none makes progress, because each one reacts to the others: for example, they all release what they hold and retry in lockstep. Like starvation, it is a liveness failure.",
    },
    topic: { slug: 'sincro', title: 'Deadlock: las 4 condiciones' },
    url: WIKI_EN + 'Deadlock_(computer_science)#Livelock',
    markHome: true,
  },
  'busy-waiting': {
    es: {
      term: 'Busy waiting (espera activa)',
      match: ['busy waiting', 'busy wait', 'busy-wait', 'espera activa', 'espera ocupada'],
      def: 'Esperar preguntando en un loop si ya se cumple la condición: el hilo sigue corriendo y quema CPU sin hacer nada útil. Lo correcto es bloquearse (condvar, semáforo, canal) y que alguien lo despierte.',
    },
    en: {
      term: 'Busy waiting',
      match: ['busy waiting', 'busy wait', 'busy-wait', 'busy-waiting'],
      def: 'Waiting by checking a condition over and over in a loop: the thread keeps running and burns CPU doing nothing useful. The right way is to block (condvar, semaphore, channel) and be woken up.',
    },
    topic: { slug: 'estado', title: '¿Qué significa "correcto"?' },
  },
  safety: {
    es: {
      term: 'Safety',
      match: ['safety'],
      def: 'Las propiedades de "nunca pasa algo malo": exclusión mutua, ausencia de deadlock. Si se violan, hay un momento concreto que lo muestra.',
    },
    en: {
      term: 'Safety',
      match: ['safety'],
      def: 'Properties of the "nothing bad ever happens" kind: mutual exclusion, absence of deadlock. If one is violated, there is a concrete moment that shows it.',
    },
    topic: { slug: 'estado', title: '¿Qué significa "correcto"?' },
    sections: ['estado', 'sincro', 'distribuidos', 'finales'],
  },
  liveness: {
    es: {
      term: 'Liveness',
      match: ['liveness'],
      def: 'Las propiedades de "en algún momento pasa algo bueno": todo proceso que quiere entrar termina entrando. Starvation y livelock las violan, y no hay un instante puntual que lo muestre.',
    },
    en: {
      term: 'Liveness',
      match: ['liveness'],
      def: 'Properties of the "something good eventually happens" kind: every process that wants to enter eventually does. Starvation and livelock violate them, and no single instant shows it.',
    },
    topic: { slug: 'estado', title: '¿Qué significa "correcto"?' },
    // en Petri es otra cosa: que toda transición pueda volver a dispararse
    sections: ['estado', 'sincro', 'distribuidos', 'finales'],
  },
  'critical-section': {
    es: {
      term: 'Sección crítica',
      match: ['sección crítica', 'secciones críticas'],
      def: 'El tramo de código que accede a un recurso compartido y que no puede ejecutar más de un proceso a la vez. Se protege con un protocolo de entrada y de salida: un lock, un semáforo, un token…',
    },
    en: {
      term: 'Critical section',
      match: ['critical section'],
      def: 'The stretch of code that accesses a shared resource and that only one process may run at a time. It is guarded by an entry and an exit protocol: a lock, a semaphore, a token…',
    },
    topic: { slug: 'estado', title: 'Sección crítica' },
  },
  'mutual-exclusion': {
    es: {
      term: 'Exclusión mutua',
      match: ['exclusión mutua'],
      def: 'La garantía de que nunca hay dos procesos a la vez dentro de la misma sección crítica. Es una propiedad de safety: si se viola, hay un momento concreto en que pasó algo malo.',
    },
    en: {
      term: 'Mutual exclusion',
      match: ['mutual exclusion'],
      def: 'The guarantee that two processes are never inside the same critical section at the same time. It is a safety property: if it is violated, there is a concrete moment when something bad happened.',
    },
    topic: { slug: 'estado', title: 'Sección crítica' },
  },
  invariant: {
    es: {
      term: 'Invariante',
      match: ['invariante'],
      def: 'Una propiedad que vale siempre: antes y después de cada operación. Para un semáforo, por ejemplo, el valor nunca es negativo y es el inicial más los signals menos los waits completados.',
    },
    en: {
      term: 'Invariant',
      match: ['invariant'],
      def: 'A property that always holds: before and after every operation. For a semaphore, for instance, the value is never negative and equals the initial value plus the signals minus the completed waits.',
    },
  },

  /* ---------------- ejecución y scheduling ---------------- */
  interleaving: {
    es: {
      term: 'Entrelazado (interleaving)',
      match: ['interleaving', 'entrelazado', 'entrelazados', 'intercalar'],
      def: 'Un orden posible en que se mezclan las instrucciones atómicas de varios procesos. El scheduler elige uno distinto en cada corrida, y un programa concurrente es correcto solo si funciona para <strong>todos</strong>.',
    },
    en: {
      term: 'Interleaving',
      match: ['interleaving', 'interleave', 'interleaved'],
      def: 'One possible order in which the atomic instructions of several processes are mixed together. The scheduler picks a different one on every run, and a concurrent program is correct only if it works for <strong>all</strong> of them.',
    },
    topic: { slug: 'intro', title: 'El costo: no determinismo' },
  },
  nondeterminism: {
    es: {
      term: 'No determinismo',
      match: ['no determinismo', 'no determinístico', 'no determinística', 'no determinista'],
      def: 'Con la misma entrada, el programa puede dar resultados distintos en cada corrida, porque depende de cómo el scheduler entrelaza los hilos. Por eso probar muchas veces no demuestra que sea correcto.',
    },
    en: {
      term: 'Nondeterminism',
      match: ['nondeterminism', 'non-determinism', 'nondeterministic', 'non-deterministic'],
      def: 'Given the same input, the program may produce different results on each run, because it depends on how the scheduler interleaves the threads. That is why testing many times does not prove it correct.',
    },
    topic: { slug: 'intro', title: 'El costo: no determinismo' },
  },
  scheduler: {
    es: {
      term: 'Scheduler',
      match: ['scheduler'],
      def: 'La parte del sistema operativo (o del runtime) que decide qué hilo corre en cada núcleo y por cuánto tiempo. Sus decisiones no se pueden predecir, y de ahí sale el no determinismo.',
    },
    en: {
      term: 'Scheduler',
      match: ['scheduler'],
      def: "The part of the operating system (or of the runtime) that decides which thread runs on each core and for how long. Its decisions can't be predicted, which is where nondeterminism comes from.",
    },
    topic: { slug: 'intro', title: 'Definiciones fundamentales' },
    markHome: true,
  },
  preemptive: {
    es: {
      term: 'Preemptivo',
      match: ['preemptivo', 'preemptiva', 'apropiativo', 'apropiativa'],
      def: 'El scheduler puede sacarle la CPU a un hilo en cualquier momento (por ejemplo, cuando se le termina su porción de tiempo), sin que el hilo coopere. Así trabajan los hilos del sistema operativo.',
    },
    en: {
      term: 'Preemptive',
      match: ['preemptive', 'preemptively', 'preemption', 'preempted'],
      def: "The scheduler may take the CPU away from a thread at any moment (for example, when its time slice runs out), without the thread's cooperation. That is how operating-system threads work.",
    },
    topic: { slug: 'intro', title: 'Preemptivo vs colaborativo' },
    // en deadlock, "no preemption" habla de recursos, no de la CPU
    sections: ['intro', 'async'],
  },
  cooperative: {
    es: {
      term: 'Colaborativo (cooperativo)',
      match: ['colaborativo', 'colaborativa', 'cooperativo', 'cooperativa'],
      def: 'Cada tarea corre hasta que ella misma cede el control (en Rust, en cada <code>.await</code>). Cambiar de tarea es barato, pero una tarea que nunca cede traba a todas las demás de su hilo.',
    },
    en: {
      term: 'Cooperative',
      match: ['cooperative', 'cooperatively'],
      def: 'Each task runs until it gives up control itself (in Rust, at every <code>.await</code>). Switching tasks is cheap, but a task that never yields stalls every other task on its thread.',
    },
    topic: { slug: 'intro', title: 'Preemptivo vs colaborativo' },
    sections: ['intro', 'async'],
  },
  'context-switch': {
    es: {
      term: 'Cambio de contexto',
      match: ['cambio de contexto', 'cambios de contexto', 'context switch'],
      def: 'Cuando un núcleo deja de correr un hilo para correr otro: hay que guardar sus registros, restaurar los del otro y muchas veces se pierde lo que estaba en caché. Con hilos del SO pasa por el kernel y cuesta microsegundos.',
    },
    en: {
      term: 'Context switch',
      match: ['context switch', 'context switching'],
      def: "When a core stops running one thread to run another: its registers are saved, the other's restored, and the cache contents are often lost. With OS threads it goes through the kernel and costs microseconds.",
    },
    topic: { slug: 'async', title: 'El problema de los threads' },
  },
  stack: {
    es: {
      term: 'Stack (pila)',
      match: ['stack'],
      def: 'La zona de memoria de cada hilo donde viven sus variables locales y las llamadas en curso. Es privada del hilo y tiene tamaño fijo: por eso cada hilo del SO cuesta memoria aunque no haga nada.',
    },
    en: {
      term: 'Stack',
      match: ['stack'],
      def: "Each thread's memory area holding its local variables and the calls in progress. It is private to the thread and has a fixed size, which is why every OS thread costs memory even when idle.",
    },
    topic: { slug: 'intro', title: 'Procesos vs threads' },
  },
  heap: {
    es: {
      term: 'Heap',
      match: ['heap'],
      def: 'La zona de memoria del proceso donde vive lo que se crea dinámicamente (<code>Box</code>, <code>Vec</code>, <code>Arc</code>…). Todos los hilos del proceso la comparten: por eso un dato del heap puede accederse desde varios hilos.',
    },
    en: {
      term: 'Heap',
      match: ['heap'],
      def: 'The area of process memory where dynamically created data lives (<code>Box</code>, <code>Vec</code>, <code>Arc</code>…). All threads of the process share it: that is why heap data can be reached from several threads.',
    },
    topic: { slug: 'intro', title: 'Procesos vs threads' },
  },

  /* ---------------- Rust ---------------- */
  'fearless-concurrency': {
    es: {
      term: 'Fearless concurrency',
      match: ['fearless concurrency'],
      def: 'Así llama el libro oficial de Rust a su promesa: el sistema de tipos (ownership, préstamos, <code>Send</code>/<code>Sync</code>) convierte los data races en errores de compilación, así que podés escribir código concurrente sin miedo a <em>esa</em> clase de bug. No evita deadlocks ni race conditions lógicas.',
    },
    en: {
      term: 'Fearless concurrency',
      match: ['fearless concurrency'],
      def: "The Rust Book's name for Rust's promise: the type system (ownership, borrowing, <code>Send</code>/<code>Sync</code>) turns data races into compile errors, so you can write concurrent code without fear of <em>that</em> class of bug. It doesn't prevent deadlocks or logical race conditions.",
    },
    url: BOOK + 'ch16-00-concurrency.html',
  },
  ownership: {
    es: {
      term: 'Ownership',
      match: ['ownership'],
      def: 'La regla central de Rust: cada valor tiene un único dueño, y cuando el dueño sale de scope el valor se libera. Mover un valor transfiere la propiedad; prestarlo (<code>&amp;</code>, <code>&amp;mut</code>) no.',
    },
    en: {
      term: 'Ownership',
      match: ['ownership'],
      def: "Rust's core rule: every value has a single owner, and when the owner goes out of scope the value is freed. Moving a value transfers ownership; borrowing it (<code>&amp;</code>, <code>&amp;mut</code>) does not.",
    },
    topic: { slug: 'intro', title: 'Por qué Rust' },
    url: BOOK + 'ch04-01-what-is-ownership.html',
  },
  'borrow-checker': {
    es: {
      term: 'Borrow checker',
      match: ['borrow checker'],
      def: 'La parte del compilador de Rust que verifica los préstamos: muchas referencias <code>&amp;T</code> o una sola <code>&amp;mut T</code>, y que ninguna viva más que el dato. Gracias a él los data races no compilan.',
    },
    en: {
      term: 'Borrow checker',
      match: ['borrow checker'],
      def: "The part of the Rust compiler that checks borrows: many <code>&amp;T</code> references or a single <code>&amp;mut T</code>, and none outliving the data. It's why data races don't compile.",
    },
    url: BOOK + 'ch04-02-references-and-borrowing.html',
  },
  'marker-trait': {
    es: {
      term: 'Marker trait',
      match: ['marker trait'],
      def: 'Un trait sin métodos que solo marca una propiedad del tipo, como <code>Send</code>, <code>Sync</code> o <code>Copy</code>. <code>Send</code> y <code>Sync</code> además son automáticos: el compilador los implementa cuando todas las partes del tipo los cumplen.',
    },
    en: {
      term: 'Marker trait',
      match: ['marker trait'],
      def: 'A trait with no methods that just marks a property of the type, like <code>Send</code>, <code>Sync</code> or <code>Copy</code>. <code>Send</code> and <code>Sync</code> are also automatic: the compiler implements them when every part of the type has them.',
    },
    url: 'https://doc.rust-lang.org/std/marker/index.html',
  },
  trait: {
    es: {
      term: 'Trait',
      match: ['trait'],
      def: 'Un comportamiento que un tipo puede implementar, parecido a una interfaz. Las funciones genéricas piden traits (<code>T: Send</code>) para saber qué pueden hacer con el tipo.',
    },
    en: {
      term: 'Trait',
      match: ['trait'],
      def: 'A behaviour a type can implement, similar to an interface. Generic functions require traits (<code>T: Send</code>) to know what they can do with the type.',
    },
    url: BOOK + 'ch10-02-traits.html',
  },
  closure: {
    es: {
      term: 'Closure',
      match: ['closure'],
      def: 'Una función anónima que captura variables del lugar donde se define: <code>|x| x + n</code>. Con <code>move</code> se lleva esas variables (toma su ownership), que es lo que necesita <code>thread::spawn</code>.',
    },
    en: {
      term: 'Closure',
      match: ['closure'],
      def: 'An anonymous function that captures variables from where it is defined: <code>|x| x + n</code>. With <code>move</code> it takes those variables with it (takes ownership), which is what <code>thread::spawn</code> needs.',
    },
    url: BOOK + 'ch13-01-closures.html',
  },
  lifetime: {
    es: {
      term: 'Lifetime',
      match: ['lifetime'],
      def: 'El tramo del programa durante el cual una referencia es válida; el compilador verifica que ninguna sobreviva al dato. <code>&#39;static</code> pide que el valor no tenga referencias que puedan vencer (solo datos propios o referencias <code>&amp;&#39;static</code>), así puede vivir todo lo que haga falta (por ejemplo, en otro hilo).',
    },
    en: {
      term: 'Lifetime',
      match: ['lifetime'],
      def: 'The stretch of the program during which a reference is valid; the compiler checks that none outlives its data. <code>&#39;static</code> requires the value to hold no references that could expire (only owned data or <code>&amp;&#39;static</code> references), so it can live as long as needed (for example, on another thread).',
    },
    url: BOOK + 'ch10-03-lifetime-syntax.html',
  },
  'smart-pointer': {
    es: {
      term: 'Smart pointer',
      match: ['smart pointer'],
      def: 'Un tipo que se comporta como un puntero pero además gestiona algo: <code>Box</code> libera la memoria, <code>Rc</code>/<code>Arc</code> cuentan referencias, <code>MutexGuard</code> suelta el lock al destruirse.',
    },
    en: {
      term: 'Smart pointer',
      match: ['smart pointer'],
      def: 'A type that acts like a pointer but also manages something: <code>Box</code> frees the memory, <code>Rc</code>/<code>Arc</code> count references, <code>MutexGuard</code> releases the lock when dropped.',
    },
    url: BOOK + 'ch15-00-smart-pointers.html',
  },
  raii: {
    es: {
      term: 'RAII',
      match: ['RAII'],
      def: '<em>Resource Acquisition Is Initialization</em>: el recurso (memoria, un lock, un archivo) queda atado a la vida de un valor y se libera solo cuando el valor sale de scope. Por eso en Rust no hay <code>unlock()</code>: soltar el guard suelta el lock.',
    },
    en: {
      term: 'RAII',
      match: ['RAII'],
      def: '<em>Resource Acquisition Is Initialization</em>: the resource (memory, a lock, a file) is tied to the lifetime of a value and is released automatically when the value goes out of scope. That is why Rust has no <code>unlock()</code>: dropping the guard releases the lock.',
    },
    url: 'https://doc.rust-lang.org/rust-by-example/scope/raii.html',
  },

  /* ---------------- fork-join y paralelismo de datos ---------------- */
  'moores-law': {
    es: {
      term: 'Ley de Moore',
      match: ['ley de Moore'],
      def: 'La observación de que la cantidad de transistores en un chip se duplica cada dos años, aproximadamente. Durante décadas eso también hizo más rápido a cada core; desde mediados de los 2000 la frecuencia dejó de subir y los transistores extra se usan para más cores y unidades vectoriales (SIMD).',
    },
    en: {
      term: "Moore's law",
      match: ["Moore's law", 'Moore’s law'],
      def: 'The observation that the number of transistors on a chip doubles roughly every two years. For decades that also made each core faster; since the mid-2000s clock speeds stopped rising, and the extra transistors go into more cores and vector units (SIMD).',
    },
    url: WIKI_EN + 'Moore%27s_law',
    urlEs: WIKI_ES + 'Ley_de_Moore',
  },
  alu: {
    es: {
      term: 'ALU (unidad aritmético-lógica)',
      match: ['ALU', 'unidad aritmético-lógica', 'unidad aritmética lógica'],
      def: 'La parte del procesador que hace las cuentas: sumas, restas, comparaciones y operaciones de bits sobre los valores de los registros. Con varias ALUs trabajando a la vez, una sola instrucción puede operar sobre muchos datos (SIMD).',
    },
    en: {
      term: 'ALU (arithmetic logic unit)',
      match: ['ALU', 'arithmetic logic unit'],
      def: 'The part of the processor that does the math: additions, subtractions, comparisons and bit operations on the values in the registers. With several ALUs working at once, a single instruction can operate on many pieces of data (SIMD).',
    },
    url: WIKI_EN + 'Arithmetic_logic_unit',
    urlEs: WIKI_ES + 'Unidad_aritm%C3%A9tica_l%C3%B3gica',
  },
  'fork-join': {
    es: {
      term: 'Fork-join',
      match: ['fork-join'],
      def: 'Partir un problema en subtareas independientes (fork), resolverlas en paralelo y esperar a que terminen todas para combinar los resultados (join). Es el modelo de rayon.',
    },
    en: {
      term: 'Fork-join',
      match: ['fork-join'],
      def: 'Split a problem into independent subtasks (fork), solve them in parallel and wait for all of them to finish to combine the results (join). It is the model behind rayon.',
    },
    topic: { slug: 'forkjoin', title: 'El modelo fork-join' },
  },
  'divide-and-conquer': {
    es: {
      term: 'Divide & conquer',
      match: ['divide & conquer', 'divide and conquer', 'divide y vencerás', 'divide y conquista'],
      def: 'Partir el problema en mitades, resolver cada mitad de la misma forma (recursivamente) y combinar. Encaja con fork-join: cada partición es un fork.',
    },
    en: {
      term: 'Divide & conquer',
      match: ['divide & conquer', 'divide and conquer', 'divide-and-conquer'],
      def: 'Split the problem in halves, solve each half the same way (recursively) and combine. It fits fork-join well: every split is a fork.',
    },
    topic: { slug: 'forkjoin', title: 'El modelo fork-join' },
  },
  'work-stealing': {
    es: {
      term: 'Work stealing',
      match: ['work stealing', 'work-stealing'],
      def: 'Cada worker tiene su propia cola (deque) de tareas; cuando se queda sin trabajo, le roba una a otro worker por el otro extremo. Reparte la carga sin una cola central que todos se disputen.',
    },
    en: {
      term: 'Work stealing',
      match: ['work stealing', 'work-stealing'],
      def: 'Each worker has its own task queue (a deque); when it runs out of work it steals a task from another worker, from the other end. It balances the load without a central queue that everyone fights over.',
    },
    topic: { slug: 'forkjoin', title: 'Work stealing' },
  },
  lifo: {
    es: {
      term: 'LIFO',
      match: ['LIFO'],
      def: '<em>Last In, First Out</em>: sale primero lo último que entró, como una pila. En work stealing, cada worker toma sus tareas por el mismo extremo del deque en que las agrega: la más nueva, cuyos datos todavía están en caché.',
    },
    en: {
      term: 'LIFO',
      match: ['LIFO'],
      def: '<em>Last In, First Out</em>: the last item in is the first out, like a stack. In work stealing each worker takes its tasks from the same end of the deque where it adds them: the newest one, whose data is still in cache.',
    },
    url: WIKI_EN + 'Stack_(abstract_data_type)',
    urlEs: WIKI_ES + 'Pila_(informática)',
  },
  fifo: {
    es: {
      term: 'FIFO',
      match: ['FIFO'],
      def: '<em>First In, First Out</em>: sale primero lo que entró primero, como una cola. Atender en orden de llegada es lo que evita que alguien espere para siempre (starvation).',
    },
    en: {
      term: 'FIFO',
      match: ['FIFO'],
      def: '<em>First In, First Out</em>: the first item in is the first out, like a queue. Serving in arrival order is what keeps anyone from waiting forever (starvation).',
    },
    url: WIKI_EN + 'FIFO_(computing_and_electronics)',
    urlEs: WIKI_ES + 'Cola_(informática)',
  },
  simd: {
    es: {
      term: 'SIMD',
      match: ['SIMD'],
      def: '<em>Single Instruction, Multiple Data</em>: una sola instrucción opera sobre varios datos a la vez (por ejemplo, 4 <code>f32</code> en un registro de 128 bits). Es paralelismo dentro de un mismo núcleo.',
    },
    en: {
      term: 'SIMD',
      match: ['SIMD'],
      def: '<em>Single Instruction, Multiple Data</em>: one instruction operates on several values at once (for example, 4 <code>f32</code> in a 128-bit register). It is parallelism within a single core.',
    },
    topic: { slug: 'forkjoin', title: 'Vectorización: SIMD' },
  },
  throughput: {
    es: {
      term: 'Throughput',
      match: ['throughput'],
      def: 'Cuánto trabajo se completa por unidad de tiempo. No es lo mismo que la latencia (cuánto tarda <em>una</em> tarea): una GPU tarda más por operación, pero hace miles a la vez.',
    },
    en: {
      term: 'Throughput',
      match: ['throughput'],
      def: 'How much work gets done per unit of time. It is not the same as latency (how long <em>one</em> task takes): a GPU is slower per operation, but does thousands at once.',
    },
    topic: { slug: 'forkjoin', title: 'GPU: throughput' },
  },
  'thread-pool': {
    es: {
      term: 'Pool de threads',
      match: ['pool de threads', 'pool de hilos', 'thread pool'],
      def: 'Una cantidad fija de hilos creados de antemano que se van repartiendo las tareas. Evita crear un hilo por tarea y acota cuántos corren a la vez.',
    },
    en: {
      term: 'Thread pool',
      match: ['thread pool'],
      def: 'A fixed number of threads created up front that share out the tasks. It avoids creating a thread per task and caps how many run at once.',
    },
    topic: { slug: 'distribuidos', title: 'Sockets' },
  },

  /* ---------------- sincronización ---------------- */
  semaphore: {
    es: {
      term: 'Semáforo',
      match: ['semáforo'],
      def: 'Un contador entero no negativo con dos operaciones atómicas: <em>wait</em> (si es 0 se bloquea; si no, lo decrementa) y <em>signal</em> (si hay procesos bloqueados despierta a uno; si no, lo incrementa). Con valor inicial 1 sirve de lock.',
    },
    en: {
      term: 'Semaphore',
      match: ['semaphore'],
      def: 'A non-negative integer counter with two atomic operations: <em>wait</em> (blocks if it is 0, otherwise decrements it) and <em>signal</em> (wakes one blocked process if there is any; otherwise increments it). Initialised to 1, it works as a lock.',
    },
    topic: { slug: 'sincro', title: 'Semáforos: definición formal' },
  },
  'condition-variable': {
    es: {
      term: 'Condition variable',
      match: ['condition variable', 'variable de condición', 'variables de condición'],
      def: 'Una cola donde un hilo espera, bloqueado y sin gastar CPU, a que otro le avise que una condición pudo haber cambiado. Siempre se usa junto a un lock, y al despertar la condición se vuelve a chequear en un <code>while</code>.',
    },
    en: {
      term: 'Condition variable',
      match: ['condition variable'],
      def: 'A queue where a thread waits, blocked and without using CPU, until another one tells it that a condition may have changed. It is always used with a lock, and on waking up the condition is rechecked in a <code>while</code>.',
    },
    topic: { slug: 'sincro', title: 'Condition variables' },
  },
  monitor: {
    es: {
      term: 'Monitor',
      match: ['monitor'],
      def: 'Un objeto que junta los datos compartidos, los procedimientos que los usan y la sincronización: solo un proceso a la vez ejecuta adentro, y las condition variables le permiten esperar adentro. En Rust, un <code>Mutex</code> + <code>Condvar</code>.',
    },
    en: {
      term: 'Monitor',
      match: ['monitor'],
      def: 'An object that bundles the shared data, the procedures that use it and the synchronization: only one process at a time runs inside, and condition variables let it wait inside. In Rust, a <code>Mutex</code> + <code>Condvar</code>.',
    },
    topic: { slug: 'sincro', title: 'Monitores' },
  },
  barrier: {
    es: {
      term: 'Barrera',
      match: ['barrera'],
      def: 'Un punto de encuentro: cada hilo que llega se bloquea hasta que llegaron los N; ahí siguen todos juntos. Sirve para algoritmos que trabajan por fases.',
    },
    en: {
      term: 'Barrier',
      match: ['barrier'],
      def: 'A meeting point: each thread that arrives blocks until all N have arrived; then they all go on together. Useful for algorithms that work in phases.',
    },
    topic: { slug: 'sincro', title: 'Barreras' },
  },
  'producer-consumer': {
    es: {
      term: 'Productor-consumidor',
      match: ['productor-consumidor', 'productores-consumidores', 'productores y consumidores'],
      def: 'El problema clásico: unos procesos generan ítems y otros los consumen a través de un buffer compartido. Hay que sincronizar el acceso al buffer, y bloquear al productor si está lleno y al consumidor si está vacío.',
    },
    en: {
      term: 'Producer-consumer',
      match: ['producer-consumer', 'producer/consumer', 'producers and consumers'],
      def: 'The classic problem: some processes produce items and others consume them through a shared buffer. Access to the buffer must be synchronized, and the producer blocked when it is full and the consumer when it is empty.',
    },
    topic: { slug: 'sincro', title: 'Productor-consumidor' },
  },
  'readers-writers': {
    es: {
      term: 'Lectores-escritores',
      match: ['lector-escritor', 'lectores-escritores', 'lectores/escritores', 'lectores y escritores'],
      def: 'El problema clásico de un dato que muchos leen y pocos escriben: pueden leer varios a la vez, pero quien escribe necesita estar solo. Hay que decidir a quién priorizar para que nadie sufra starvation. En Rust, <code>RwLock</code>.',
    },
    en: {
      term: 'Readers-writers',
      match: ['readers-writers', 'reader-writer', 'readers/writers', 'readers and writers'],
      def: 'The classic problem of data that many read and few write: several may read at once, but a writer must be alone. You have to decide whom to favour so no one starves. In Rust, <code>RwLock</code>.',
    },
    topic: { slug: 'estado', title: 'RwLock' },
  },
  philosophers: {
    es: {
      term: 'Filósofos comensales',
      match: ['filósofos'],
      def: 'El problema clásico de deadlock: cinco filósofos en una mesa redonda, un tenedor entre cada par, y cada uno necesita los dos de al lado para comer. Si todos agarran el izquierdo a la vez, nadie come.',
    },
    en: {
      term: 'Dining philosophers',
      match: ['dining philosophers', 'philosophers'],
      def: 'The classic deadlock problem: five philosophers at a round table, one fork between each pair, and each needs both neighbouring forks to eat. If they all grab their left fork at once, nobody eats.',
    },
    topic: { slug: 'sincro', title: 'Deadlock: las 4 condiciones' },
  },
  banker: {
    es: {
      term: 'Algoritmo del banquero',
      match: ['algoritmo del banquero'],
      def: 'Evita el deadlock concediendo un pedido de recursos solo si después sigue existiendo un orden en que todos los procesos pueden terminar (un estado seguro). Exige saber de antemano cuánto va a pedir cada uno como máximo.',
    },
    en: {
      term: "Banker's algorithm",
      match: ["banker's algorithm"],
      def: 'Avoids deadlock by granting a resource request only if, afterwards, there is still an order in which every process can finish (a safe state). It requires knowing up front the most each one will ask for.',
    },
    url: WIKI_EN + 'Banker%27s_algorithm',
  },
  barber: {
    es: {
      term: 'Barbero dormilón',
      match: ['barbero'],
      def: 'Problema clásico: el barbero duerme si no hay clientes; un cliente que llega lo despierta o espera en una sala con pocas sillas, y se va si están todas ocupadas. Se resuelve con semáforos.',
    },
    en: {
      term: 'Sleeping barber',
      match: ['sleeping barber', 'barber'],
      def: 'Classic problem: the barber sleeps when there are no customers; an arriving customer wakes the barber up or waits in a room with a few chairs, and leaves if they are all taken. It is solved with semaphores.',
    },
    topic: { slug: 'sincro', title: 'Los otros clásicos' },
  },
  'spurious-wakeup': {
    es: {
      term: 'Spurious wakeup (despertar espurio)',
      match: ['spurious wakeup', 'despertar espurio', 'despertares espurios'],
      def: 'Un hilo dormido en una condvar se despierta sin que nadie le haya hecho notify, o lo despiertan pero otro hilo ya consumió lo que esperaba. Por eso la condición se vuelve a chequear en un <code>while</code> y no en un <code>if</code>.',
    },
    en: {
      term: 'Spurious wakeup',
      match: ['spurious wakeup'],
      def: 'A thread sleeping on a condvar wakes up without anyone calling notify, or is woken but another thread already took what it was waiting for. That is why the condition is checked again in a <code>while</code>, not an <code>if</code>.',
    },
    url: WIKI_EN + 'Spurious_wakeup',
  },

  /* ---------------- mensajes y async ---------------- */
  'tuple-space': {
    es: {
      term: 'Tuplespace (espacio de tuplas)',
      match: ['tuplespace', 'tuple space', 'espacio de tuplas', 'espacios de tuplas'],
      def: 'Una memoria compartida asociativa: los procesos dejan tuplas, como <code>("temp", 21)</code>, y otros las leen o las retiran buscando por contenido, por ejemplo "cualquier tupla que empiece con <code>"temp"</code>". Quien escribe no sabe quién va a leer: se comunican sin direccionarse.',
    },
    en: {
      term: 'Tuple space',
      match: ['tuplespace', 'tuple space'],
      def: 'An associative shared memory: processes put tuples, like <code>("temp", 21)</code>, and others read or take them by matching on content, for example "any tuple that starts with <code>"temp"</code>". The writer doesn\'t know who will read: they communicate without addressing each other.',
    },
    url: WIKI_EN + 'Tuple_space',
  },
  linda: {
    es: {
      term: 'Linda',
      match: ['Linda'],
      def: 'Lenguaje de coordinación de Gelernter y Carriero (1985), el primer tuplespace. Agrega a un lenguaje común unas pocas operaciones: <code>out</code> deja una tupla, <code>in</code> la retira (bloqueándose hasta que haya una que matchee) y <code>rd</code> la lee sin sacarla.',
    },
    en: {
      term: 'Linda',
      match: ['Linda'],
      def: 'A coordination language by Gelernter and Carriero (1985), the first tuple space. It adds a few operations to an ordinary language: <code>out</code> puts a tuple, <code>in</code> takes one out (blocking until one matches) and <code>rd</code> reads one without removing it.',
    },
    url: WIKI_EN + 'Linda_(coordination_language)',
    /* en castellano "linda" es una palabra común */
    sections: ['mensajes'],
  },
  mailbox: {
    es: {
      term: 'Mailbox (buzón)',
      match: ['mailbox', 'buzón', 'buzones'],
      def: 'La cola de mensajes de un actor: los mensajes que le mandan se encolan ahí y el actor los procesa de a uno, así su estado nunca se toca desde dos lugares a la vez.',
    },
    en: {
      term: 'Mailbox',
      match: ['mailbox'],
      def: "An actor's message queue: messages sent to it are queued there and the actor processes them one at a time, so its state is never touched from two places at once.",
    },
    topic: { slug: 'mensajes', title: 'Modelo de actores' },
  },
  backpressure: {
    es: {
      term: 'Backpressure',
      match: ['backpressure', 'back-pressure', 'contrapresión'],
      def: 'Que un consumidor lento frene al productor, en vez de dejar que el trabajo pendiente crezca sin límite. Un canal acotado lo da gratis: si está lleno, <code>send</code> bloquea.',
    },
    en: {
      term: 'Backpressure',
      match: ['backpressure', 'back-pressure'],
      def: 'Letting a slow consumer slow down the producer, instead of letting pending work grow without limit. A bounded channel gives it for free: when it is full, <code>send</code> blocks.',
    },
  },
  future: {
    es: {
      term: 'Future',
      match: ['future'],
      def: 'Un valor que todavía no está: un cómputo asincrónico que avanza solo cuando alguien lo pollea, y en cada poll devuelve <code>Pending</code> o <code>Ready(valor)</code>. Las <code>async fn</code> devuelven futures.',
    },
    en: {
      term: 'Future',
      match: ['future'],
      def: "A value that isn't there yet: an asynchronous computation that only advances when someone polls it, returning <code>Pending</code> or <code>Ready(value)</code> on each poll. An <code>async fn</code> returns a future.",
    },
    topic: { slug: 'async', title: 'Futures' },
    // en otras secciones "future" es la palabra común (y en Ambientes distribuidos, Future(t))
    sections: ['intro', 'mensajes', 'async'],
  },
  executor: {
    es: {
      term: 'Executor',
      match: ['executor'],
      def: 'El que corre las tareas async: pollea los futures que pueden avanzar y, cuando uno devuelve <code>Pending</code>, pasa a otro hasta que el waker avise que ese puede seguir.',
    },
    en: {
      term: 'Executor',
      match: ['executor'],
      def: 'What runs async tasks: it polls the futures that can make progress and, when one returns <code>Pending</code>, moves on to another until the waker says it can continue.',
    },
    topic: { slug: 'async', title: 'Executors' },
  },
  'event-loop': {
    es: {
      term: 'Event loop',
      match: ['event loop'],
      def: 'Un loop que espera eventos (llegó un dato, se puede escribir, venció un timer) y despacha cada uno a la tarea que lo esperaba. Permite atender miles de conexiones con pocos hilos.',
    },
    en: {
      term: 'Event loop',
      match: ['event loop'],
      def: 'A loop that waits for events (data arrived, a socket is writable, a timer fired) and dispatches each one to the task waiting for it. It lets a few threads serve thousands of connections.',
    },
    url: WIKI_EN + 'Event_loop',
  },
  'io-bound': {
    es: {
      term: 'I/O-bound',
      match: ['I/O-bound', 'I/O bound'],
      def: 'Una tarea que pasa la mayor parte del tiempo esperando entrada/salida (red, disco) y no calculando. Es donde async brilla: mientras una espera, el hilo atiende a otras.',
    },
    en: {
      term: 'I/O-bound',
      match: ['I/O-bound', 'I/O bound'],
      def: 'A task that spends most of its time waiting for input/output (network, disk) rather than computing. This is where async shines: while one waits, the thread serves others.',
    },
    topic: { slug: 'async', title: 'El problema de los threads' },
  },
  'cpu-bound': {
    es: {
      term: 'CPU-bound',
      match: ['CPU-bound', 'CPU bound'],
      def: 'Una tarea limitada por el cálculo: usa la CPU todo el tiempo. Async no la acelera (no da más núcleos): conviene repartirla entre hilos, o mandarla a <code>spawn_blocking</code> para no trabar al executor.',
    },
    en: {
      term: 'CPU-bound',
      match: ['CPU-bound', 'CPU bound'],
      def: "A task limited by computation: it uses the CPU the whole time. Async doesn't speed it up (it gives you no extra cores): spread it across threads, or send it to <code>spawn_blocking</code> so it doesn't stall the executor.",
    },
    topic: { slug: 'async', title: 'El problema de los threads' },
  },

  /* ---------------- distribuidos ---------------- */
  socket: {
    es: {
      term: 'Socket',
      match: ['socket'],
      def: 'El extremo de una conexión de red, que el programa usa como si fuera un archivo: escribe y lee bytes. Lo identifican una dirección IP y un puerto.',
    },
    en: {
      term: 'Socket',
      match: ['socket'],
      def: 'One end of a network connection, which the program uses like a file: it writes and reads bytes. It is identified by an IP address and a port.',
    },
    topic: { slug: 'distribuidos', title: 'Sockets' },
  },
  tcp: {
    es: {
      term: 'TCP',
      match: ['TCP'],
      def: 'Protocolo de transporte con conexión: entrega los bytes completos, sin duplicados y en orden, reenviando lo que se pierde. Es el que usa <code>TcpStream</code>.',
    },
    en: {
      term: 'TCP',
      match: ['TCP'],
      def: 'A connection-oriented transport protocol: it delivers the bytes complete, without duplicates and in order, resending whatever gets lost. It is what <code>TcpStream</code> uses.',
    },
    topic: { slug: 'distribuidos', title: 'Sockets' },
  },
  udp: {
    es: {
      term: 'UDP',
      match: ['UDP'],
      def: 'Protocolo de transporte sin conexión: manda datagramas sueltos, sin garantía de que lleguen, de que lleguen una sola vez ni de que lleguen en orden. Es más liviano que TCP.',
    },
    en: {
      term: 'UDP',
      match: ['UDP'],
      def: 'A connectionless transport protocol: it sends standalone datagrams, with no guarantee that they arrive, arrive only once or arrive in order. It is lighter than TCP.',
    },
    topic: { slug: 'distribuidos', title: 'Sockets' },
  },
  'lamport-clock': {
    es: {
      term: 'Reloj de Lamport',
      match: ['reloj de Lamport', 'relojes de Lamport', 'reloj lógico', 'relojes lógicos'],
      def: 'Un contador por proceso que ordena eventos sin relojes físicos: se incrementa en cada evento, viaja en cada mensaje y quien lo recibe se queda con el máximo + 1. Si a pasó antes que b, entonces C(a) &lt; C(b).',
    },
    en: {
      term: 'Lamport clock',
      match: ['Lamport clock', 'logical clock'],
      def: 'A per-process counter that orders events without physical clocks: it is incremented on every event, travels with every message, and the receiver keeps the maximum + 1. If a happened before b, then C(a) &lt; C(b).',
    },
    topic: { slug: 'distribuidos', title: 'Relojes lógicos de Lamport' },
  },
  'leader-election': {
    es: {
      term: 'Elección de líder',
      match: ['elección de líder', 'elección del líder'],
      def: 'Que los procesos de un sistema distribuido se pongan de acuerdo en cuál coordina (por ejemplo, el de mayor id) y vuelvan a elegir si el líder se cae. Algoritmos: anillo y bully.',
    },
    en: {
      term: 'Leader election',
      match: ['leader election'],
      def: 'Getting the processes of a distributed system to agree on which one coordinates (for example, the one with the highest id), and electing again if the leader goes down. Algorithms: ring and bully.',
    },
    topic: { slug: 'distribuidos', title: 'Elección de líder' },
  },
  bully: {
    es: {
      term: 'Algoritmo bully',
      match: ['bully'],
      def: 'Elección de líder en la que gana el proceso de mayor id: quien detecta que el líder se cayó desafía a todos los de id mayor; si ninguno responde se proclama líder, y si alguno responde, ese sigue la elección.',
    },
    en: {
      term: 'Bully algorithm',
      match: ['bully'],
      def: 'Leader election in which the process with the highest id wins: whoever detects that the leader is down challenges every process with a higher id; if none answers it declares itself leader, and if one does, that one carries on the election.',
    },
    topic: { slug: 'distribuidos', title: 'Elección de líder' },
  },
  serializable: {
    es: {
      term: 'Serializable',
      match: ['serializable', 'serializabilidad'],
      def: 'Una ejecución concurrente de transacciones es serializable si su resultado es igual al de alguna ejecución de esas mismas transacciones una detrás de otra. Es el criterio de corrección del control de concurrencia.',
    },
    en: {
      term: 'Serializable',
      match: ['serializable', 'serializability'],
      def: 'A concurrent execution of transactions is serializable if its result equals that of some execution of the same transactions one after another. It is the correctness criterion for concurrency control.',
    },
  },
  'private-workspace': {
    es: {
      term: 'Private workspace',
      match: ['private workspace', 'espacio de trabajo privado'],
      def: 'Una forma de implementar transacciones: la transacción trabaja sobre una copia propia de lo que toca y, solo si hace commit, esa copia reemplaza a la original. Abortar es tirar la copia.',
    },
    en: {
      term: 'Private workspace',
      match: ['private workspace'],
      def: 'A way to implement transactions: the transaction works on its own copy of what it touches and, only if it commits, that copy replaces the original. Aborting means throwing the copy away.',
    },
    topic: { slug: 'distribuidos', title: 'Cómo se implementan las transacciones' },
  },
  '2pl': {
    es: {
      term: 'Two-phase locking (2PL)',
      match: ['two-phase locking', '2PL'],
      def: 'Cada transacción primero solo toma locks (fase de crecimiento) y después solo los suelta (fase de decrecimiento): nunca toma uno después de haber soltado otro. Garantiza que el resultado sea serializable.',
    },
    en: {
      term: 'Two-phase locking (2PL)',
      match: ['two-phase locking', '2PL'],
      def: 'Each transaction first only acquires locks (growing phase) and then only releases them (shrinking phase): it never takes a lock after releasing one. It guarantees a serializable result.',
    },
    topic: { slug: 'distribuidos', title: 'Control de concurrencia I' },
  },
  '2pc': {
    es: {
      term: 'Two-phase commit (2PC)',
      match: ['two-phase commit', '2PC'],
      def: 'Protocolo para que una transacción distribuida haga commit en todos los nodos o en ninguno: el coordinador primero pregunta si todos pueden (fase de votación) y solo si todos dicen que sí manda el commit.',
    },
    en: {
      term: 'Two-phase commit (2PC)',
      match: ['two-phase commit', '2PC'],
      def: 'A protocol so that a distributed transaction commits on every node or on none: the coordinator first asks whether everyone can (voting phase) and only sends the commit if all say yes.',
    },
    topic: { slug: 'distribuidos', title: 'Transacciones distribuidas' },
  },
  'wait-die': {
    es: {
      term: 'Wait-die',
      match: ['wait-die'],
      def: 'Prevención de deadlock con timestamps: si una transacción <strong>más vieja</strong> pide un recurso que tiene una más nueva, espera; si la que pide es <strong>más nueva</strong>, aborta (muere) y reintenta después con su timestamp original.',
    },
    en: {
      term: 'Wait-die',
      match: ['wait-die'],
      def: 'Deadlock prevention with timestamps: if an <strong>older</strong> transaction requests a resource held by a younger one, it waits; if the requester is <strong>younger</strong>, it aborts (dies) and retries later with its original timestamp.',
    },
    topic: { slug: 'distribuidos', title: 'Prevención de deadlocks' },
  },
  'wound-wait': {
    es: {
      term: 'Wound-wait',
      match: ['wound-wait'],
      def: 'Prevención de deadlock con timestamps: si una transacción <strong>más vieja</strong> pide un recurso que tiene una más nueva, la hiere (la hace abortar) y se lo queda; si la que pide es <strong>más nueva</strong>, espera.',
    },
    en: {
      term: 'Wound-wait',
      match: ['wound-wait'],
      def: 'Deadlock prevention with timestamps: if an <strong>older</strong> transaction requests a resource held by a younger one, it wounds it (forces it to abort) and takes the resource; if the requester is <strong>younger</strong>, it waits.',
    },
    topic: { slug: 'distribuidos', title: 'Prevención de deadlocks' },
  },
} satisfies Record<string, Term>;

export type TermId = keyof typeof GLOSSARY;
/** el mismo glosario, visto como `Term` (con los campos opcionales) */
export const TERMS: Record<TermId, Term> = GLOSSARY;

export interface TermMatcher {
  /** encuentra cualquiera de los términos (global: usar con exec y lastIndex) */
  re: RegExp;
  /** el término al que corresponde lo que encontró `re` (grupo 1, sin el plural) */
  idOf(found: string): TermId | undefined;
}

const cache: Partial<Record<Lang, TermMatcher>> = {};

/** una sola regex con todas las formas del idioma, las más largas primero ("marker trait" antes que "trait") */
export function termMatcher(lang: Lang): TermMatcher {
  const hit = cache[lang];
  if (hit) return hit;
  const byForm = new Map<string, TermId>();
  for (const [id, t] of Object.entries(TERMS) as [TermId, Term][]) {
    for (const m of t[lang].match) byForm.set(m.toLowerCase(), id);
  }
  const alts = [...byForm.keys()]
    .sort((a, b) => b.length - a.length)
    .map((f) => f.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&').replace(/\s+/g, '\\s+'));
  const re = new RegExp(`(?<![\\p{L}\\p{N}_-])(${alts.join('|')})(?:e?s)?(?![\\p{L}\\p{N}_-])`, 'giu');
  const matcher: TermMatcher = {
    re,
    idOf: (found) => byForm.get(found.toLowerCase().replace(/\s+/g, ' ')),
  };
  cache[lang] = matcher;
  return matcher;
}
