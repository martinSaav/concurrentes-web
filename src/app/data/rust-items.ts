/**
 * Ítems de Rust que aparecen como <code> en el sitio (temas, widgets, quiz): al pasar el
 * mouse (o con foco / tap) se abre una ventanita con la ruta, qué es, una explicación corta
 * y el link a la documentación oficial.
 *
 * El mismo texto puede ser cosas distintas según dónde aparece: `lock()` es Mutex::lock en
 * locks, pero un `lock()` genérico en la intro; `bind()` es la syscall de C en sockets. Por
 * eso hay alias globales (inequívocos) y alias por alcance (widget o sección), que ganan.
 */
export type RustKind =
  | 'module'
  | 'struct'
  | 'type'
  | 'enum'
  | 'trait'
  | 'fn'
  | 'method'
  | 'macro'
  | 'keyword'
  | 'primitive'
  | 'crate'
  | 'attribute'
  | 'pattern'
  | 'lifetime';

export interface RustItem {
  /** ruta completa, como en la documentación */
  path: string;
  kind: RustKind;
  /** explicación corta (HTML simple) */
  es: string;
  en: string;
  url: string;
}

const STD = 'https://doc.rust-lang.org/std/';
// La doc de std se genera solo para x86_64: las intrínsecas de ARM están en core.
const CORE = 'https://doc.rust-lang.org/core/';
const RAYON = 'https://docs.rs/rayon/latest/rayon/';
const ASYNC_STD = 'https://docs.rs/async-std/latest/async_std/';
const ACTIX = 'https://docs.rs/actix/latest/actix/';
const SEM = 'https://docs.rs/std-semaphore/latest/std_semaphore/';

const neon = (name: string, es: string, en: string): RustItem => ({
  path: 'std::arch::aarch64::' + name,
  kind: 'fn',
  es,
  en,
  url: CORE + 'arch/aarch64/fn.' + name + '.html',
});

export const RUST_ITEMS = {
  /* ---------------------------------------------------------------- hilos */
  'thread-mod': {
    path: 'std::thread',
    kind: 'module',
    es: 'El módulo de los hilos nativos del sistema operativo: crearlos (<code>spawn</code>, <code>scope</code>), esperarlos (<code>JoinHandle</code>), dormirlos y consultar el hilo actual.',
    en: 'The module for native OS threads: creating them (<code>spawn</code>, <code>scope</code>), waiting for them (<code>JoinHandle</code>), putting them to sleep and querying the current thread.',
    url: STD + 'thread/index.html',
  },
  'thread-spawn': {
    path: 'std::thread::spawn',
    kind: 'fn',
    es: "Crea un hilo nuevo que ejecuta la closure y devuelve un <code>JoinHandle</code>. La closure tiene que ser <code>Send + 'static</code>: por eso casi siempre va con <code>move</code>.",
    en: "Starts a new thread running the closure and returns a <code>JoinHandle</code>. The closure must be <code>Send + 'static</code>, which is why it almost always uses <code>move</code>.",
    url: STD + 'thread/fn.spawn.html',
  },
  'join-handle': {
    path: 'std::thread::JoinHandle<T>',
    kind: 'struct',
    es: 'El dueño de un hilo creado con <code>spawn</code>. Con <code>join()</code> esperás a que termine y recuperás su valor; si lo descartás, el hilo queda detached.',
    en: 'The owner of a thread created with <code>spawn</code>. <code>join()</code> waits for it to finish and gets its value back; if you drop it, the thread is detached.',
    url: STD + 'thread/struct.JoinHandle.html',
  },
  'join-handle-join': {
    path: 'std::thread::JoinHandle::join',
    kind: 'method',
    es: 'Bloquea hasta que el hilo termine. Devuelve <code>Ok(valor)</code> con lo que retornó la closure, o <code>Err</code> si el hilo hizo panic.',
    en: 'Blocks until the thread finishes. Returns <code>Ok(value)</code> with what the closure returned, or <code>Err</code> if the thread panicked.',
    url: STD + 'thread/struct.JoinHandle.html#method.join',
  },
  'thread-sleep': {
    path: 'std::thread::sleep',
    kind: 'fn',
    es: 'Duerme el hilo actual al menos el tiempo indicado. En código async bloquea al executor entero: ahí va el <code>sleep</code> async del runtime.',
    en: "Puts the current thread to sleep for at least the given time. In async code it blocks the whole executor: use the runtime's async <code>sleep</code> instead.",
    url: STD + 'thread/fn.sleep.html',
  },
  'kw-move': {
    path: 'move',
    kind: 'keyword',
    es: 'Hace que la closure se lleve el ownership de lo que captura, en vez de tomarlo prestado. Hace falta cuando la closure puede vivir más que la función que la creó, como en un hilo.',
    en: 'Makes a closure take ownership of what it captures instead of borrowing it. Needed when the closure can outlive the function that created it, as with a thread.',
    url: STD + 'keyword.move.html',
  },
  'kw-static': {
    path: 'static',
    kind: 'keyword',
    es: 'Una variable global, con una única dirección durante todo el programa. Si es <code>static mut</code>, leerla o escribirla es <code>unsafe</code>: el compilador no puede evitar los data races.',
    en: "A global variable with a single address for the whole program. If it's <code>static mut</code>, reading or writing it is <code>unsafe</code>: the compiler can't rule out data races.",
    url: STD + 'keyword.static.html',
  },
  'lt-static': {
    path: "'static",
    kind: 'lifetime',
    es: "El lifetime más largo: el valor puede vivir hasta el final del programa (no guarda préstamos de vida corta). <code>thread::spawn</code> lo exige porque el hilo puede durar más que quien lo creó.",
    en: 'The longest lifetime: the value can live until the end of the program (it holds no short-lived borrows). <code>thread::spawn</code> requires it because the thread can outlive its creator.',
    url: 'https://doc.rust-lang.org/rust-by-example/scope/lifetime/static_lifetime.html',
  },
  'kw-unsafe': {
    path: 'unsafe',
    kind: 'keyword',
    es: 'Marca código en el que el programador garantiza lo que el compilador no puede chequear (punteros crudos, <code>static mut</code>…). <code>unsafe impl Send/Sync</code> promete que el tipo es seguro entre hilos.',
    en: "Marks code where the programmer guarantees what the compiler can't check (raw pointers, <code>static mut</code>…). <code>unsafe impl Send/Sync</code> promises the type is thread-safe.",
    url: STD + 'keyword.unsafe.html',
  },
  'kw-async': {
    path: 'async',
    kind: 'keyword',
    es: 'Una <code>async fn</code> no ejecuta su cuerpo al llamarla: devuelve un <code>Future</code> (una máquina de estados) que avanza cuando un executor lo pollea.',
    en: "An <code>async fn</code> doesn't run its body when called: it returns a <code>Future</code> (a state machine) that makes progress when an executor polls it.",
    url: STD + 'keyword.async.html',
  },
  'kw-await': {
    path: 'await',
    kind: 'keyword',
    es: '<code>.await</code> pollea un future: si da <code>Pending</code>, la tarea le cede el control al executor y sigue desde ese punto cuando el future está listo. No bloquea el hilo.',
    en: "<code>.await</code> polls a future: on <code>Pending</code>, the task yields to the executor and resumes from that point once the future is ready. It doesn't block the thread.",
    url: STD + 'keyword.await.html',
  },
  panic: {
    path: 'std::panic!',
    kind: 'macro',
    es: 'Corta el hilo actual con un error irrecuperable. En otro hilo no tira abajo el programa: aparece como <code>Err</code> en el <code>join()</code>, y si tenía un lock tomado, lo envenena.',
    en: "Stops the current thread with an unrecoverable error. In another thread it doesn't bring the program down: it shows up as an <code>Err</code> from <code>join()</code>, and if it held a lock, the lock is poisoned.",
    url: STD + 'macro.panic.html',
  },
  println: {
    path: 'std::println!',
    kind: 'macro',
    es: 'Imprime texto con formato y un salto de línea por la salida estándar. Toma un lock sobre stdout mientras escribe, así que las líneas de distintos hilos no se mezclan a la mitad.',
    en: "Prints formatted text plus a newline to standard output. It locks stdout while writing, so lines from different threads don't get mixed halfway.",
    url: STD + 'macro.println.html',
  },

  /* ---------------------------------------------------------------- resultados y referencias */
  result: {
    path: 'std::result::Result<T, E>',
    kind: 'enum',
    es: 'El tipo de los resultados que pueden fallar: <code>Ok(T)</code> o <code>Err(E)</code>. Rust no tiene excepciones: los errores se devuelven, y el compilador obliga a tratarlos.',
    en: 'The type for results that can fail: <code>Ok(T)</code> or <code>Err(E)</code>. Rust has no exceptions: errors are returned values, and the compiler makes you handle them.',
    url: STD + 'result/enum.Result.html',
  },
  unwrap: {
    path: 'std::result::Result::unwrap',
    kind: 'method',
    es: 'Devuelve el valor de <code>Ok</code>, o hace panic si es <code>Err</code>. Con los locks aparece tanto porque el único error posible es que el lock esté envenenado.',
    en: 'Returns the <code>Ok</code> value, or panics on <code>Err</code>. It shows up so often with locks because the only possible error is a poisoned lock.',
    url: STD + 'result/enum.Result.html#method.unwrap',
  },
  reference: {
    path: '&T / &mut T',
    kind: 'primitive',
    es: 'Referencias: <code>&amp;T</code> es un préstamo compartido (solo lectura) y <code>&amp;mut T</code> uno exclusivo (lectura y escritura). El borrow checker permite muchos <code>&amp;T</code> o un solo <code>&amp;mut T</code>, nunca ambos.',
    en: 'References: <code>&amp;T</code> is a shared (read-only) borrow and <code>&amp;mut T</code> an exclusive (read-write) one. The borrow checker allows many <code>&amp;T</code> or a single <code>&amp;mut T</code>, never both.',
    url: STD + 'primitive.reference.html',
  },

  /* ---------------------------------------------------------------- marker traits */
  send: {
    path: 'std::marker::Send',
    kind: 'trait',
    es: 'Marker trait: el tipo se puede transferir a otro hilo. El compilador lo deriva solo; <code>Rc</code> no es <code>Send</code> porque su contador no es atómico.',
    en: 'Marker trait: the type can be moved to another thread. The compiler derives it automatically; <code>Rc</code> is not <code>Send</code> because its counter is not atomic.',
    url: STD + 'marker/trait.Send.html',
  },
  sync: {
    path: 'std::marker::Sync',
    kind: 'trait',
    es: 'Marker trait: el tipo se puede compartir entre hilos por referencia. <code>T</code> es <code>Sync</code> si <code>&amp;T</code> es <code>Send</code>; <code>RefCell</code> no lo es, <code>Mutex</code> sí.',
    en: 'Marker trait: the type can be shared between threads by reference. <code>T</code> is <code>Sync</code> if <code>&amp;T</code> is <code>Send</code>; <code>RefCell</code> is not, <code>Mutex</code> is.',
    url: STD + 'marker/trait.Sync.html',
  },
  unpin: {
    path: 'std::marker::Unpin',
    kind: 'trait',
    es: 'Marker trait de los tipos que se pueden mover aunque estén detrás de un <code>Pin</code>. Casi todos lo son; los futures que genera <code>async</code> pueden ser <code>!Unpin</code> porque se apuntan a sí mismos.',
    en: 'Marker trait for types that can be moved even behind a <code>Pin</code>. Almost every type is; the futures that <code>async</code> generates can be <code>!Unpin</code> because they point into themselves.',
    url: STD + 'marker/trait.Unpin.html',
  },

  /* ---------------------------------------------------------------- punteros y drop */
  rc: {
    path: 'std::rc::Rc<T>',
    kind: 'struct',
    es: 'Puntero con conteo de referencias para un solo hilo: <code>clone()</code> suma 1 al contador y cada drop resta 1; al llegar a 0 se libera el dato. No es <code>Send</code>.',
    en: 'A reference-counted pointer for a single thread: <code>clone()</code> adds 1 to the count and each drop subtracts 1; at 0 the value is freed. It is not <code>Send</code>.',
    url: STD + 'rc/struct.Rc.html',
  },
  'rc-clone': {
    path: 'std::rc::Rc::clone',
    kind: 'method',
    es: 'No copia el dato: crea otro puntero al mismo valor y suma 1 al contador de referencias.',
    en: 'Does not copy the value: it creates another pointer to the same value and adds 1 to the reference count.',
    url: STD + 'rc/struct.Rc.html#method.clone',
  },
  arc: {
    path: 'std::sync::Arc<T>',
    kind: 'struct',
    es: 'Como <code>Rc</code>, pero con un contador atómico: se puede compartir entre hilos. Solo da acceso de lectura; para mutar se combina con <code>Mutex</code> o <code>RwLock</code>.',
    en: 'Like <code>Rc</code>, but with an atomic counter, so it can be shared between threads. It only gives read access; to mutate, combine it with <code>Mutex</code> or <code>RwLock</code>.',
    url: STD + 'sync/struct.Arc.html',
  },
  'arc-clone': {
    path: 'std::sync::Arc::clone',
    kind: 'method',
    es: 'No copia el dato: crea otro puntero al mismo valor y suma 1 al contador, de forma atómica. Así cada hilo recibe su propio <code>Arc</code>.',
    en: 'Does not copy the value: it creates another pointer to the same value and adds 1 to the count, atomically. This is how each thread gets its own <code>Arc</code>.',
    url: STD + 'sync/struct.Arc.html#method.clone',
  },
  'arc-mutex': {
    path: 'Arc<Mutex<T>>',
    kind: 'pattern',
    es: 'El patrón del estado mutable compartido: <code>Arc</code> deja que varios hilos sean dueños del dato y <code>Mutex</code> asegura que uno solo lo modifique a la vez.',
    en: 'The pattern for shared mutable state: <code>Arc</code> lets several threads own the value and <code>Mutex</code> ensures only one modifies it at a time.',
    url: STD + 'sync/struct.Mutex.html',
  },
  'drop-trait': {
    path: 'std::ops::Drop',
    kind: 'trait',
    es: 'El destructor de Rust: código que corre solo cuando un valor sale de scope. Así se liberan los locks (<code>MutexGuard</code>) y bajan los contadores de <code>Rc</code>/<code>Arc</code>.',
    en: "Rust's destructor: code that runs automatically when a value goes out of scope. It's how locks are released (<code>MutexGuard</code>) and how <code>Rc</code>/<code>Arc</code> counts go down.",
    url: STD + 'ops/trait.Drop.html',
  },
  'drop-fn': {
    path: 'std::mem::drop',
    kind: 'fn',
    es: 'Suelta un valor antes de que termine su scope. Con un guard libera el lock en ese momento; con un <code>Rc</code>/<code>Arc</code> baja el contador.',
    en: 'Drops a value before its scope ends. With a guard it releases the lock right there; with an <code>Rc</code>/<code>Arc</code> it lowers the count.',
    url: STD + 'mem/fn.drop.html',
  },
  refcell: {
    path: 'std::cell::RefCell<T>',
    kind: 'struct',
    es: 'Mutabilidad interior con los préstamos chequeados en tiempo de ejecución (hace panic si se rompe la regla). Es para un solo hilo: no es <code>Sync</code>; entre hilos va <code>Mutex</code>.',
    en: 'Interior mutability with borrows checked at run time (it panics if the rule is broken). Single-threaded only: it is not <code>Sync</code>; across threads, use <code>Mutex</code>.',
    url: STD + 'cell/struct.RefCell.html',
  },
  'write-bytes': {
    path: 'std::ptr::write_bytes',
    kind: 'fn',
    es: 'Escribe el mismo byte en <code>count</code> posiciones a partir de un puntero crudo (como <code>memset</code> en C). Es <code>unsafe</code>: el programador garantiza que esa memoria es válida.',
    en: "Writes the same byte to <code>count</code> positions starting at a raw pointer (like C's <code>memset</code>). It's <code>unsafe</code>: the programmer guarantees the memory is valid.",
    url: STD + 'ptr/fn.write_bytes.html',
  },

  /* ---------------------------------------------------------------- std::sync */
  'sync-mod': {
    path: 'std::sync',
    kind: 'module',
    es: 'Las primitivas de sincronización de la biblioteca estándar: <code>Arc</code>, <code>Mutex</code>, <code>RwLock</code>, <code>Condvar</code>, <code>Barrier</code>, <code>OnceLock</code>, atómicos y canales (<code>mpsc</code>).',
    en: "The standard library's synchronization primitives: <code>Arc</code>, <code>Mutex</code>, <code>RwLock</code>, <code>Condvar</code>, <code>Barrier</code>, <code>OnceLock</code>, atomics and channels (<code>mpsc</code>).",
    url: STD + 'sync/index.html',
  },
  mutex: {
    path: 'std::sync::Mutex<T>',
    kind: 'struct',
    es: 'Lock de exclusión mutua que envuelve al dato: la única forma de tocar la <code>T</code> es <code>lock()</code>. Si un hilo hace panic con el lock tomado, queda envenenado.',
    en: 'A mutual-exclusion lock that wraps the data: the only way to reach the <code>T</code> is <code>lock()</code>. If a thread panics while holding it, the lock becomes poisoned.',
    url: STD + 'sync/struct.Mutex.html',
  },
  'mutex-lock': {
    path: 'std::sync::Mutex::lock',
    kind: 'method',
    es: 'Bloquea hasta conseguir el lock y devuelve un <code>MutexGuard</code>; el lock se libera cuando el guard sale de scope. Devuelve <code>Err</code> si está envenenado.',
    en: 'Blocks until it gets the lock and returns a <code>MutexGuard</code>; the lock is released when the guard goes out of scope. Returns <code>Err</code> if the lock is poisoned.',
    url: STD + 'sync/struct.Mutex.html#method.lock',
  },
  'mutex-try-lock': {
    path: 'std::sync::Mutex::try_lock',
    kind: 'method',
    es: 'Intenta tomar el lock sin bloquear: si está ocupado, devuelve error enseguida. Sirve para romper hold-and-wait: si no conseguís todo, soltás y reintentás.',
    en: "Tries to take the lock without blocking: if it's held, it returns an error right away. Useful to break hold-and-wait: if you can't get everything, release and retry.",
    url: STD + 'sync/struct.Mutex.html#method.try_lock',
  },
  'mutex-guard': {
    path: 'std::sync::MutexGuard',
    kind: 'struct',
    es: 'Lo que devuelve <code>lock()</code>: da acceso al dato (como un <code>&amp;mut T</code>) y libera el lock al hacer drop (RAII). No existe "olvidarse el unlock".',
    en: 'What <code>lock()</code> returns: it gives access to the data (like a <code>&amp;mut T</code>) and releases the lock when dropped (RAII). There is no "forgetting to unlock".',
    url: STD + 'sync/struct.MutexGuard.html',
  },
  rwlock: {
    path: 'std::sync::RwLock<T>',
    kind: 'struct',
    es: 'Lock de lectores-escritor: muchos <code>read()</code> a la vez o un solo <code>write()</code>. Conviene cuando las lecturas son mucho más frecuentes que las escrituras.',
    en: 'A readers-writer lock: many <code>read()</code> at once or a single <code>write()</code>. Worth it when reads are much more frequent than writes.',
    url: STD + 'sync/struct.RwLock.html',
  },
  'rwlock-read': {
    path: 'std::sync::RwLock::read',
    kind: 'method',
    es: 'Toma el lock en modo compartido: pueden leer varios hilos a la vez. Bloquea mientras haya un escritor; devuelve un guard de lectura.',
    en: 'Takes the lock in shared mode: several threads can read at once. Blocks while there is a writer; returns a read guard.',
    url: STD + 'sync/struct.RwLock.html#method.read',
  },
  'rwlock-write': {
    path: 'std::sync::RwLock::write',
    kind: 'method',
    es: 'Toma el lock en modo exclusivo: bloquea hasta que no quede ningún lector ni escritor. Devuelve un guard de escritura.',
    en: 'Takes the lock in exclusive mode: blocks until there are no readers or writers left. Returns a write guard.',
    url: STD + 'sync/struct.RwLock.html#method.write',
  },
  'once-lock': {
    path: 'std::sync::OnceLock<T>',
    kind: 'struct',
    es: 'Una celda que se escribe una sola vez, de forma segura entre hilos. Sirve para inicializar algo global de manera perezosa.',
    en: 'A cell that can be written only once, safely across threads. Useful for lazily initializing something global.',
    url: STD + 'sync/struct.OnceLock.html',
  },
  'atomic-bool': {
    path: 'std::sync::atomic::AtomicBool',
    kind: 'type',
    es: 'Un <code>bool</code> que los hilos pueden leer y modificar sin lock, con operaciones atómicas del hardware. Es otro nombre de <code>Atomic&lt;bool&gt;</code>.',
    en: 'A <code>bool</code> that threads can read and modify without a lock, using atomic hardware operations. Another name for <code>Atomic&lt;bool&gt;</code>.',
    url: STD + 'sync/atomic/type.AtomicBool.html',
  },
  'atomic-usize': {
    path: 'std::sync::atomic::AtomicUsize',
    kind: 'type',
    es: 'Un <code>usize</code> con operaciones atómicas (<code>fetch_add</code>, <code>compare_exchange</code>…): contadores compartidos sin <code>Mutex</code>. Es otro nombre de <code>Atomic&lt;usize&gt;</code>.',
    en: 'A <code>usize</code> with atomic operations (<code>fetch_add</code>, <code>compare_exchange</code>…): shared counters without a <code>Mutex</code>. Another name for <code>Atomic&lt;usize&gt;</code>.',
    url: STD + 'sync/atomic/type.AtomicUsize.html',
  },
  'fetch-add': {
    path: 'std::sync::atomic::AtomicUsize::fetch_add',
    kind: 'method',
    es: 'Suma de forma atómica y devuelve el valor anterior: leer, sumar y escribir es una sola operación, así que no se pierden incrementos.',
    en: 'Adds atomically and returns the previous value: read, add and write are a single operation, so no increments are lost.',
    url: STD + 'sync/atomic/struct.Atomic.html#impl-Atomic%3Cusize%3E',
  },
  ordering: {
    path: 'std::sync::atomic::Ordering',
    kind: 'enum',
    es: 'Cuánto orden de memoria garantiza una operación atómica: <code>Relaxed</code>, <code>Acquire</code>/<code>Release</code> o <code>SeqCst</code> (el más fuerte: un único orden total).',
    en: 'How much memory ordering an atomic operation guarantees: <code>Relaxed</code>, <code>Acquire</code>/<code>Release</code> or <code>SeqCst</code> (the strongest: a single total order).',
    url: STD + 'sync/atomic/enum.Ordering.html',
  },
  barrier: {
    path: 'std::sync::Barrier',
    kind: 'struct',
    es: 'Punto de encuentro para n hilos: se crea con <code>Barrier::new(n)</code> y cada hilo llama a <code>wait()</code>; nadie sigue hasta que llegaron los n.',
    en: 'A meeting point for n threads: create it with <code>Barrier::new(n)</code> and each thread calls <code>wait()</code>; nobody continues until all n have arrived.',
    url: STD + 'sync/struct.Barrier.html',
  },
  'barrier-wait': {
    path: 'std::sync::Barrier::wait',
    kind: 'method',
    es: 'Bloquea hasta que los n hilos llamaron a <code>wait()</code>. Devuelve un <code>BarrierWaitResult</code>; la barrera se puede reusar en la fase siguiente.',
    en: 'Blocks until all n threads have called <code>wait()</code>. Returns a <code>BarrierWaitResult</code>; the barrier can be reused for the next phase.',
    url: STD + 'sync/struct.Barrier.html#method.wait',
  },
  'barrier-result': {
    path: 'std::sync::BarrierWaitResult',
    kind: 'struct',
    es: 'Lo que devuelve <code>Barrier::wait</code>. Su <code>is_leader()</code> es <code>true</code> para exactamente uno de los hilos de cada ronda.',
    en: 'What <code>Barrier::wait</code> returns. Its <code>is_leader()</code> is <code>true</code> for exactly one of the threads in each round.',
    url: STD + 'sync/struct.BarrierWaitResult.html',
  },
  'is-leader': {
    path: 'std::sync::BarrierWaitResult::is_leader',
    kind: 'method',
    es: 'Es <code>true</code> para un solo hilo por ronda de la barrera: sirve para que uno solo haga el trabajo de cierre de la fase.',
    en: '<code>true</code> for exactly one thread per barrier round: useful to have a single thread do the end-of-phase work.',
    url: STD + 'sync/struct.BarrierWaitResult.html#method.is_leader',
  },
  'condvar-wait': {
    path: 'std::sync::Condvar::wait',
    kind: 'method',
    es: 'Recibe el guard del lock, lo suelta y duerme, todo de forma atómica; al despertar vuelve a tomar el lock. Puede despertar sin aviso (spurious wakeup): siempre va dentro de un <code>while</code>.',
    en: "Takes the lock's guard, releases it and sleeps, all atomically; on waking it takes the lock again. It can wake spuriously, so always call it inside a <code>while</code>.",
    url: STD + 'sync/struct.Condvar.html#method.wait',
  },
  'notify-one': {
    path: 'std::sync::Condvar::notify_one',
    kind: 'method',
    es: 'Despierta a uno de los hilos que esperan en la condition variable. Si no hay nadie esperando, el aviso se pierde.',
    en: 'Wakes one of the threads waiting on the condition variable. If nobody is waiting, the notification is lost.',
    url: STD + 'sync/struct.Condvar.html#method.notify_one',
  },
  'notify-all': {
    path: 'std::sync::Condvar::notify_all',
    kind: 'method',
    es: 'Despierta a todos los hilos que esperan; cada uno vuelve a chequear su condición antes de seguir.',
    en: 'Wakes every waiting thread; each one rechecks its condition before going on.',
    url: STD + 'sync/struct.Condvar.html#method.notify_all',
  },

  /* ---------------------------------------------------------------- semáforos (crate) */
  'std-semaphore': {
    path: 'std-semaphore',
    kind: 'crate',
    es: 'Crate con un semáforo contador clásico (<code>acquire</code>/<code>release</code>). La biblioteca estándar de Rust no trae semáforos.',
    en: "A crate with a classic counting semaphore (<code>acquire</code>/<code>release</code>). Rust's standard library has no semaphore.",
    url: SEM,
  },
  semaphore: {
    path: 'std_semaphore::Semaphore',
    kind: 'struct',
    es: 'Semáforo contador: <code>Semaphore::new(n)</code> arranca con n permisos. <code>acquire()</code> toma uno (o bloquea) y <code>release()</code> lo devuelve.',
    en: 'A counting semaphore: <code>Semaphore::new(n)</code> starts with n permits. <code>acquire()</code> takes one (or blocks) and <code>release()</code> gives it back.',
    url: SEM + 'struct.Semaphore.html',
  },
  'sem-acquire': {
    path: 'std_semaphore::Semaphore::acquire',
    kind: 'method',
    es: 'El <code>wait</code> (P) de Dijkstra: si hay permisos, toma uno; si no, bloquea hasta que alguien haga <code>release()</code>.',
    en: "Dijkstra's <code>wait</code> (P): if a permit is available it takes one; otherwise it blocks until someone calls <code>release()</code>.",
    url: SEM + 'struct.Semaphore.html#method.acquire',
  },
  'sem-release': {
    path: 'std_semaphore::Semaphore::release',
    kind: 'method',
    es: 'El <code>signal</code> (V) de Dijkstra: devuelve un permiso y, si había alguien bloqueado, lo despierta. Nunca bloquea.',
    en: "Dijkstra's <code>signal</code> (V): returns a permit and wakes someone if anyone was blocked. It never blocks.",
    url: SEM + 'struct.Semaphore.html#method.release',
  },
  'sem-access': {
    path: 'std_semaphore::Semaphore::access',
    kind: 'method',
    es: 'Hace <code>acquire()</code> y devuelve un guard que hace <code>release()</code> solo al salir de scope (RAII), como un <code>MutexGuard</code>.',
    en: 'Calls <code>acquire()</code> and returns a guard that calls <code>release()</code> automatically when it goes out of scope (RAII), like a <code>MutexGuard</code>.',
    url: SEM + 'struct.Semaphore.html#method.access',
  },

  /* ---------------------------------------------------------------- canales */
  mpsc: {
    path: 'std::sync::mpsc',
    kind: 'module',
    es: 'Canales multiple producer, single consumer: varios <code>Sender</code> (se clonan) y un solo <code>Receiver</code>. <code>channel()</code> es no acotado y <code>sync_channel(n)</code>, acotado.',
    en: 'Multiple-producer, single-consumer channels: several <code>Sender</code>s (they can be cloned) and one <code>Receiver</code>. <code>channel()</code> is unbounded and <code>sync_channel(n)</code> is bounded.',
    url: STD + 'sync/mpsc/index.html',
  },
  sender: {
    path: 'std::sync::mpsc::Sender<T>',
    kind: 'struct',
    es: 'El extremo de envío de un canal. Se clona para tener varios productores; cuando se dropean todos, el canal se cierra y <code>recv()</code>, después de entregar lo que quedaba, devuelve <code>Err</code>.',
    en: 'The sending end of a channel. Clone it to have several producers; once all of them are dropped, the channel closes and <code>recv()</code>, after delivering what was left, returns <code>Err</code>.',
    url: STD + 'sync/mpsc/struct.Sender.html',
  },
  receiver: {
    path: 'std::sync::mpsc::Receiver<T>',
    kind: 'struct',
    es: 'El extremo de recepción: hay uno solo y no se clona. <code>recv()</code> bloquea hasta que llega un mensaje.',
    en: "The receiving end: there is only one and it can't be cloned. <code>recv()</code> blocks until a message arrives.",
    url: STD + 'sync/mpsc/struct.Receiver.html',
  },
  'sender-send': {
    path: 'std::sync::mpsc::Sender::send',
    kind: 'method',
    es: 'Manda un valor por el canal y le transfiere el ownership. Con <code>channel()</code> no bloquea; con <code>sync_channel(n)</code> (un <code>SyncSender</code>) bloquea si el buffer está lleno. Falla si el receptor ya no existe.',
    en: "Sends a value down the channel, transferring ownership. With <code>channel()</code> it doesn't block; with <code>sync_channel(n)</code> (a <code>SyncSender</code>) it blocks while the buffer is full. It fails if the receiver is gone.",
    url: STD + 'sync/mpsc/struct.Sender.html#method.send',
  },
  'receiver-recv': {
    path: 'std::sync::mpsc::Receiver::recv',
    kind: 'method',
    es: 'Bloquea hasta recibir un mensaje. Devuelve <code>Err(RecvError)</code> cuando el canal está vacío y ya se dropearon todos los <code>Sender</code>.',
    en: 'Blocks until a message arrives. Returns <code>Err(RecvError)</code> once the channel is empty and every <code>Sender</code> has been dropped.',
    url: STD + 'sync/mpsc/struct.Receiver.html#method.recv',
  },
  'sync-channel': {
    path: 'std::sync::mpsc::sync_channel',
    kind: 'fn',
    es: 'Crea un canal acotado de capacidad n: <code>send()</code> bloquea mientras el buffer está lleno (backpressure). Con n = 0 es un rendezvous.',
    en: 'Creates a bounded channel with capacity n: <code>send()</code> blocks while the buffer is full (backpressure). With n = 0 it is a rendezvous.',
    url: STD + 'sync/mpsc/fn.sync_channel.html',
  },
  'recv-error': {
    path: 'std::sync::mpsc::RecvError',
    kind: 'struct',
    es: 'El error de <code>recv()</code>: el canal está vacío y no queda ningún <code>Sender</code>, así que nunca va a llegar otro mensaje.',
    en: 'The error from <code>recv()</code>: the channel is empty and no <code>Sender</code> is left, so no message will ever arrive.',
    url: STD + 'sync/mpsc/struct.RecvError.html',
  },

  /* ---------------------------------------------------------------- async */
  future: {
    path: 'std::future::Future',
    kind: 'trait',
    es: 'Un valor que todavía no está. Un executor le llama a <code>poll()</code>, que responde <code>Ready(valor)</code> o <code>Pending</code>. No hace nada hasta que lo polleen.',
    en: "A value that isn't ready yet. An executor calls its <code>poll()</code>, which answers <code>Ready(value)</code> or <code>Pending</code>. It does nothing until polled.",
    url: STD + 'future/trait.Future.html',
  },
  'future-poll': {
    path: 'std::future::Future::poll',
    kind: 'method',
    es: 'Pregunta "¿ya terminaste?" sin bloquear: devuelve <code>Ready(valor)</code> o <code>Pending</code>. Si da <code>Pending</code>, se guarda el waker para avisar cuando valga la pena volver a pollear.',
    en: 'Asks "are you done?" without blocking: returns <code>Ready(value)</code> or <code>Pending</code>. On <code>Pending</code>, it keeps the waker to signal when it\'s worth polling again.',
    url: STD + 'future/trait.Future.html#tymethod.poll',
  },
  'poll-enum': {
    path: 'std::task::Poll<T>',
    kind: 'enum',
    es: 'Lo que devuelve <code>poll()</code>: <code>Ready(T)</code> si el resultado ya está, o <code>Pending</code> si todavía no.',
    en: "What <code>poll()</code> returns: <code>Ready(T)</code> when the result is there, or <code>Pending</code> when it isn't yet.",
    url: STD + 'task/enum.Poll.html',
  },
  pin: {
    path: 'std::pin::Pin<P>',
    kind: 'struct',
    es: 'Un puntero que garantiza que el valor apuntado no se va a mover. Los futures async pueden apuntarse a sí mismos; por eso <code>poll</code> recibe <code>Pin&lt;&amp;mut Self&gt;</code>.',
    en: "A pointer that guarantees the value it points to won't move. Async futures can point into themselves, which is why <code>poll</code> takes <code>Pin&lt;&amp;mut Self&gt;</code>.",
    url: STD + 'pin/struct.Pin.html',
  },
  'mem-swap': {
    path: 'std::mem::swap',
    kind: 'fn',
    es: 'Intercambia dos valores a través de dos <code>&amp;mut</code>. Es el ejemplo de por qué un future fijado no puede entregar un <code>&amp;mut</code>: con él se lo podría mover.',
    en: "Swaps two values through two <code>&amp;mut</code> references. It's the example of why a pinned future can't hand out a <code>&amp;mut</code>: it could be used to move it.",
    url: STD + 'mem/fn.swap.html',
  },
  'async-std': {
    path: 'async-std',
    kind: 'crate',
    es: 'Runtime async con la misma forma que la biblioteca estándar: tareas (<code>task</code>), I/O (<code>io</code>), red (<code>net</code>)… en versión async.',
    en: 'An async runtime shaped like the standard library: tasks (<code>task</code>), I/O (<code>io</code>), networking (<code>net</code>)… in async form.',
    url: ASYNC_STD,
  },
  'task-spawn': {
    path: 'async_std::task::spawn',
    kind: 'fn',
    es: 'Lanza un future como tarea independiente en el pool de hilos del executor y devuelve un handle para esperarla. Las tareas son mucho más livianas que los hilos.',
    en: "Starts a future as an independent task on the executor's thread pool and returns a handle to await it. Tasks are far lighter than threads.",
    url: ASYNC_STD + 'task/fn.spawn.html',
  },
  'spawn-blocking': {
    path: 'async_std::task::spawn_blocking',
    kind: 'fn',
    es: 'Corre código bloqueante o de mucho cálculo en un hilo aparte, para no frenar a las tareas async. Devuelve un handle al que se le puede hacer <code>.await</code>.',
    en: "Runs blocking or CPU-heavy code on a separate thread so it doesn't stall the async tasks. Returns a handle you can <code>.await</code>.",
    url: ASYNC_STD + 'task/fn.spawn_blocking.html',
  },
  'spawn-local': {
    path: 'async_std::task::spawn_local',
    kind: 'fn',
    es: 'Lanza un future en el hilo actual, dentro del executor que ya está corriendo ahí: no hace falta que sea <code>Send</code>.',
    en: "Starts a future on the current thread, inside the executor already running there: it doesn't need to be <code>Send</code>.",
    url: ASYNC_STD + 'task/fn.spawn_local.html',
  },
  'yield-now': {
    path: 'async_std::task::yield_now',
    kind: 'fn',
    es: 'Le cede el control al executor a propósito: la primera vez que se pollea da <code>Pending</code> (y se vuelve a agendar), la siguiente da <code>Ready</code>. Sirve en cálculos largos dentro de una tarea.',
    en: 'Yields to the executor on purpose: the first poll returns <code>Pending</code> (and reschedules itself), the next one <code>Ready</code>. Useful inside long computations in a task.',
    url: ASYNC_STD + 'task/fn.yield_now.html',
  },
  'block-on': {
    path: 'async_std::task::block_on',
    kind: 'fn',
    es: 'El puente entre el mundo sincrónico y el async: bloquea el hilo actual hasta que el future termine, y lo pollea cada vez que su waker avisa. Se usa típicamente en <code>main</code>.',
    en: 'The bridge from synchronous to async code: blocks the current thread until the future finishes, polling it whenever its waker signals. Typically used in <code>main</code>.',
    url: ASYNC_STD + 'task/fn.block_on.html',
  },
  'async-read': {
    path: 'async_std::io::Read',
    kind: 'trait',
    es: 'La versión async del trait <code>Read</code>: sus métodos devuelven futures (<code>read(…).await</code>) en vez de bloquear el hilo.',
    en: 'The async version of the <code>Read</code> trait: its methods return futures (<code>read(…).await</code>) instead of blocking the thread.',
    url: ASYNC_STD + 'io/trait.Read.html',
  },
  'async-write-all': {
    path: 'async_std::io::WriteExt::write_all',
    kind: 'method',
    es: 'La versión async de <code>write_all</code>: escribe todo el buffer, pero mientras la red no acepta más datos el <code>.await</code> da <code>Pending</code> en vez de bloquear el hilo.',
    en: "The async version of <code>write_all</code>: it writes the whole buffer, but while the network can't take more data the <code>.await</code> gives <code>Pending</code> instead of blocking the thread.",
    url: ASYNC_STD + 'io/trait.WriteExt.html#method.write_all',
  },
  'async-read-to-string': {
    path: 'async_std::io::ReadExt::read_to_string',
    kind: 'method',
    es: 'La versión async de <code>read_to_string</code>: lee hasta que el otro lado cierra la conexión, pero mientras no llegan datos el <code>.await</code> da <code>Pending</code> en vez de bloquear el hilo.',
    en: 'The async version of <code>read_to_string</code>: it reads until the other side closes the connection, but while no data arrives the <code>.await</code> gives <code>Pending</code> instead of blocking the thread.',
    url: ASYNC_STD + 'io/trait.ReadExt.html#method.read_to_string',
  },
  'tokio-sleep': {
    path: 'tokio::time::sleep',
    kind: 'fn',
    es: 'El sleep async de tokio: devuelve un future que queda en <code>Pending</code> hasta que pasa el tiempo, sin bloquear el hilo del executor.',
    en: "Tokio's async sleep: returns a future that stays <code>Pending</code> until the time is up, without blocking the executor's thread.",
    url: 'https://docs.rs/tokio/latest/tokio/time/fn.sleep.html',
  },

  /* ---------------------------------------------------------------- red e I/O */
  'tcp-stream': {
    path: 'std::net::TcpStream',
    kind: 'struct',
    es: 'Una conexión TCP entre un socket local y uno remoto. Se lee y escribe con los traits <code>Read</code>/<code>Write</code>; la conexión se cierra al hacer drop.',
    en: "A TCP connection between a local and a remote socket. You read and write through the <code>Read</code>/<code>Write</code> traits; the connection closes when it's dropped.",
    url: STD + 'net/struct.TcpStream.html',
  },
  'tcp-connect': {
    path: 'std::net::TcpStream::connect',
    kind: 'method',
    es: 'Abre una conexión TCP con un servidor remoto: hace el three-way handshake y bloquea hasta que la conexión queda establecida.',
    en: 'Opens a TCP connection to a remote server: it performs the three-way handshake and blocks until the connection is established.',
    url: STD + 'net/struct.TcpStream.html#method.connect',
  },
  'tcp-shutdown': {
    path: 'std::net::TcpStream::shutdown',
    kind: 'method',
    es: 'Cierra la mitad de lectura, la de escritura o las dos, sin esperar al drop del stream.',
    en: 'Shuts down the read half, the write half or both halves of the connection, without waiting for the stream to be dropped.',
    url: STD + 'net/struct.TcpStream.html#method.shutdown',
  },
  'tcp-listener-bind': {
    path: 'std::net::TcpListener::bind',
    kind: 'method',
    es: 'Crea un socket de servidor que escucha en la dirección dada: hace socket, bind y listen en una sola llamada.',
    en: 'Creates a server socket listening on the given address: it does socket, bind and listen in a single call.',
    url: STD + 'net/struct.TcpListener.html#method.bind',
  },
  incoming: {
    path: 'std::net::TcpListener::incoming',
    kind: 'method',
    es: 'Un iterador sin fin de conexiones entrantes: cada vuelta hace <code>accept()</code> y bloquea hasta que llega un cliente.',
    en: 'An endless iterator over incoming connections: each step calls <code>accept()</code> and blocks until a client arrives.',
    url: STD + 'net/struct.TcpListener.html#method.incoming',
  },
  'io-write': {
    path: 'std::io::Write',
    kind: 'trait',
    es: 'El trait de los destinos de bytes (archivos, sockets…): <code>write</code> puede escribir solo una parte; <code>write_all</code> escribe todo y <code>flush</code> vacía los buffers.',
    en: 'The trait for byte sinks (files, sockets…): <code>write</code> may write only part of the data; <code>write_all</code> writes everything and <code>flush</code> empties the buffers.',
    url: STD + 'io/trait.Write.html',
  },
  'write-all': {
    path: 'std::io::Write::write_all',
    kind: 'method',
    es: 'Escribe todo el buffer, llamando a <code>write</code> las veces que haga falta (un solo <code>write</code> puede escribir menos bytes).',
    en: 'Writes the whole buffer, calling <code>write</code> as many times as needed (a single <code>write</code> may write fewer bytes).',
    url: STD + 'io/trait.Write.html#method.write_all',
  },
  flush: {
    path: 'std::io::Write::flush',
    kind: 'method',
    es: 'Asegura que todo lo que quedó en buffers intermedios llegue a destino antes de seguir.',
    en: 'Makes sure everything still sitting in intermediate buffers reaches its destination before going on.',
    url: STD + 'io/trait.Write.html#tymethod.flush',
  },
  'read-to-string': {
    path: 'std::io::Read::read_to_string',
    kind: 'method',
    es: 'Lee hasta el final (EOF) y agrega todo a un <code>String</code>. En un socket, eso es hasta que el otro lado cierra la conexión.',
    en: 'Reads until the end (EOF) and appends everything to a <code>String</code>. On a socket, that means until the other side closes the connection.',
    url: STD + 'io/trait.Read.html#method.read_to_string',
  },

  /* ---------------------------------------------------------------- rayon, SIMD y GPU */
  'par-iter': {
    path: 'rayon::iter::IntoParallelRefIterator::par_iter',
    kind: 'method',
    es: 'La versión paralela de <code>iter()</code>: reparte los elementos entre los hilos del pool de rayon, con work stealing. El resto de la cadena (<code>map</code>, <code>sum</code>…) se escribe igual.',
    en: "The parallel version of <code>iter()</code>: spreads the elements across rayon's thread pool, with work stealing. The rest of the chain (<code>map</code>, <code>sum</code>…) reads the same.",
    url: RAYON + 'iter/trait.IntoParallelRefIterator.html#tymethod.par_iter',
  },
  reduce: {
    path: 'rayon::iter::ParallelIterator::reduce',
    kind: 'method',
    es: 'Combina los resultados en paralelo con una operación asociativa. Recibe el valor identidad (por ejemplo <code>|| 0</code>) porque cada hilo arranca su propia reducción parcial.',
    en: 'Combines the results in parallel with an associative operation. It takes an identity value (e.g. <code>|| 0</code>) because each thread starts its own partial reduction.',
    url: RAYON + 'iter/trait.ParallelIterator.html#method.reduce',
  },
  'reduce-with': {
    path: 'rayon::iter::ParallelIterator::reduce_with',
    kind: 'method',
    es: 'Como <code>reduce</code>, pero sin valor identidad: devuelve un <code>Option</code>, que es <code>None</code> si no había elementos.',
    en: 'Like <code>reduce</code>, but without an identity value: it returns an <code>Option</code>, which is <code>None</code> when there were no elements.',
    url: RAYON + 'iter/trait.ParallelIterator.html#method.reduce_with',
  },
  'rayon-scope': {
    path: 'rayon::scope',
    kind: 'fn',
    es: 'Crea un scope en el que se pueden lanzar tareas que toman prestados datos locales; no retorna hasta que terminen todas. Es fork-join explícito.',
    en: "Creates a scope where you can spawn tasks that borrow local data; it doesn't return until all of them finish. It's explicit fork-join.",
    url: RAYON + 'fn.scope.html',
  },
  'rayon-join': {
    path: 'rayon::join',
    kind: 'fn',
    es: 'Ejecuta dos closures, potencialmente en paralelo, y devuelve los dos resultados. Si no hay hilos libres, corre todo secuencial: expresa el paralelismo, no lo obliga.',
    en: 'Runs two closures, potentially in parallel, and returns both results. With no idle threads it just runs them sequentially: it expresses parallelism without forcing it.',
    url: RAYON + 'fn.join.html',
  },
  'arch-aarch64': {
    path: 'std::arch::aarch64',
    kind: 'module',
    es: 'Los intrínsecos de ARM64, incluidas las instrucciones SIMD de NEON: cada función corresponde a una instrucción del procesador.',
    en: 'The ARM64 intrinsics, including the NEON SIMD instructions: each function maps to a processor instruction.',
    url: CORE + 'arch/aarch64/index.html',
  },
  vld1q_f32: neon('vld1q_f32', 'Carga 4 <code>f32</code> consecutivos de memoria en un registro de 128 bits.', 'Loads 4 consecutive <code>f32</code> values from memory into a 128-bit register.'),
  vld1q_f32_x4: neon('vld1q_f32_x4', 'Carga 16 <code>f32</code> consecutivos en 4 registros de 128 bits de una sola vez.', 'Loads 16 consecutive <code>f32</code> values into four 128-bit registers at once.'),
  vmulq_f32: neon('vmulq_f32', 'Multiplica dos registros de 4 <code>f32</code> carril por carril: 4 multiplicaciones en una instrucción.', 'Multiplies two registers of 4 <code>f32</code> lane by lane: 4 multiplications in one instruction.'),
  vaddvq_f32: neon('vaddvq_f32', 'Suma los 4 carriles de un registro y devuelve un solo <code>f32</code> (suma horizontal).', 'Adds the 4 lanes of a register and returns a single <code>f32</code> (horizontal sum).'),
  vst1_u8: neon('vst1_u8', 'Guarda en memoria los 8 bytes (<code>u8</code>) de un registro de 64 bits.', 'Stores the 8 bytes (<code>u8</code>) of a 64-bit register to memory.'),
  wgpu: {
    path: 'wgpu',
    kind: 'crate',
    es: 'API de gráficos y cómputo en GPU, portable entre Vulkan, Metal, Direct3D 12 y WebGPU. Los compute shaders se escriben en WGSL.',
    en: 'A portable API for GPU graphics and compute over Vulkan, Metal, Direct3D 12 and WebGPU. Compute shaders are written in WGSL.',
    url: 'https://docs.rs/wgpu/latest/wgpu/',
  },
  'dispatch-workgroups': {
    path: 'wgpu::ComputePass::dispatch_workgroups',
    kind: 'method',
    es: 'Lanza el compute shader sobre una grilla de x × y × z workgroups; cada workgroup corre tantos hilos como diga <code>@workgroup_size</code>.',
    en: 'Launches the compute shader over an x × y × z grid of workgroups; each workgroup runs as many threads as <code>@workgroup_size</code> says.',
    url: 'https://docs.rs/wgpu/latest/wgpu/struct.ComputePass.html#method.dispatch_workgroups',
  },

  /* ---------------------------------------------------------------- actix */
  'actix-main': {
    path: '#[actix::main]',
    kind: 'attribute',
    es: 'Convierte <code>main</code> en una función async: arranca el <code>System</code> de actix y su event loop antes de correr el cuerpo.',
    en: 'Turns <code>main</code> into an async function: it starts the actix <code>System</code> and its event loop before running the body.',
    url: ACTIX + 'attr.main.html',
  },
  actor: {
    path: 'actix::Actor',
    kind: 'trait',
    es: 'El trait que convierte una estructura en actor: define su tipo de contexto y los hooks del ciclo de vida (<code>started</code>, <code>stopping</code>, <code>stopped</code>).',
    en: 'The trait that turns a struct into an actor: it sets its context type and the lifecycle hooks (<code>started</code>, <code>stopping</code>, <code>stopped</code>).',
    url: ACTIX + 'trait.Actor.html',
  },
  'actor-start': {
    path: 'actix::Actor::start',
    kind: 'method',
    es: 'Arranca el actor en el <code>Arbiter</code> actual y devuelve su <code>Addr</code>, la dirección para mandarle mensajes.',
    en: 'Starts the actor on the current <code>Arbiter</code> and returns its <code>Addr</code>, the address used to send it messages.',
    url: ACTIX + 'trait.Actor.html#method.start',
  },
  'actor-started': {
    path: 'actix::Actor::started',
    kind: 'method',
    es: 'Hook que corre una sola vez, cuando el actor arranca y antes de procesar mensajes. Recibe el contexto, por ejemplo para programar tareas.',
    en: 'A hook that runs once, when the actor starts and before it processes any message. It receives the context, e.g. to schedule work.',
    url: ACTIX + 'trait.Actor.html#method.started',
  },
  'start-in-arbiter': {
    path: 'actix::Actor::start_in_arbiter',
    kind: 'method',
    es: 'Arranca el actor en otro <code>Arbiter</code> (otro hilo, con su propio event loop) y devuelve su <code>Addr</code>.',
    en: 'Starts the actor on another <code>Arbiter</code> (another thread, with its own event loop) and returns its <code>Addr</code>.',
    url: ACTIX + 'trait.Actor.html#method.start_in_arbiter',
  },
  message: {
    path: 'actix::Message',
    kind: 'trait',
    es: 'Marca un tipo como mensaje y fija qué devuelve su handler (<code>type Result</code>).',
    en: 'Marks a type as a message and sets what its handler returns (<code>type Result</code>).',
    url: ACTIX + 'trait.Message.html',
  },
  handler: {
    path: 'actix::Handler<M>',
    kind: 'trait',
    es: 'Define cómo procesa un actor los mensajes de tipo <code>M</code>. Los mensajes se atienden de a uno, así que el estado del actor no necesita locks.',
    en: "Defines how an actor processes messages of type <code>M</code>. Messages are handled one at a time, so the actor's state needs no locks.",
    url: ACTIX + 'trait.Handler.html',
  },
  context: {
    path: 'actix::Context<A>',
    kind: 'struct',
    es: 'El contexto de un actor asincrónico: su mailbox y su ciclo de vida dentro del event loop de un <code>Arbiter</code>. Desde ahí se lo puede frenar o programarle tareas.',
    en: "The context of an async actor: its mailbox and lifecycle within an <code>Arbiter</code>'s event loop. From it you can stop the actor or schedule work.",
    url: ACTIX + 'struct.Context.html',
  },
  'sync-context': {
    path: 'actix::sync::SyncContext<A>',
    kind: 'struct',
    es: 'El contexto de los actores que corren en un <code>SyncArbiter</code>: cada uno en su propio hilo, para trabajo bloqueante o de cálculo.',
    en: 'The context for actors that run on a <code>SyncArbiter</code>: each on its own thread, for blocking or CPU-bound work.',
    url: ACTIX + 'sync/struct.SyncContext.html',
  },
  arbiter: {
    path: 'actix::Arbiter',
    kind: 'struct',
    es: 'Un hilo con su propio event loop, donde corren actores. <code>Arbiter::new()</code> crea otro; el principal lo crea el <code>System</code>.',
    en: 'A thread with its own event loop, where actors run. <code>Arbiter::new()</code> creates another one; the main one is created by the <code>System</code>.',
    url: ACTIX + 'struct.Arbiter.html',
  },
  'sync-arbiter': {
    path: 'actix::sync::SyncArbiter',
    kind: 'struct',
    es: 'Arranca n hilos con una instancia del actor en cada uno, que comparten un mismo mailbox. Sirve para trabajo bloqueante sin frenar el event loop.',
    en: 'Starts n threads, each with an instance of the actor, sharing a single mailbox. For blocking work without stalling the event loop.',
    url: ACTIX + 'sync/struct.SyncArbiter.html',
  },
  system: {
    path: 'actix::System',
    kind: 'struct',
    es: 'El runtime de actix: crea el <code>Arbiter</code> principal y corre hasta que alguien lo frena.',
    en: "Actix's runtime: it creates the main <code>Arbiter</code> and runs until something stops it.",
    url: ACTIX + 'struct.System.html',
  },
  'addr-do-send': {
    path: 'actix::Addr::do_send',
    kind: 'method',
    es: 'Manda el mensaje sin esperar respuesta y sin mirar si la casilla está llena (fire-and-forget).',
    en: 'Sends the message without waiting for a response and ignoring mailbox capacity (fire-and-forget).',
    url: ACTIX + 'struct.Addr.html#method.do_send',
  },
  'addr-send': {
    path: 'actix::Addr::send',
    kind: 'method',
    es: 'Manda el mensaje y devuelve un future con la respuesta del handler; con <code>.await</code> se la espera sin bloquear el hilo.',
    en: "Sends the message and returns a future with the handler's response; <code>.await</code> waits for it without blocking the thread.",
    url: ACTIX + 'struct.Addr.html#method.send',
  },
  'addr-try-send': {
    path: 'actix::Addr::try_send',
    kind: 'method',
    es: 'Intenta mandar el mensaje ya mismo: falla con <code>SendError</code> si la casilla está llena o el actor ya no existe.',
    en: 'Tries to send the message right away: fails with <code>SendError</code> if the mailbox is full or the actor is gone.',
    url: ACTIX + 'struct.Addr.html#method.try_send',
  },
  'actix-send-error': {
    path: 'actix::prelude::SendError<T>',
    kind: 'enum',
    es: 'El error de <code>try_send</code>: <code>Full</code> si la casilla está llena o <code>Closed</code> si el actor ya no existe. Devuelve el mensaje.',
    en: 'The error from <code>try_send</code>: <code>Full</code> when the mailbox is full or <code>Closed</code> when the actor is gone. It hands the message back.',
    url: ACTIX + 'prelude/enum.SendError.html',
  },
  'ctx-stop': {
    path: 'actix::ActorContext::stop',
    kind: 'method',
    es: 'Pide frenar al actor: deja de procesar mensajes y pasa por <code>stopping</code> y <code>stopped</code>.',
    en: 'Asks the actor to stop: it stops processing messages and goes through <code>stopping</code> and <code>stopped</code>.',
    url: ACTIX + 'trait.ActorContext.html#tymethod.stop',
  },
} satisfies Record<string, RustItem>;

export type RustItemId = keyof typeof RUST_ITEMS;

/** textos que son siempre el mismo ítem, aparezcan donde aparezcan */
const GLOBAL: Record<string, RustItemId> = {
  'std::thread': 'thread-mod',
  'thread::spawn': 'thread-spawn',
  JoinHandle: 'join-handle',
  'handle.join()': 'join-handle-join',
  'std::thread::sleep': 'thread-sleep',
  'thread::sleep': 'thread-sleep',
  move: 'kw-move',
  'static mut': 'kw-static',
  "'static": 'lt-static',
  unsafe: 'kw-unsafe',
  'unsafe impl Send/Sync': 'kw-unsafe',
  async: 'kw-async',
  'async fn': 'kw-async',
  await: 'kw-await',
  '.await': 'kw-await',
  'panic!': 'panic',
  'println!': 'println',
  Result: 'result',
  Err: 'result',
  '.unwrap()': 'unwrap',
  '&T': 'reference',
  '&mut T': 'reference',
  '&mut': 'reference',
  Send: 'send',
  Sync: 'sync',
  Unpin: 'unpin',
  '!Unpin': 'unpin',
  Rc: 'rc',
  'Rc<T>': 'rc',
  'Rc<Vec<i32>>': 'rc',
  'Rc::clone(&data)': 'rc-clone',
  'Rc::clone(&dato)': 'rc-clone',
  Arc: 'arc',
  'Arc<T>': 'arc',
  'Arc::clone(&data)': 'arc-clone',
  'Arc::clone(&dato)': 'arc-clone',
  'Arc<Mutex<T>>': 'arc-mutex',
  'Arc<Mutex>': 'arc-mutex',
  Drop: 'drop-trait',
  RefCell: 'refcell',
  'ptr::write_bytes': 'write-bytes',
  'std::sync': 'sync-mod',
  Mutex: 'mutex',
  'Mutex<T>': 'mutex',
  try_lock: 'mutex-try-lock',
  MutexGuard: 'mutex-guard',
  RwLock: 'rwlock',
  'RwLock<T>': 'rwlock',
  OnceLock: 'once-lock',
  AtomicBool: 'atomic-bool',
  AtomicUsize: 'atomic-usize',
  'AtomicUsize::fetch_add': 'fetch-add',
  'fetch_add(1, Ordering::SeqCst)': 'fetch-add',
  fetch_add: 'fetch-add',
  Ordering: 'ordering',
  SeqCst: 'ordering',
  'Barrier::new(n)': 'barrier',
  BarrierWaitResult: 'barrier-result',
  'is_leader()': 'is-leader',
  'wait(guard)': 'condvar-wait',
  'notify_one()': 'notify-one',
  'notify_all()': 'notify-all',
  notify_all: 'notify-all',
  'std-semaphore': 'std-semaphore',
  'Semaphore::new(5)': 'semaphore',
  'sem.acquire()': 'sem-acquire',
  'sem.release()': 'sem-release',
  'sem.access()': 'sem-access',
  'std::sync::mpsc': 'mpsc',
  Sender: 'sender',
  Receiver: 'receiver',
  'send(dato)': 'sender-send',
  'send(data)': 'sender-send',
  'rx.recv()': 'receiver-recv',
  'sync_channel(N)': 'sync-channel',
  'Err(RecvError)': 'recv-error',
  Future: 'future',
  Ready: 'poll-enum',
  Pending: 'poll-enum',
  'Ready(output)': 'poll-enum',
  'Ready(())': 'poll-enum',
  Pin: 'pin',
  'Pin<&mut Self>': 'pin',
  'mem::swap': 'mem-swap',
  'async-std': 'async-std',
  'task::spawn(future)': 'task-spawn',
  'task::spawn_blocking(closure)': 'spawn-blocking',
  'task::spawn_local(future)': 'spawn-local',
  'task::yield_now().await': 'yield-now',
  block_on: 'block-on',
  'block_on(future)': 'block-on',
  'block_on(cheapo_request("example.com", 80, "/"))': 'block-on',
  'tokio::time::sleep(...).await': 'tokio-sleep',
  TcpStream: 'tcp-stream',
  'TcpListener::bind': 'tcp-listener-bind',
  'for stream in listener.incoming()': 'incoming',
  'shutdown()': 'tcp-shutdown',
  write_all: 'write-all',
  'flush()': 'flush',
  read_to_string: 'read-to-string',
  'par_iter()': 'par-iter',
  'reduce()': 'reduce',
  'reduce_with()': 'reduce-with',
  'rayon::scope': 'rayon-scope',
  'join(a,b)': 'rayon-join',
  'std::arch::aarch64': 'arch-aarch64',
  vld1q_f32: 'vld1q_f32',
  vld1q_f32_x4: 'vld1q_f32_x4',
  vmulq_f32: 'vmulq_f32',
  vaddvq_f32: 'vaddvq_f32',
  vst1_u8: 'vst1_u8',
  wgpu: 'wgpu',
  '#[actix::main]': 'actix-main',
  Actor: 'actor',
  'started(&mut self, ctx)': 'actor-started',
  'Actor::start_in_arbiter(&arbiter.handle(), …)': 'start-in-arbiter',
  Message: 'message',
  'Handler<M>': 'handler',
  'Context<A>': 'context',
  SyncContext: 'sync-context',
  'Arbiter::new()': 'arbiter',
  'SyncArbiter::start(n, || MiActor)': 'sync-arbiter',
  'SyncArbiter::start(n, || MyActor)': 'sync-arbiter',
  'System::new()': 'system',
  'addr.do_send(msg)': 'addr-do-send',
  'addr.send(msg)': 'addr-send',
  'addr.try_send(msg)': 'addr-try-send',
  'Result<(), SendError>': 'actix-send-error',
  'ctx.stop()': 'ctx-stop',
};

/**
 * Alias que dependen de dónde aparece el texto: el nombre del widget (`condvar` por
 * app-condvar-detail) o el slug de la sección. Ganan sobre los globales.
 */
const SCOPED: Record<string, Record<string, RustItemId>> = {
  intro: { spawn: 'thread-spawn', 'join()': 'join-handle-join' },
  estado: {
    'lock()': 'mutex-lock',
    'read()': 'rwlock-read',
    'write()': 'rwlock-write',
    read: 'rwlock-read',
    write: 'rwlock-write',
    'clone()': 'arc-clone',
    'drop()': 'drop-fn',
    'recv()': 'receiver-recv',
  },
  sincro: { 'wait()': 'barrier-wait' },
  condvar: { 'wait()': 'condvar-wait' },
  mensajes: { 'send()': 'sender-send', 'recv()': 'receiver-recv', '.start()': 'actor-start' },
  async: { spawn: 'task-spawn', 'poll()': 'future-poll', poll: 'future-poll', Read: 'async-read', connect: 'tcp-connect' },
  // el widget de los polls usa los de async-std, con .await; en el resto del tema son los bloqueantes
  poll: { write_all: 'async-write-all', read_to_string: 'async-read-to-string' },
  // en el widget de sockets los read()/write() sin más son las syscalls de C; `write` suelto es el de Rust
  sockets: { write: 'io-write' },
};

/** formas con partes variables (nombres de semáforos y tareas, capacidad del canal, tamaño de la grilla) */
const PATTERNS: { scope: string; re: RegExp; id: RustItemId }[] = [
  { scope: 'sincro', re: /^\w+\.acquire\(\)$/, id: 'sem-acquire' },
  { scope: 'sincro', re: /^\w+\.release\(\)(;\s*\w+\.release\(\))?$/, id: 'sem-release' },
  { scope: 'mensajes', re: /^sync_channel\(\w+\)$/, id: 'sync-channel' },
  { scope: 'async', re: /^poll\(\w+\)$/, id: 'future-poll' },
  { scope: 'gpu', re: /^dispatch_workgroups\(.*\)$/, id: 'dispatch-workgroups' },
];

/**
 * El ítem de Rust que corresponde a un texto de <code>, o null si no es uno (syscalls de
 * C, pseudocódigo, nombres de archivo…). `scopes` va del más específico al más general.
 */
export function resolveRustItem(text: string, scopes: string[]): RustItem | null {
  const s = text.trim();
  for (const scope of scopes) {
    const id = SCOPED[scope]?.[s] ?? PATTERNS.find((p) => p.scope === scope && p.re.test(s))?.id;
    if (id) return RUST_ITEMS[id];
  }
  const id = GLOBAL[s];
  return id ? RUST_ITEMS[id] : null;
}
