import type { Section } from './content';
import { Final, FinalesText, WORKED, answerWith, finalesTopics, part, parts, sub, topicLink as L } from './finales-kit';
import { finalesDiagrams } from './finales-diagrams';

/*
 * Finales resueltos: los finales de 2C 2024 a 2C 2026 del apunte que circula entre
 * estudiantes, con las respuestas corregidas contra el contenido de la materia.
 *
 * Las respuestas se escriben una sola vez en el banco (A) y se reusan en todos los
 * finales que toman lo mismo. Cada pedazo lleva los temas del resumen que lo explican;
 * `ans` los junta en un solo pie. La versión en inglés (en/finales.ts) tiene la misma
 * forma: mismos finales, mismos ejercicios, en el mismo orden.
 */

const ans = answerWith('📖 En el resumen:');

/** los diagramas (SVG), con los rótulos en este idioma */
const DG = finalesDiagrams('es');

/** temas del resumen a los que linkean las respuestas */
const R = {
  correcto: L('estado', 0, '¿Qué significa "correcto"?'),
  race: L('estado', 1, 'Race condition'),
  sc: L('estado', 2, 'Sección crítica y propiedades'),
  sem: L('sincro', 0, 'Semáforos'),
  prodcons: L('sincro', 1, 'Productor-consumidor'),
  condvar: L('sincro', 3, 'Condition variables'),
  monitor: L('sincro', 4, 'Monitores'),
  coffman: L('sincro', 6, 'Deadlock y Coffman'),
  modelos: L('intro', 2, 'Los modelos de concurrencia'),
  fj: L('forkjoin', 0, 'El modelo fork-join'),
  ws: L('forkjoin', 1, 'Work stealing'),
  petri: L('petri', 0, 'Redes de Petri (con simulador)'),
  grafo: L('petri', 1, 'Grafo de alcance'),
  inhib: L('petri', 2, 'Modelos de la práctica: arco inhibidor'),
  carga: L('finales', WORKED.carga, 'Ejercicio resuelto: estación de carga'),
  mensajes: L('mensajes', 0, 'Clasificación de la comunicación'),
  mpsc: L('mensajes', 1, 'Channels'),
  actores: L('mensajes', 3, 'Modelo de actores'),
  actix: L('mensajes', 4, 'Actix'),
  asyncT: L('async', 0, 'Async vs threads'),
  executor: L('async', 4, 'Executors'),
  largos: L('async', 5, 'Cómputos largos'),
  dist: L('distribuidos', 3, 'Qué cambia al distribuir'),
  sockets: L('distribuidos', 4, 'Sockets y modelo OSI'),
  lamport: L('distribuidos', 5, 'Relojes de Lamport'),
  em: L('distribuidos', 6, 'Exclusión mutua distribuida'),
  ricart: L('distribuidos', 7, 'Ricart-Agrawala'),
  eleccion: L('distribuidos', 8, 'Elección de líder'),
  acid: L('distribuidos', 9, 'Transacciones: ACID'),
  impl: L('distribuidos', 10, 'Private workspace y write-ahead log'),
  twopl: L('distribuidos', 11, '2PL'),
  occ: L('distribuidos', 12, 'Optimista y timestamps'),
  elegir: L('distribuidos', 13, 'Cuál elegir'),
  twopc: L('distribuidos', 14, 'Commit en dos fases'),
  pasajes: L('finales', WORKED.pasajes, 'Ejercicio resuelto: pasajes'),
  dl: L('distribuidos', 15, 'Deadlock distribuido'),
  waitdie: L('distribuidos', 16, 'Wait-die y wound-wait'),
  entidades: L('distribuidos', 0, 'Entidades y comportamiento'),
  axiomas: L('distribuidos', 1, 'Axiomas, restricciones y complejidad'),
  eventos: L('distribuidos', 2, 'Tiempo, eventos y conocimiento'),
};

/* ================================================================ */
/* Banco de respuestas                                              */
/* ================================================================ */

const A = {
  /* ---------- Sección crítica y corrección ---------- */
  scDef: part(
    `<p>N procesos ejecutan cada uno un <strong>loop infinito</strong>. Una parte de ese código accede a un recurso compartido: es la <strong>sección crítica</strong> (SC). El problema es diseñar un <strong>preprotocolo</strong> (lo que se ejecuta para entrar) y un <strong>postprotocolo</strong> (lo que se ejecuta al salir) que garanticen que el recurso se use de forma ordenada, sin race conditions.</p>
<p><strong>Programa modelo:</strong></p>
<span class="rust">loop
    non-critical section
    pre-protocol
    critical section
    post-protocol
end loop</span>
<p><strong>Supuestos del modelo:</strong></p>
<ul>
<li>La SC <strong>progresa</strong>: un proceso que entra, eventualmente sale.</li>
<li>La sección no crítica <strong>no</strong> requiere progreso: el proceso puede terminar ahí o quedarse en un loop, sin afectar a los demás.</li>
<li>No se supone nada sobre la velocidad relativa de los procesos: el protocolo tiene que funcionar con <strong>cualquier intercalado</strong>.</li>
<li>Las variables del protocolo solo se usan en el pre y el postprotocolo.</li>
</ul>
<p><strong>Especificaciones de corrección</strong> (las tres propiedades):</p>
<ul>
<li><strong>Exclusión mutua</strong>: nunca hay dos procesos ejecutando su SC a la vez. <em>(safety)</em></li>
<li><strong>Ausencia de deadlock</strong>: si varios procesos intentan entrar, alguno lo logra. <em>(safety)</em></li>
<li><strong>Ausencia de starvation</strong>: si un proceso intenta entrar, eventualmente lo logra. <em>(liveness)</em></li>
</ul>
<span class="warn">La materia clasifica la ausencia de deadlock como <strong>safety</strong>: un deadlock ocurre en un instante concreto (el estado en que todos quedaron esperándose). La starvation es de <strong>liveness</strong>: solo se ve en una ejecución infinita.</span>`,
    R.sc,
    R.correcto,
  ),

  scImportancia: part(
    `<p>Los criterios de corrección son la <strong>especificación</strong> del protocolo: sin ellos, "funciona" no significa nada. Importan porque:</p>
<ul>
<li><strong>Testear no alcanza.</strong> Un programa concurrente es no determinístico: el mismo código produce intercalados distintos en cada corrida y un bug puede aparecer en uno de cada millón. Que mil corridas salgan bien no prueba nada; hay que <strong>razonar sobre todos los intercalados</strong>, y para eso hay que saber qué probar.</li>
<li><strong>Dicen qué demostrar y cómo.</strong> Una propiedad de safety se prueba con un <strong>invariante</strong> que vale en todos los estados (por ejemplo <span class="formula">#procesos en SC ≤ 1</span>, o <span class="formula">S.V ≥ 0</span> en un semáforo) y se refuta con un contraejemplo finito. Una de liveness obliga a razonar sobre ejecuciones infinitas.</li>
<li><strong>Hacen falta las dos familias.</strong> Un programa que no deja entrar a nadie cumple la exclusión mutua trivialmente: es la liveness la que exige que el sistema avance. Y uno que deja entrar siempre a los mismos avanza, pero mata de hambre a otro.</li>
<li><strong>Permiten comparar soluciones.</strong> Dos protocolos que "andan" se distinguen por las propiedades que garantizan: un lock simple da exclusión mutua y ausencia de deadlock pero puede tener starvation; uno con cola FIFO también la evita.</li>
</ul>`,
    R.correcto,
    R.sc,
  ),

  safetyLiveness: part(
    `<p>Las propiedades de corrección de un programa concurrente son de dos tipos:</p>
<ul>
<li><strong>Safety</strong> ("nunca pasa nada malo"): tiene que valer <strong>en todos los estados</strong> de todas las ejecuciones. Si se viola, se puede señalar el <strong>instante concreto</strong> en que se rompió: un prefijo finito de la ejecución alcanza como contraejemplo.
<ul>
<li><strong>Exclusión mutua</strong>: nunca hay dos procesos a la vez en la sección crítica.</li>
<li><strong>Ausencia de deadlock</strong>: nunca se llega a un estado en que los procesos quedan esperándose entre sí para siempre.</li>
</ul></li>
<li><strong>Liveness</strong> ("eventualmente pasa algo bueno"): garantiza que el sistema <strong>progresa</strong>. Solo se viola en una ejecución <strong>infinita</strong>: nunca se puede decir "acá se rompió", solo "nunca pasó".
<ul>
<li><strong>Ausencia de starvation</strong>: si un proceso quiere entrar, eventualmente entra.</li>
<li><strong>Fairness</strong> (equidad): si una instrucción está siempre habilitada, eventualmente se ejecuta; ningún proceso queda postergado indefinidamente.</li>
</ul></li>
</ul>
<span class="tip">Hacen falta las dos: un programa que no hace nada cumple todas las de safety. Es la liveness la que obliga a avanzar.</span>`,
    R.correcto,
    R.sc,
  ),

  problemas: part(
    `<div class="tablewrap"><table>
<tr><th></th><th>Qué es</th><th>Qué rompe</th><th>Cómo se evita</th></tr>
<tr><td><strong>Busy waiting</strong></td><td>Esperar dando vueltas en un loop que pregunta una y otra vez por una condición (espera activa).</td><td>No es un error de corrección sino de <strong>eficiencia</strong>: quema CPU que podría usar el proceso al que se espera. Solo tiene sentido para esperas muy cortas (spinlock).</td><td>Bloquear al proceso: semáforos, condition variables, monitores.</td></tr>
<tr><td><strong>Race condition</strong></td><td>Varios procesos acceden a estado compartido sin sincronizar y el resultado depende del intercalado (dos <code>x = x + 1</code> que pierden una suma).</td><td>La <strong>exclusión mutua</strong> (safety): datos corruptos, bugs intermitentes.</td><td>Proteger la sección crítica (mutex, semáforo, atómicos) o no compartir (mensajes).</td></tr>
<tr><td><strong>Deadlock</strong></td><td>Un conjunto de procesos en el que cada uno espera un recurso que tiene otro del conjunto.</td><td>La <strong>ausencia de deadlock</strong> (safety): esos procesos no avanzan nunca más.</td><td>Romper una condición de Coffman (orden global de locks), prevenir (wait-die, wound-wait) o detectar y abortar.</td></tr>
<tr><td><strong>Starvation</strong></td><td>Un proceso queda postergado para siempre aunque el sistema en conjunto avanza.</td><td>La <strong>ausencia de starvation</strong> (liveness) y la fairness.</td><td>Colas FIFO, prioridad por antigüedad, espera acotada.</td></tr>
</table></div>
<p><strong>Comparación:</strong></p>
<ul>
<li>La <strong>race condition</strong> aparece por <em>falta</em> de sincronización; el <strong>deadlock</strong> y la <strong>starvation</strong>, por sincronización <em>mal usada</em>.</li>
<li>En un deadlock <strong>nadie del grupo avanza</strong> y los procesos están bloqueados (no gastan CPU); en la starvation <strong>el sistema avanza</strong> pero uno no.</li>
<li>Un deadlock se puede <strong>señalar en un instante</strong> (todos esperando a todos); la starvation solo se ve en una ejecución infinita.</li>
<li>El busy waiting no rompe ninguna propiedad por sí solo, pero en un solo núcleo con prioridades fijas puede trabar todo: el que espera activamente no deja correr al que tiene que liberar el recurso.</li>
</ul>`,
    R.correcto,
    R.race,
    R.coffman,
  ),

  /* ---------- Semáforos y monitores ---------- */
  sem: part(
    `<p>Un <strong>semáforo</strong> (Dijkstra) es un tipo de dato con dos campos:</p>
<ul>
<li><strong>V</strong>: un contador entero <strong>no negativo</strong>, inicializado en k ≥ 0 (la cantidad de recursos).</li>
<li><strong>L</strong>: un <strong>conjunto</strong> de procesos bloqueados, inicialmente vacío.</li>
</ul>
<p>Y dos operaciones <strong>atómicas</strong> (lo garantiza el sistema operativo):</p>
<span class="rust">wait(S):     // p(S): ask for a resource
    if S.V &gt; 0
        S.V := S.V - 1
    else
        S.L := S.L ∪ {p}
        p.state := blocked

signal(S):   // v(S): give a resource back
    if S.L = ∅
        S.V := S.V + 1
    else
        let q ∈ S.L (any)
        S.L := S.L - {q}
        q.state := ready</span>
<ul>
<li>El proceso bloqueado <strong>no consume CPU</strong> (no hay busy waiting): queda en L hasta que un signal lo despierte.</li>
<li>Cuando signal despierta a q, <strong>no incrementa V</strong>: el recurso pasa directo de mano.</li>
<li>signal despierta a un proceso <strong>arbitrario</strong>: con L como conjunto puede haber starvation; si L es una cola FIFO (semáforo "fuerte"), no.</li>
</ul>
<p><strong>Invariantes</strong> (valen siempre y sirven para demostrar propiedades):</p>
<ul>
<li><span class="formula">S.V ≥ 0</span></li>
<li><span class="formula">S.V = k + #signal(S) − #wait(S)</span>, contando los wait completados.</li>
</ul>
<p><strong>Tipos:</strong> el <strong>binario</strong> solo toma 0 o 1 (inicializado en 1 sirve como mutex, aunque no tiene dueño: cualquiera puede hacer signal); el <strong>general</strong> o contador, inicializado en N, limita a N usuarios simultáneos. Inicializado en 0 sirve para ordenar: B hace wait y queda esperando hasta que A haga signal.</p>
<p><strong>Ejemplo, exclusión mutua:</strong> con <code>S.V = 1</code>, cada proceso hace <code>wait(S); SC; signal(S)</code>. Por el invariante, <span class="formula">#procesos en SC = 1 − S.V ≤ 1</span>.</p>
<p>En Rust (crate <code>std-semaphore</code>): <code>Semaphore::new(k)</code>, <code>acquire()</code> es wait, <code>release()</code> es signal y <code>access()</code> devuelve una guarda RAII que hace el signal al salir del scope.</p>`,
    R.sem,
  ),

  semUso: part(
    `<p><strong>Pool de conexiones a una base de datos.</strong> Un servidor atiende cientos de pedidos concurrentes, pero la base acepta <strong>10 conexiones</strong> a la vez. Con un semáforo inicializado en 10:</p>
<span class="rust">connections := Semaphore(10)

handle(request):
    wait(connections)      // if 10 are in use, block
    c := take a free connection from the pool
    query(c)
    return c to the pool
    signal(connections)    // wake up one that was waiting</span>
<p><strong>Por qué un semáforo:</strong> el problema es exactamente <strong>contar recursos idénticos</strong>. Un mutex deja pasar de a uno (desperdicia 9 conexiones); un monitor funcionaría, pero armando a mano lo que el semáforo ya trae (un contador y una cola de espera). Los que esperan quedan bloqueados sin busy waiting, y el invariante <span class="formula">en uso = 10 − V ≤ 10</span> garantiza que nunca se pasa el límite.</p>
<p>Ojo: el semáforo cuenta conexiones pero no protege la estructura del pool; "tomar una conexión libre" necesita su propio mutex. Otros casos típicos: un estacionamiento con N lugares, limitar descargas simultáneas, el productor-consumidor con buffer acotado.</p>`,
    R.sem,
    R.monitor,
  ),

  monitorQue: part(
    `<p>Un <strong>monitor</strong> es una construcción de alto nivel que <strong>encapsula</strong> el estado compartido junto con su sincronización. Tiene:</p>
<ul>
<li><strong>Variables internas</strong>, accesibles solo desde adentro.</li>
<li><strong>Procedimientos</strong> (su interfaz pública) que operan sobre esas variables. Se ejecutan en <strong>exclusión mutua automática</strong>: a lo sumo un proceso está activo dentro del monitor.</li>
<li><strong>Variables de condición</strong> para esperar a que algo sea cierto, cada una con una cola FIFO de procesos bloqueados:
<ul>
<li><code>waitC(cond)</code>: bloquea al proceso <strong>siempre</strong>, lo pone al final de la cola de <code>cond</code> y libera el monitor.</li>
<li><code>signalC(cond)</code>: despierta al primero de la cola; si la cola está vacía, <strong>no hace nada</strong>.</li>
<li><code>emptyC(cond)</code>: dice si la cola está vacía.</li>
</ul></li>
<li>Una rutina de <strong>inicialización</strong> de las variables.</li>
</ul>
<p>En Rust no hay monitores en el lenguaje: se arman con un <code>Mutex</code> que protege el estado y una o más <code>Condvar</code>.</p>`,
    R.monitor,
    R.condvar,
  ),

  monitorVsSem: part(
    `<p><strong>Similitudes:</strong> los dos resuelven exclusión mutua y sincronización por condición; los dos <strong>bloquean</strong> al que espera, sin busy waiting; sus operaciones son atómicas; y tienen el <strong>mismo poder expresivo</strong> (se puede implementar uno con el otro).</p>
<div class="tablewrap"><table>
<tr><th>Semáforo</th><th>Monitor</th></tr>
<tr><td><code>wait</code> puede bloquear o no (depende de V)</td><td><code>waitC</code> <strong>siempre</strong> bloquea</td></tr>
<tr><td><code>signal</code> siempre tiene efecto: si nadie espera, incrementa V</td><td><code>signalC</code> sin nadie esperando <strong>se pierde</strong>: la condición no guarda valor</td></tr>
<tr><td><code>signal</code> despierta a un proceso <strong>arbitrario</strong></td><td><code>signalC</code> despierta al <strong>primero de la cola</strong> (FIFO)</td></tr>
<tr><td>El despertado puede seguir enseguida</td><td>El despertado espera a que el que hizo signalC <strong>deje el monitor</strong></td></tr>
<tr><td>La exclusión mutua la arma el programador, con wait y signal repartidos por el código</td><td>La exclusión mutua es <strong>automática</strong> y todo queda encapsulado en un lugar</td></tr>
</table></div>`,
    R.monitor,
  ),

  monitorBuffer: part(
    `<p><strong>El buffer acotado con varios productores y consumidores.</strong> Hay dos condiciones distintas sobre el mismo estado (lleno, vacío) y además hace falta exclusión mutua sobre el buffer:</p>
<span class="rust">monitor Buffer
  buf: queue of N slots
  notFull, notEmpty: condition

  operation append(d)
    while buf full: waitC(notFull)
    add d to buf
    signalC(notEmpty)

  operation take()
    while buf empty: waitC(notEmpty)
    d := remove from buf
    signalC(notFull)
    return d</span>
<p><strong>Justificación:</strong> con semáforos hacen falta tres (notFull = N, notEmpty = 0, mutex = 1) y cada productor y consumidor tiene que hacer los wait <strong>en el orden correcto</strong>: si hace <code>wait(mutex)</code> antes de <code>wait(notFull)</code> con el buffer lleno, se bloquea con el mutex tomado y nadie puede consumir: deadlock. Con el monitor esa lógica vive en un solo lugar y quien lo usa solo llama <code>append</code> y <code>take</code>: no puede equivocar el orden ni olvidarse de liberar la exclusión mutua.</p>`,
    R.monitor,
    R.prodcons,
  ),

  /* ---------- Fork-join ---------- */
  fjCond: part(
    `<p>Para aplicar fork-join, el problema tiene que cumplir:</p>
<ul>
<li>Se puede <strong>partir en subtareas</strong>.</li>
<li>Los resultados de las subtareas se pueden <strong>unir</strong> para obtener el total.</li>
<li>Se puede resolver <strong>recursivamente</strong> (divide &amp; conquer).</li>
<li>Cada subtarea es <strong>independiente</strong>: tiene todos sus datos antes de empezar y no necesita nada de otras tareas mientras corre.</li>
</ul>
<p>Además conviene que cada subtarea tenga bastante más trabajo que el costo de partir y juntar; si no, el overhead se come la ganancia.</p>`,
    R.fj,
  ),

  forkjoin: part(
    `${sub('Fork-join')}
<p>Modelo de <strong>paralelismo de datos</strong>: una tarea se <strong>divide</strong> (fork) en subtareas que se resuelven en paralelo, y sus resultados se <strong>combinan</strong> (join) para obtener el resultado total. Se aplica recursivamente: el grafo de ejecución es un árbol. Ejemplos: mergesort (cada mitad en un hilo; el merge es el join) o contar palabras de un archivo por pedazos y sumar los conteos.</p>
<p>Ventaja: las subtareas son independientes, así que <strong>no necesitan sincronizarse entre sí</strong> (el único punto de sincronización es el join) y el resultado es <strong>determinístico</strong>. Desventajas: solo sirve para problemas que se parten así; el join espera a la subtarea más lenta; partir y juntar tiene costo.</p>
${sub('Work stealing')}
<p>Algoritmo de <strong>scheduling</strong> que reparte las subtareas entre los threads del pool:</p>
<ul>
<li>Cada thread tiene su propia <strong>deque</strong> (cola de dos extremos).</li>
<li>Las subtareas que crea las pone <strong>al final</strong> de su deque, y toma trabajo <strong>del final</strong> (LIFO).</li>
<li>Si su deque está vacía, <strong>roba</strong> del <strong>principio</strong> de la deque de otro thread elegido al azar.</li>
</ul>
${sub('¿Por qué no una única cola de tareas?')}
<ul>
<li><strong>Contención:</strong> con una cola compartida, todos los threads la lockean en cada push y cada pop; se vuelve un cuello de botella y pasan más tiempo esperando el lock que trabajando. Con una deque por thread, cada uno trabaja sobre la suya y solo se sincroniza al robar.</li>
<li><strong>Casi no se pisan:</strong> el dueño saca por el final y el ladrón por el principio; solo compiten cuando queda un elemento, y eso se resuelve con una operación atómica (CAS).</li>
<li><strong>Localidad de caché:</strong> el dueño sigue con las subtareas que acaba de crear, cuyos datos están en la caché de su núcleo.</li>
<li><strong>Se roba poco y grande:</strong> al principio de la deque están las tareas más viejas, que en divide &amp; conquer son las más grandes; el ladrón se lleva mucho trabajo y tarda en volver a robar.</li>
<li><strong>Balanceo dinámico:</strong> frente a un reparto fijo en N partes, el que termina antes ayuda al que está atrasado.</li>
</ul>`,
    R.fj,
    R.ws,
  ),

  /* ---------- Modelos ---------- */
  modelos: part(
    `<div class="tablewrap"><table>
<tr><th>Modelo</th><th>Cómo funciona</th><th>Ventajas</th><th>Desventajas</th><th>Casos de uso</th></tr>
<tr><td><strong>Estado mutable compartido</strong> (exclusión mutua)</td><td>Los threads leen y escriben la misma memoria, protegida con locks, semáforos o atómicos.</td><td>Acceso directo y rápido a los datos, sin copiarlos; natural en una sola máquina.</td><td>Race conditions, deadlocks, starvation; difícil de razonar y de testear; los locks serializan y limitan la escala.</td><td>Una caché o un contador compartido; una estructura que muchos threads consultan (con <code>RwLock</code> si casi todo es lectura).</td></tr>
<tr><td><strong>Fork-join</strong></td><td>Se parte el trabajo en subtareas independientes que corren en paralelo y se juntan los resultados.</td><td>Sin races ni sincronización entre subtareas; determinístico; speedup casi lineal; work stealing balancea la carga.</td><td>Solo para problemas que se parten en tareas independientes; el join espera a la más lenta.</td><td>Procesamiento de datos en lote: ordenar, procesar miles de imágenes, MapReduce (Rayon).</td></tr>
<tr><td><strong>Pasaje de mensajes</strong> (channels)</td><td>No se comparte memoria: los threads se mandan datos por canales, que transfieren el ownership.</td><td>Sin races sobre los datos (cada dato tiene un solo dueño); desacopla productores y consumidores; se extiende a distribuido (sockets).</td><td>Mover o copiar datos tiene costo; deadlock si dos esperan recibir del otro; el estado global queda repartido.</td><td>Pipelines por etapas (leer → parsear → procesar), productor-consumidor, workers que reciben trabajos.</td></tr>
<tr><td><strong>Actores</strong></td><td>Cada actor tiene estado privado y una casilla de mensajes; procesa un mensaje a la vez y solo se comunica por mensajes asincrónicos.</td><td>Sin locks (el mailbox serializa); escala y se distribuye; tolerancia a fallas con supervisión.</td><td>Difícil de depurar; no hay orden global; overhead de mensajería; un handler que bloquea traba a su Arbiter.</td><td>Muchas entidades independientes con estado propio: chats, juegos en red, sistemas de pedidos.</td></tr>
</table></div>
<p><strong>Para elegir:</strong> si el problema se parte en pedazos independientes, fork-join; si hay etapas o productores y consumidores, mensajes; si hay muchas entidades con estado propio que conversan (quizás en varias máquinas), actores; el estado compartido queda para estructuras chicas y muy consultadas, donde copiar sería caro.</p>`,
    R.modelos,
    R.fj,
    R.mensajes,
    R.actores,
  ),

  /* ---------- Async ---------- */
  asyncQue: part(
    `<p>Un modelo de concurrencia en el que muchas <strong>tareas</strong> livianas se reparten <strong>pocos threads</strong> del sistema operativo. Una función <code>async</code> devuelve un <strong>future</strong>: una máquina de estados que avanza cada vez que el <strong>executor</strong> le hace <code>poll</code>. Cuando la tarea tiene que esperar E/S (red, disco, un timer) hace <code>.await</code>: en lugar de bloquear el thread, <strong>cede el control</strong> y el executor corre otra tarea. Cuando el evento llega, un <code>Waker</code> avisa y la tarea vuelve a la cola de listas.</p>
<ul>
<li>Es <strong>multitarea cooperativa</strong>: solo se cambia de tarea en un <code>.await</code>; nadie la desaloja.</li>
<li>Rust no trae runtime: se usa uno como <strong>Tokio</strong>. Los futures son perezosos: no hacen nada hasta que alguien les hace poll.</li>
<li>Apunta a la <strong>concurrencia</strong> (muchas cosas esperando a la vez), no al paralelismo de cómputo.</li>
</ul>`,
    R.asyncT,
    R.executor,
  ),

  asyncVsThreads: part(
    `<div class="tablewrap"><table>
<tr><th></th><th>Async (tareas)</th><th>Threads del SO</th></tr>
<tr><td>Quién planifica</td><td>El executor, en espacio de usuario</td><td>El sistema operativo</td></tr>
<tr><td>Cambio de tarea</td><td><strong>Cooperativo</strong>: solo en un <code>.await</code></td><td><strong>Preemptivo</strong>: el SO desaloja en cualquier momento</td></tr>
<tr><td>Costo de cada uno</td><td>La máquina de estados: bytes o pocos KB</td><td>Un stack propio (MB reservados) y estructuras en el kernel</td></tr>
<tr><td>Cambio de contexto</td><td>Barato, no pasa por el kernel</td><td>Caro: registros, stack, modo kernel</td></tr>
<tr><td>Escala a</td><td>Cientos de miles de tareas</td><td>Miles de threads</td></tr>
<tr><td>Si uno bloquea</td><td>Una llamada bloqueante o un cálculo largo <strong>congela al executor</strong> y a todas sus tareas</td><td>Se bloquea solo ese thread</td></tr>
<tr><td>Paralelismo de CPU</td><td>No aporta</td><td>Sí: un thread por núcleo</td></tr>
<tr><td>Complejidad</td><td>Futures, <code>Pin</code>, <code>'static</code>, funciones async por todos lados, un runtime</td><td>Código secuencial por thread, pero hay que sincronizar el estado compartido</td></tr>
</table></div>
<p><strong>Async:</strong> escala a muchísimas conexiones con poca memoria y cambios de contexto baratos; pero si una tarea no llega a un <code>.await</code> traba a las demás, no sirve para trabajo de CPU y es más difícil de programar y depurar.</p>
<p><strong>Threads:</strong> paralelismo real; el SO garantiza que todos avanzan aunque uno bloquee; código directo. Pero cada thread pesa (memoria, creación, cambio de contexto), así que no escalan a decenas de miles, y comparten estado que hay que proteger.</p>`,
    R.asyncT,
  ),

  asyncUsos: part(
    `<ul>
<li><strong>Async: un servidor web o una API</strong> con miles de conexiones simultáneas, donde cada pedido pasa casi todo el tiempo <strong>esperando E/S</strong> (la base, otro servicio, la red). Con un thread por conexión se agotan la memoria y el scheduler; con tareas, unos pocos threads atienden a todas mientras esperan.</li>
<li><strong>Threads: procesamiento intensivo de CPU</strong>, como comprimir video, procesar imágenes o un cálculo numérico. Lo que limita es el procesador, no la espera: un thread por núcleo usa todos los núcleos en paralelo (por ejemplo con Rayon). Con async no se ganaría nada y encima se trabaría el executor.</li>
</ul>
<p>Se combinan: en un servidor async, el cómputo pesado se manda a un pool aparte (<code>spawn_blocking</code>) para no congelar al executor.</p>`,
    R.asyncT,
    R.largos,
  ),

  /* ---------- Actores ---------- */
  actoresMotivacion: part(
    `<p>Programar con estado compartido y locks escala mal: race conditions si falta un lock, deadlocks si se toman en distinto orden, locks que no componen, hilos que pasan más tiempo esperando que trabajando, y nada de eso sirve entre máquinas distintas, donde no hay memoria compartida. El <strong>modelo de actores</strong> elimina el estado compartido: cada actor es dueño exclusivo de su estado y la única forma de interactuar es <strong>mandarle mensajes</strong>. Como un actor procesa <strong>un mensaje a la vez</strong>, su estado no necesita locks. Y como todo pasa por mensajes a una dirección, da lo mismo si el otro actor está en el mismo thread, en otro núcleo o en otra máquina (transparencia de ubicación). Suma <strong>tolerancia a fallas</strong>: si un actor falla, su supervisor lo reinicia ("let it crash").</p>`,
    R.actores,
  ),

  actoresCaract: part(
    `<ul>
<li><strong>Estado privado</strong>: nadie más lo lee ni lo escribe.</li>
<li><strong>Dirección</strong>: el "nombre" del actor; para mandarle un mensaje hay que conocerla.</li>
<li><strong>Casilla de mensajes</strong> (mailbox): los mensajes que llegan se encolan (FIFO) y se procesan <strong>de a uno</strong>. Eso es un mutex implícito: dos mensajes nunca modifican el estado a la vez.</li>
<li><strong>Comportamiento</strong>: cómo reacciona a cada tipo de mensaje (en Actix, un <code>Handler</code> por tipo de mensaje).</li>
<li><strong>Comunicación asincrónica</strong> con mensajes <strong>inmutables</strong>: enviar no bloquea al emisor y el receptor no puede modificar lo que el emisor mandó.</li>
<li>Ante cada mensaje, un actor solo puede: <strong>enviar mensajes</strong> a actores cuya dirección conoce, <strong>crear actores</strong> nuevos (sus hijos, de los que es supervisor) y <strong>cambiar su estado</strong>, es decir, definir cómo va a tratar el próximo mensaje.</li>
<li>Son <strong>livianos</strong>: se pueden tener miles, a diferencia de los threads.</li>
</ul>`,
    R.actores,
  ),

  arbiter: part(
    `<p>En Actix, un <strong>Arbiter</strong> es <strong>un thread del sistema operativo con su propio event loop</strong> (un executor de futures). Los actores no tienen un thread cada uno: <strong>viven dentro de un Arbiter</strong>, que ejecuta sus handlers y sus tareas asincrónicas (futures, timers, entrega de mensajes).</p>
<ul>
<li>Al arrancar el sistema se crea el <strong>System Arbiter</strong>; un <code>.start()</code> común pone al actor en el Arbiter desde el que se lo llama (en el <code>main</code>, el System Arbiter).</li>
<li><code>Arbiter::new()</code> crea otro thread con su event loop, para repartir actores entre núcleos.</li>
<li><code>SyncArbiter::start(n, …)</code> crea un pool de n threads para actores sincrónicos, pensados para trabajo bloqueante o de CPU.</li>
</ul>
<p><strong>Para qué se usa:</strong> para decidir <strong>en qué thread corre cada actor</strong>. Los actores de un mismo Arbiter son concurrentes pero no paralelos; para usar varios núcleos se reparten en varios Arbiters. Como el event loop es cooperativo, un handler que bloquea traba a todos los actores de ese Arbiter.</p>`,
    R.actix,
  ),

  contexto: part(
    `<p>Cada actor corre dentro de un <strong>contexto</strong> (<code>Context&lt;A&gt;</code>), que Actix le pasa a cada handler y a los métodos del ciclo de vida. Es el <strong>entorno de ejecución</strong> del actor: administra su mailbox y su estado de vida. A través de <code>ctx</code> el actor puede:</p>
<ul>
<li>Obtener su propia dirección (<code>ctx.address()</code>) para pasársela a otros.</li>
<li>Detenerse (<code>ctx.stop()</code>).</li>
<li>Programar tareas y timers: <code>ctx.run_later</code>, <code>ctx.run_interval</code>, <code>ctx.spawn</code> (por ejemplo, un timeout).</li>
<li>Configurar la capacidad de su mailbox.</li>
</ul>`,
    R.actix,
  ),

  cicloVida: part(
    `<div class="tablewrap"><table>
<tr><th>Estado</th><th>Qué pasa</th></tr>
<tr><td><strong>Started</strong></td><td>El actor se acaba de iniciar (con <code>.start()</code>, dentro de un Arbiter). Se llama <code>started(&amp;mut self, ctx)</code>, donde se puede inicializar algo, por ejemplo programar un timer. Desde acá el contexto está disponible.</td></tr>
<tr><td><strong>Running</strong></td><td>El estado normal: procesa los mensajes de su mailbox, de a uno. Puede quedarse acá indefinidamente.</td></tr>
<tr><td><strong>Stopping</strong></td><td>Se llamó a <code>ctx.stop()</code>, o ningún otro actor tiene su dirección, o su contexto se quedó sin nada que hacer. Se llama <code>stopping()</code>, que puede devolver <code>Running::Continue</code> para evitar la detención.</td></tr>
<tr><td><strong>Stopped</strong></td><td>No procesa más mensajes. Se llama <code>stopped()</code> y el actor se libera.</td></tr>
</table></div>
<p>Para crear uno: un struct, <code>impl Actor</code>, un tipo de mensaje con <code>impl Message</code>, un <code>impl Handler&lt;Msg&gt;</code> y arrancarlo con <code>.start()</code>, que devuelve su dirección.</p>`,
    R.actix,
  ),

  /* ---------- Petri ---------- */
  petriDef: part(
    `<p>Una <strong>red de Petri</strong> es una herramienta matemática y gráfica para <strong>modelar y verificar</strong> sistemas concurrentes y distribuidos. Es un grafo dirigido <strong>bipartito</strong>: los <strong>lugares</strong> (círculos) son estados o condiciones, las <strong>transiciones</strong> (barras) son eventos, y los <strong>arcos</strong> siempre unen un lugar con una transición o viceversa. Los <strong>tokens</strong> en los lugares forman el <strong>marcado</strong> <span class="formula">M : P → ℕ₀</span>, que es el estado del sistema. Una transición está <strong>habilitada</strong> si sus lugares de entrada tienen tokens suficientes; al <strong>dispararse</strong>, de forma atómica, consume de las entradas y produce en las salidas. Si hay varias habilitadas, cualquiera puede dispararse: así se modela el no determinismo.</p>
<ul>
<li><strong>Red ordinaria</strong>: <span class="formula">PN = (T, P, A)</span>, con todos los arcos de <strong>peso 1</strong>: cada disparo consume un token de cada lugar de entrada y produce uno en cada lugar de salida.</li>
<li><strong>Red general</strong>: <span class="formula">PN = (T, P, A, W, M₀)</span>, con una función de <strong>pesos</strong> <span class="formula">W : A → ℕ</span>. La transición está habilitada si <span class="formula">M(p) ≥ W(p,t)</span> en cada entrada, y el disparo mueve tantos tokens como dice el peso.</li>
</ul>
<p><strong>La diferencia</strong> son los pesos: la general permite consumir o producir varios tokens en un solo disparo atómico (por ejemplo, "el camión repone 3 bicis" o "el escritor toma los k lugares de lectura"). Una red ordinaria no puede tomar varios tokens de un lugar en un solo evento.</p>`,
    R.petri,
  ),

  petriIO: part(
    `<p>Las funciones de entrada y salida son otra forma de describir los arcos: a cada transición se le asocian sus lugares, y la red se escribe <span class="formula">PN = (P, T, I, O)</span>.</p>
<ul>
<li><strong>Función de entrada</strong> <span class="formula">I : T → P<sup>∞</sup></span>: <code>I(t)</code> son los lugares de entrada de t, los que tienen un arco hacia t. Son sus <strong>precondiciones</strong>.</li>
<li><strong>Función de salida</strong> <span class="formula">O : T → P<sup>∞</sup></span>: <code>O(t)</code> son los lugares de salida de t. Son sus <strong>postcondiciones</strong>.</li>
<li>En una red ordinaria son conjuntos; en una general son <strong>multiconjuntos</strong>, y la multiplicidad <span class="formula">#(p, I(t))</span> es el peso del arco.</li>
</ul>
<p>Con ellas se define el <strong>disparo</strong>: t está habilitada si <span class="formula">M(p) ≥ #(p, I(t))</span> para todo p, y al dispararse <span class="formula">M'(p) = M(p) − #(p, I(t)) + #(p, O(t))</span>. Ejemplo, en la red cliente-servidor: <span class="formula">I(t2) = {p1}</span>, <span class="formula">O(t2) = {p2, p4}</span>; <span class="formula">I(t3) = {p2, p5}</span>, <span class="formula">O(t3) = {p3}</span>.</p>`,
    R.petri,
  ),

  grafo: part(
    `<p>El <strong>grafo de alcance</strong> de una red es un grafo dirigido cuyos <strong>nodos son los marcados alcanzables</strong> desde M₀ y cuyos <strong>arcos son disparos</strong>: hay un arco M → M' con etiqueta t si disparar t en M lleva a M'. Se construye con un recorrido (BFS) desde M₀, disparando en cada marcado nuevo todas las transiciones habilitadas.</p>
<p>Sirve para <strong>verificar</strong> la red recorriendo todos sus estados posibles:</p>
<ul>
<li><strong>Alcanzabilidad</strong>: ¿se puede llegar a un estado prohibido, como dos procesos en la SC?</li>
<li><strong>Deadlock</strong>: un marcado sin arcos de salida es un estado muerto.</li>
<li><strong>Acotamiento</strong>: si ningún lugar pasa de k tokens, la red es k-acotada (segura si k = 1). Si no es acotada, el grafo es infinito y se usa el árbol de cobertura.</li>
<li><strong>Vivacidad</strong> y <strong>reversibilidad</strong>: si toda transición puede volver a dispararse y si siempre se puede volver a M₀.</li>
</ul>
<p><strong>Ejemplo: exclusión mutua entre A y B</strong> (preset "Mutex" del simulador). Marcados <span class="formula">(P0 A afuera, P1 B afuera, P2 lock libre, P3 A en la SC, P4 B en la SC)</span>; T0 A entra, T2 A sale, T1 B entra, T3 B sale.</p>
${DG.grafoMutex}
<p>Hay solo <strong>3 marcados</strong>. Ninguno tiene P3 y P4 marcados a la vez: <strong>la exclusión mutua está demostrada</strong>. Ninguno es muerto: <strong>no hay deadlock</strong>. Lo que el grafo no garantiza es la equidad: en M0 están habilitadas T0 y T1, y nada impide elegir siempre T0 (starvation de B).</p>`,
    R.grafo,
  ),

  prodCons: part(
    `<p>Un productor y un consumidor comparten un buffer de <strong>N</strong> lugares. Es la red del preset <strong>"Prod-Cons acotado"</strong> del simulador, que la dibuja (con N = 3).</p>
<div class="tablewrap"><table>
<tr><th>Lugar</th><th>Significado</th><th>M₀</th></tr>
<tr><td><code>p1</code></td><td>Productor listo para producir</td><td>1</td></tr>
<tr><td><code>p2</code></td><td>Productor con un ítem producido, listo para depositarlo</td><td>0</td></tr>
<tr><td><code>p5</code></td><td>Ítems en el buffer</td><td>0</td></tr>
<tr><td><code>p6</code></td><td>Lugares libres en el buffer</td><td>N</td></tr>
<tr><td><code>p3</code></td><td>Consumidor listo para retirar</td><td>1</td></tr>
<tr><td><code>p4</code></td><td>Consumidor con un ítem retirado, listo para consumirlo</td><td>0</td></tr>
</table></div>
${DG.prodCons}
<ul>
<li><code>t2</code> (depositar) necesita un token en <code>p6</code>: con el buffer lleno (p6 = 0) el productor se bloquea.</li>
<li><code>t3</code> (retirar) necesita un token en <code>p5</code>: con el buffer vacío (p5 = 0) el consumidor se bloquea.</li>
<li>Invariante: <span class="formula">M(p5) + M(p6) = N</span> en todo marcado alcanzable, así que el buffer nunca tiene más de N ítems. Es una red ordinaria, acotada y viva.</li>
</ul>
<p>Para varios productores o consumidores alcanza con poner más tokens en <code>p1</code> o <code>p3</code>.</p>`,
    R.petri,
    R.prodcons,
  ),

  cliSrv: part(
    `<p>La red del preset <strong>"Cliente-Servidor"</strong> del simulador. El cliente y el servidor son dos ciclos que se comunican por dos lugares que hacen de canal: uno para el pedido y otro para la respuesta.</p>
<div class="tablewrap"><table>
<tr><th>Lugar</th><th>Significado</th><th>M₀</th></tr>
<tr><td><code>p1</code></td><td>Cliente listo para hacer un pedido</td><td>1</td></tr>
<tr><td><code>p2</code></td><td>Cliente esperando la respuesta</td><td>0</td></tr>
<tr><td><code>p3</code></td><td>Cliente con la respuesta recibida</td><td>0</td></tr>
<tr><td><code>p4</code></td><td>Pedido en viaje hacia el servidor (canal de ida)</td><td>0</td></tr>
<tr><td><code>p5</code></td><td>Respuesta en viaje hacia el cliente (canal de vuelta)</td><td>0</td></tr>
<tr><td><code>p6</code></td><td>Servidor libre, esperando pedidos</td><td>1</td></tr>
<tr><td><code>p7</code></td><td>Servidor procesando un pedido</td><td>0</td></tr>
<tr><td><code>p8</code></td><td>Servidor que ya respondió</td><td>0</td></tr>
</table></div>
<div class="tablewrap"><table>
<tr><th>Transición</th><th>Consume</th><th>Produce</th></tr>
<tr><td><code>t2</code> · pedir</td><td>p1</td><td>p2, p4</td></tr>
<tr><td><code>t4</code> · atender</td><td>p4, p6</td><td>p7</td></tr>
<tr><td><code>t5</code> · responder</td><td>p7</td><td>p8, p5</td></tr>
<tr><td><code>t3</code> · recibir</td><td>p2, p5</td><td>p3</td></tr>
<tr><td><code>t1</code> · usar la respuesta y volver a empezar</td><td>p3</td><td>p1</td></tr>
<tr><td><code>t6</code> · quedar libre otra vez</td><td>p8</td><td>p6</td></tr>
</table></div>
${DG.cliSrv}
<p><strong>Paso a paso:</strong> el cliente dispara <code>t2</code>: queda esperando (p2) y deja un pedido en el canal (p4). El servidor, libre (p6), lo toma con <code>t4</code> y pasa a procesarlo (p7). Al terminar dispara <code>t5</code>: deja la respuesta en el canal de vuelta (p5) y pasa a p8. El cliente, que esperaba en p2, la recibe con <code>t3</code>, que necesita p2 <em>y</em> p5 (sin respuesta no avanza), y queda en p3. Con <code>t1</code> vuelve a p1, y el servidor queda libre otra vez con <code>t6</code>.</p>`,
    R.petri,
  ),

  cliSrvGrafo: part(
    `<p><strong>Grafo de alcance</strong> de la red cliente-servidor (cada marcado, como los lugares que tienen token):</p>
${DG.cliSrvGrafo}
<p>Son <strong>9 marcados</strong> y ninguno es muerto: la red está <strong>libre de deadlock</strong>. Es <strong>segura</strong> (ningún lugar pasa de 1 token), <strong>reversible</strong> (siempre se puede volver a M0) y <strong>viva</strong>: desde cualquier marcado se vuelve a M0, y desde M0 cada transición puede volver a dispararse. Ojo: lo que la hace viva es eso, no alcanza con que no haya marcados muertos. Invariantes: <span class="formula">p1 + p2 + p3 = 1</span> (el cliente está en un solo estado), <span class="formula">p6 + p7 + p8 = 1</span> (el servidor también) y <span class="formula">p2 = p4 + p7 + p5</span> (el cliente espera si y solo si su pedido está en algún punto del circuito).</p>`,
    R.grafo,
  ),

  /* ---------- Redes y sockets ---------- */
  osi: part(
    `<div class="tablewrap"><table>
<tr><th>Capa</th><th>Objetivo y características</th><th>Ejemplos</th></tr>
<tr><td>7 · Aplicación</td><td>Los servicios que usan los programas del usuario.</td><td>HTTP, DNS, SMTP</td></tr>
<tr><td>6 · Presentación</td><td>La representación de los datos: formato, codificación, cifrado, compresión, para que los dos extremos los entiendan igual.</td><td>TLS, JSON, UTF-8</td></tr>
<tr><td>5 · Sesión</td><td>Abrir, mantener y cerrar el diálogo entre aplicaciones; puntos de sincronización para retomar.</td><td>RPC, sesiones</td></tr>
<tr><td>4 · Transporte</td><td>Comunicación <strong>extremo a extremo entre procesos</strong> (identificados por puerto): segmentación, control de flujo y, si es confiable, retransmisión y orden.</td><td>TCP, UDP</td></tr>
<tr><td>3 · Red</td><td>Direccionamiento lógico y <strong>ruteo</strong> de paquetes entre redes distintas.</td><td>IP, ICMP</td></tr>
<tr><td>2 · Enlace</td><td>Transferencia de tramas entre nodos <strong>vecinos</strong> del mismo medio: direcciones físicas (MAC), detección de errores, acceso al medio.</td><td>Ethernet, Wi-Fi</td></tr>
<tr><td>1 · Física</td><td>Transmitir los <strong>bits</strong> por el medio: señales, voltajes, conectores.</td><td>Cable, fibra, radio</td></tr>
</table></div>
<p>Cada capa usa los servicios de la de abajo y le ofrece servicios a la de arriba; al enviar, cada una agrega su encabezado (encapsulamiento) y al recibir lo saca. En la práctica (modelo TCP/IP) las capas 5 a 7 quedan dentro de la aplicación, y los <strong>sockets</strong> son la interfaz entre la aplicación y la capa de transporte.</p>`,
    R.sockets,
  ),

  socket: part(
    `<p>Un <strong>socket</strong> es la abstracción que da el sistema operativo para un <strong>extremo de una comunicación</strong> por red, identificado por <strong>dirección IP + puerto</strong> (y protocolo). Para el programa se usa como un archivo: se escribe y se lee. Es la interfaz entre la aplicación y la capa de transporte.</p>
<p><strong>Modelo que implementa:</strong> <strong>pasaje de mensajes</strong> entre procesos que <strong>no comparten memoria</strong> (pueden estar en máquinas distintas), con el esquema <strong>cliente-servidor</strong>: el servidor hace <code>bind</code> a un puerto, <code>listen</code> y espera en <code>accept</code>; el cliente hace <code>connect</code>. Después los dos hacen <code>read</code> y <code>write</code> sobre la conexión. Cómo atiende el servidor a varios clientes a la vez no lo define el socket: puede usar un thread por conexión (como en el ejemplo), un pool de threads, tareas async o actores.</p>
<span class="rust">// server
let listener = TcpListener::bind("0.0.0.0:8080")?;
for stream in listener.incoming() {         // accept: blocks until a client arrives
    let stream = stream?;
    thread::spawn(move || handle(stream));  // one thread per client
}

// client
let mut s = TcpStream::connect("server:8080")?;
s.write_all(b"request")?;
let n = s.read(&amp;mut buf)?;                 // blocks until the reply arrives</span>
<p>Las operaciones son <strong>bloqueantes</strong> (accept, read), así que para atender a varios clientes a la vez el servidor usa un thread por conexión o un runtime async (Tokio).</p>`,
    R.sockets,
  ),

  socketTipos: part(
    `${sub('Tipos de sockets')}
<ul>
<li><strong>Stream</strong> (<code>SOCK_STREAM</code>, sobre <strong>TCP</strong>): orientado a conexión, flujo de bytes <strong>confiable y ordenado</strong>, con retransmisión y control de flujo. No respeta los límites de los mensajes: hay que delimitarlos (por longitud o con un separador). En Rust: <code>TcpListener</code> y <code>TcpStream</code>.</li>
<li><strong>Datagram</strong> (<code>SOCK_DGRAM</code>, sobre <strong>UDP</strong>): sin conexión; cada envío es un <strong>mensaje independiente</strong> que puede perderse, duplicarse o llegar desordenado. Más liviano y con menos latencia. En Rust: <code>UdpSocket</code> (<code>send_to</code>, <code>recv_from</code>).</li>
<li>Por dominio: de <strong>Internet</strong> (IP + puerto, entre máquinas) o de <strong>Unix</strong> (<code>AF_UNIX</code>: una ruta en el sistema de archivos, solo entre procesos de la misma máquina; también con variante stream y datagram).</li>
</ul>
${sub('Channels de Rust vs sockets de Unix')}
<div class="tablewrap"><table>
<tr><th></th><th>Channel (<code>mpsc</code>)</th><th>Socket de Unix</th></tr>
<tr><td>Comunica</td><td>Threads de un <strong>mismo proceso</strong></td><td><strong>Procesos distintos</strong> de la misma máquina</td></tr>
<tr><td>Memoria</td><td>Comparten el espacio de direcciones: se <strong>mueve el valor</strong> (el ownership), sin serializar</td><td>No comparten memoria: los datos se <strong>serializan a bytes</strong> y el kernel los copia</td></tr>
<tr><td>Tipos</td><td>Tipado: <code>Sender&lt;T&gt;</code>, lo chequea el compilador</td><td>Bytes crudos: el formato lo define la aplicación</td></tr>
<tr><td>Lo implementa</td><td>La biblioteca estándar, en espacio de usuario</td><td>El sistema operativo (syscalls, file descriptors)</td></tr>
<tr><td>Si el otro extremo muere</td><td><code>send</code> o <code>recv</code> devuelven error cuando se dropea el otro extremo</td><td>Conexión cerrada, fin de archivo o error de E/S</td></tr>
<tr><td>Costo</td><td>Muy barato</td><td>Más caro (syscalls y copias), aunque menos que TCP</td></tr>
</table></div>
<p>Los dos implementan <strong>pasaje de mensajes</strong>: el channel dentro de un proceso, el socket entre procesos (y, con sockets de Internet, entre máquinas).</p>`,
    R.sockets,
    R.mpsc,
  ),

  /* ---------- Ambientes distribuidos ---------- */
  eventos: part(
    `<p>Las entidades son <strong>reactivas</strong>: solo hacen algo cuando ocurre un evento. Hay tres tipos:</p>
<ul>
<li><strong>Impulso espontáneo</strong>: un estímulo <strong>externo</strong> al sistema (por ejemplo, un usuario que inicia el protocolo). Es el único que no lo genera una entidad.</li>
<li><strong>Recepción de un mensaje</strong> enviado por otra entidad.</li>
<li><strong>Alarma del reloj</strong>: se cumple un timer que la entidad había programado (sirve para timeouts y para detectar fallas).</li>
</ul>`,
    R.eventos,
  ),

  costo: part(
    `<p>Un algoritmo distribuido se mide por:</p>
<ul>
<li><strong>Cantidad de actividades de comunicación</strong>: el número de transmisiones o <strong>costo en mensajes</strong> (M), en función de la cantidad de entidades n (y de enlaces m), y la carga de trabajo por entidad.</li>
<li><strong>Tiempo</strong>: el tiempo total de ejecución, y el <strong>tiempo ideal</strong>, medido suponiendo <strong>delays unitarios</strong> (cada mensaje tarda 1) y <strong>relojes sincronizados</strong>.</li>
</ul>
<p><strong>Diferencia con un sistema centralizado:</strong> en un algoritmo secuencial el costo son los <strong>pasos de cómputo</strong> (complejidad temporal) y la <strong>memoria</strong>. En un ambiente distribuido el procesamiento local se considera barato: lo que domina es la <strong>comunicación</strong>, que es cara, lenta y con delays impredecibles. Además el tiempo depende de esos delays, así que dos ejecuciones del mismo algoritmo pueden tardar distinto: por eso se define el tiempo ideal. Ejemplos: la exclusión mutua centralizada cuesta 3 mensajes por entrada y Ricart-Agrawala 2(n − 1); la elección en anillo O(n) mensajes y bully O(n²) en el peor caso.</p>`,
    R.axiomas,
  ),

  estadoInterno: part(
    `<p>El estado interno de una entidad x en el instante t, <span class="formula">σ(x, t)</span>, es el contenido de su <strong>memoria local</strong> (no compartida con nadie) y el valor de su <strong>reloj</strong>:</p>
<ul>
<li>El registro de estado <strong>status(x)</strong>: en qué estado del protocolo está. Los valores dependen del algoritmo (por ejemplo IDLE, INITIATOR, DONE; o dormido, candidato, líder).</li>
<li>El registro de valor de entrada <strong>value(x)</strong>.</li>
<li>El resto de sus registros locales, las variables del algoritmo.</li>
<li>El valor de su reloj local <span class="formula">c<sub>x</sub></span>.</li>
</ul>
<p><strong>Cómo se modifica:</strong> solo cuando ocurre un <strong>evento</strong> (impulso espontáneo, recepción de un mensaje o alarma del reloj). La entidad aplica la <strong>regla</strong> que corresponde a su estado actual y a ese evento (<span class="formula">estado × evento → acción</span>) y ejecuta la <strong>acción</strong> de forma atómica: calcula, cambia sus registros (incluido status), envía mensajes y programa el reloj. Es determinístico: con el mismo estado y el mismo evento, el nuevo estado es el mismo. El no determinismo del sistema viene del orden y los delays de los eventos.</p>`,
    R.entidades,
    R.eventos,
  ),

  entidad: part(
    `<p>Una <strong>entidad</strong> es la unidad de cómputo de un ambiente distribuido: un proceso, un procesador, un nodo. Es <strong>reactiva</strong> (solo actúa ante eventos) y tiene estas <strong>capacidades</strong>:</p>
<ul>
<li><strong>Acceso de lectura y escritura a una memoria local</strong>, no compartida con otras entidades, que incluye el registro de estado <em>status(x)</em> y el de valor de entrada <em>value(x)</em>.</li>
<li><strong>Procesamiento local.</strong></li>
<li><strong>Comunicación</strong>: preparar, transmitir y recibir mensajes (con sus vecinos <span class="formula">N<sub>out</sub>(x)</span> y <span class="formula">N<sub>in</sub>(x)</span>).</li>
<li><strong>Setear y resetear un reloj local.</strong></li>
</ul>
<p><strong>Restricciones temporales</strong> (supuestos opcionales que se agregan a los axiomas para que ciertos algoritmos funcionen; cuantas más se suponen, menos general es la solución):</p>
<ul>
<li><strong>Delays acotados</strong>: existe una constante Δ tal que, sin fallas, todo mensaje tarda a lo sumo Δ.</li>
<li><strong>Delays unitarios</strong>: sin fallas, todo mensaje tarda exactamente una unidad de tiempo.</li>
<li><strong>Relojes sincronizados</strong>: todos los relojes locales avanzan a la vez y con el mismo intervalo.</li>
</ul>
<p>Los <strong>axiomas</strong>, en cambio, se suponen siempre: <strong>delays finitos</strong> (sin fallas, todo mensaje llega en un tiempo finito) y <strong>orientación local</strong> (la entidad distingue por qué vecino recibe y a cuál envía). Aparte están las <strong>restricciones de confiabilidad</strong>: entrega garantizada, confiabilidad parcial (no ocurrirán fallas) y total (no ocurrieron ni ocurrirán).</p>`,
    R.entidades,
    R.axiomas,
  ),

  reglas: part(
    `<ul>
<li><strong>Acción</strong>: una secuencia <strong>finita e indivisible</strong> de operaciones (cálculos, cambios de registros, envío de mensajes, programar el reloj). Es <strong>atómica</strong>: se ejecuta completa, sin interrupciones.</li>
<li><strong>Regla</strong>: asocia el <strong>estado</strong> de la entidad y el <strong>evento</strong> que ocurre con la acción a ejecutar: <span class="formula">estado × evento → acción</span>.</li>
<li><strong>Comportamiento</strong> B(x): el <strong>conjunto de todas las reglas</strong> de la entidad x; para cada par (estado, evento) hay <strong>una única</strong> regla. Es el protocolo o algoritmo distribuido de x. El del sistema es <span class="formula">B(E) = {B(x) : x ∈ E}</span>, y es <strong>homogéneo</strong> si todas las entidades tienen el mismo. Todo comportamiento se puede volver homogéneo metiendo los roles distintos (por ejemplo "iniciador") como estados.</li>
</ul>
<p><strong>Ejemplo</strong> (elección en anillo): <em>(DORMIDO, recibir ELECTION(lista)) → agregar mi id a la lista, reenviarla a mi sucesor y pasar a CANDIDATO</em> es una regla; lo que está a la derecha de la flecha es la acción; el conjunto de reglas para todos los estados y mensajes es el comportamiento.</p>`,
    R.entidades,
  ),

  conocimiento: part(
    `<p>El <strong>conocimiento</strong> es la información de la que dispone una entidad sobre el sistema. El <strong>conocimiento local</strong> de x es el contenido de su memoria local más lo que puede deducir de él; sin fallas, no se pierde. Lo que sabe de las demás entidades lo sabe por los mensajes que recibió. Muchos algoritmos solo son posibles si las entidades tienen cierto conocimiento previo, de tres tipos:</p>
<ul>
<li><strong>Información métrica</strong>: datos numéricos de la red, como la cantidad de nodos n = |V|, de enlaces m = |E| o el diámetro.</li>
<li><strong>Propiedades topológicas</strong>: propiedades de la forma de la red, como "es un anillo", "es un árbol" o "es acíclica".</li>
<li><strong>Mapas topológicos</strong>: un mapa de la vecindad hasta cierta distancia d, o de toda la red (por ejemplo, la matriz de adyacencia).</li>
</ul>
<p>Ejemplo: elegir líder en un anillo es mucho más fácil si las entidades saben que es un anillo y cuántas son.</p>
<span class="warn">Algunos apuntes hablan de "cuatro tipos". La clasificación de la materia tiene tres.</span>`,
    R.eventos,
  ),

  /* ---------- Exclusión mutua distribuida ---------- */
  emCentral: part(
    `<p><strong>Centralizado:</strong> un proceso es el <strong>coordinador</strong>. Para entrar se le manda REQUEST; si la SC está libre responde OK, si no, encola el pedido y no responde. Al salir se manda RELEASE y el coordinador le da el OK al primero de la cola. Son <strong>3 mensajes</strong> por entrada, es justo (FIFO) y simple.</p>
${DG.emCentral}`,
    R.em,
  ),

  emRicart: part(
    `<p><strong>Ricart-Agrawala</strong> (distribuido): usa <strong>relojes de Lamport</strong> para ordenar todos los pedidos de forma total. Cada proceso está en uno de tres estados: liberado, buscando (quiere entrar) o adentro.</p>
<ol>
<li>Para entrar, el proceso arma un pedido <span class="formula">REQ(ts, id)</span> con su timestamp y lo envía a <strong>todos</strong> los demás.</li>
<li>Al recibir un pedido, cada proceso aplica una de tres reglas:
<ul>
<li>Si está <strong>liberado</strong> (no quiere entrar): responde <strong>OK</strong> enseguida.</li>
<li>Si está <strong>adentro</strong>: no responde y <strong>encola</strong> el pedido.</li>
<li>Si también está <strong>buscando</strong>: compara; si el pedido que llegó tiene el menor <span class="formula">(ts, id)</span>, responde OK; si gana el suyo, lo encola.</li>
</ul></li>
<li>Entra a la SC cuando recibió OK de los <strong>n − 1</strong> procesos.</li>
<li>Al salir, responde OK a todos los pedidos que tenía encolados.</li>
</ol>
<p>Cuesta <strong>2(n − 1) mensajes</strong> por entrada (n − 1 pedidos y n − 1 OK). Los empates de timestamp se desempatan por id, así que el orden es total: no hay deadlock ni starvation.</p>`,
    R.ricart,
    R.lamport,
  ),

  emRicartDiagrama: part(
    `<p>Tres procesos: A pide con ts = 10 y C con ts = 15, casi a la vez; B no quiere entrar.</p>
${DG.emRicart}
<p>Total: 8 mensajes, 4 por cada entrada (<span class="formula">2(n − 1)</span> con n = 3). C no entra hasta que A sale, porque su pedido tiene un timestamp mayor.</p>`,
    R.ricart,
  ),

  emToken: part(
    `<p><strong>Token ring:</strong> los procesos forman un <strong>anillo lógico</strong> y circula un único <strong>token</strong>; solo quien lo tiene puede entrar a la SC, y si no quiere entrar lo pasa al siguiente. Es justo (el token pasa por todos), pero circula aunque nadie quiera entrar, y si se pierde (o muere quien lo tiene) hay que detectarlo y regenerarlo sin duplicarlo.</p>
${DG.emToken}`,
    R.em,
  ),

  emTabla: part(
    `<div class="tablewrap"><table>
<tr><th></th><th>Centralizado</th><th>Ricart-Agrawala</th><th>Token ring</th></tr>
<tr><td>Mensajes por entrada</td><td>3</td><td>2(n − 1)</td><td>1 a ∞</td></tr>
<tr><td>Demora para entrar (en mensajes)</td><td>2</td><td>2(n − 1)</td><td>0 a n − 1</td></tr>
<tr><td>Problemas</td><td>El coordinador es <strong>punto único de falla</strong> y cuello de botella; si cae, un proceso no distingue "coordinador caído" de "SC ocupada".</td><td><strong>n puntos de falla</strong>: si cualquiera cae, nadie recibe su OK; mucho tráfico; todos participan de cada entrada.</td><td><strong>Token perdido</strong> (hay que regenerarlo sin duplicarlo); circula aunque nadie lo necesite; si cae un nodo hay que rearmar el anillo.</td></tr>
</table></div>`,
    R.em,
  ),

  emDificultades: part(
    `<ul>
<li><strong>No hay memoria compartida</strong>: no existe una variable, un lock o un semáforo que todos vean. Todo acuerdo se arma con <strong>mensajes</strong>, que cuestan y tardan.</li>
<li><strong>No hay reloj global</strong>: no se puede saber quién pidió primero mirando la hora, porque los relojes de las máquinas se desvían. Hacen falta <strong>relojes lógicos</strong> (Lamport) para ordenar los pedidos.</li>
<li><strong>Conocimiento parcial</strong>: cada proceso conoce su estado y lo que le llegó por mensajes; nadie tiene la foto global de quién está adentro o esperando.</li>
<li><strong>Delays variables</strong>: los mensajes pueden tardar cualquier tiempo finito, llegar desordenados o perderse; el algoritmo tiene que funcionar con cualquier delay.</li>
<li><strong>Fallas parciales</strong>: un proceso o un enlace puede caerse mientras los demás siguen. En una sola máquina, si un proceso muere el SO se entera y libera sus recursos; acá un nodo caído puede dejar a todos esperando su OK (o perder el token), y un nodo caído no se distingue de uno lento.</li>
<li><strong>Costo</strong>: en una sola máquina, una instrucción atómica del hardware (test-and-set, compare-and-swap) cuesta nanosegundos; acá cada entrada a la SC cuesta varios mensajes por la red.</li>
</ul>`,
    R.dist,
    R.em,
  ),

  /* ---------- Elección de líder ---------- */
  lider: part(
    `<p>Los procesos forman un <strong>anillo lógico</strong>: cada uno conoce a su sucesor (y a los siguientes, para poder saltear a uno caído). Se elige como líder al de <strong>mayor id</strong> entre los vivos.</p>
<ol>
<li>Un proceso que detecta que el líder no responde (por timeout) <strong>inicia</strong> la elección: le envía a su sucesor <span class="formula">ELECTION([su id])</span>.</li>
<li>Cada proceso que recibe un ELECTION <strong>agrega su id</strong> a la lista y lo reenvía a su sucesor. Si el sucesor no responde, lo saltea y se lo manda al siguiente.</li>
<li>Cuando el mensaje vuelve al iniciador (que encuentra su propio id en la lista), ya dio la vuelta completa: el líder es el <strong>máximo de la lista</strong>.</li>
<li>El iniciador hace circular <span class="formula">COORDINATOR(líder)</span> una vuelta, para que todos sepan quién es el nuevo coordinador.</li>
</ol>
<p>Cuesta unos <strong>2n mensajes</strong> (una vuelta de ELECTION y una de COORDINATOR): O(n). Si varios inician a la vez circulan varias elecciones, pero todas llegan al mismo máximo.</p>
<p><em>Variante (Chang-Roberts):</em> en lugar de la lista viaja un solo id; cada proceso reenvía el mayor entre el que recibió y el suyo, y descarta los menores. El que recibe su propio id es el líder. Peor caso O(n²) mensajes, O(n log n) en promedio.</p>`,
    R.eleccion,
  ),

  liderDiagrama: part(
    `<p>Anillo <strong>3 → 9 → 5 → 2 → 3</strong>. El líder era 9 y se cayó; 3 lo detecta por timeout.</p>
${DG.lider}
<span class="rust">1. 3 inicia:              3 -&gt; 5 : ELECTION[3]           (9 no responde: lo saltea)
2. 5 agrega su id:        5 -&gt; 2 : ELECTION[3, 5]
3. 2 agrega su id:        2 -&gt; 3 : ELECTION[3, 5, 2]
4. Vuelve a 3, que ve su id en la lista:   líder = max(3, 5, 2) = 5
5. 3 -&gt; 5 : COORDINATOR(5)    5 -&gt; 2 : COORDINATOR(5)    2 -&gt; 3 : COORDINATOR(5)
6. Vuelve a 3: todos saben que el líder es 5.</span>
<p>Fueron 6 mensajes: 3 de ELECTION y 3 de COORDINATOR (2n, con n = 3 vivos). Si 9 vuelve, inicia otra elección y gana.</p>`,
    R.eleccion,
  ),

  /* ---------- Deadlock distribuido ---------- */
  dlDef: part(
    `<p>Un <strong>deadlock</strong> es un estado en el que un conjunto de procesos queda bloqueado para siempre porque cada uno espera un recurso (o un mensaje) que tiene otro proceso del mismo conjunto. Requiere las cuatro <strong>condiciones de Coffman</strong> a la vez: <strong>exclusión mutua</strong> (el recurso se usa de a uno), <strong>retener y esperar</strong> (se pide un recurso teniendo otro), <strong>sin desalojo</strong> (no se le puede quitar el recurso a quien lo tiene) y <strong>espera circular</strong>.</p>
<p><strong>Dificultades extra en un ambiente distribuido:</strong></p>
<ul>
<li><strong>No hay estado global</strong>: cada nodo ve solo su grafo de espera local. Un ciclo puede pasar por varias máquinas sin que ninguna lo vea entero (T1 espera a T2 en el nodo A, y T2 espera a T1 en el nodo B).</li>
<li><strong>No hay reloj global</strong> y los mensajes tienen delays: la foto que se arma juntando información de varios nodos puede ser <strong>inconsistente</strong> y mostrar ciclos que nunca existieron a la vez (<strong>falsos deadlocks</strong>).</li>
<li><strong>Detectar cuesta mensajes</strong>, y hay que elegir la <strong>víctima</strong> de forma consistente, para que dos detectores no aborten dos transacciones por el mismo ciclo.</li>
<li><strong>Fallas</strong>: un nodo caído o un mensaje perdido se confunden con una espera larga; hacen falta timeouts.</li>
</ul>`,
    R.coffman,
    R.dl,
  ),

  dlCentral: part(
    `<p><strong>Detección centralizada:</strong> un <strong>coordinador</strong> arma el <strong>grafo de espera global</strong> uniendo los grafos locales que le mandan los nodos (cada vez que cambia un arco, periódicamente, o cuando él los pide). Si encuentra un <strong>ciclo</strong> (recorriendo el grafo, por ejemplo con el algoritmo de Tarjan), hay deadlock y elige una víctima. El problema: si los mensajes llegan desordenados (un "liberé" que llega después de un "pedí"), puede ver un ciclo que no existe, un <strong>falso deadlock</strong>. Se mitiga con timestamps de Lamport o confirmando el ciclo antes de abortar.</p>
${DG.dlCentral}`,
    R.dl,
  ),

  dlProbe: part(
    `<p><strong>Detección distribuida</strong> (Chandy-Misra-Haas, por sondas o <em>edge chasing</em>): no hay coordinador. Cuando un proceso se bloquea esperando un recurso que tiene otro, le envía un mensaje <strong>probe</strong> con tres ids: <span class="formula">(bloqueado, emisor, receptor)</span>. Quien recibe un probe y también está esperando, lo <strong>reenvía</strong> a los procesos que lo bloquean, cambiando emisor y receptor pero dejando el primer id. Si un probe <strong>vuelve al proceso que lo inició</strong>, hay un ciclo: deadlock.</p>
${DG.dlProbe}
<p>Un proceso que no está esperando a nadie descarta el probe: si está activo, por ahí no hay ciclo.</p>`,
    R.dl,
  ),

  dlQueHacer: part(
    `<p><strong>Qué hacer al detectarlo:</strong> romper el ciclo <strong>abortando una víctima</strong>. Se elige una transacción del ciclo (la más joven, la que hizo menos trabajo o la que libera más recursos), se deshace lo que hizo (rollback), libera sus locks y las demás siguen; después se reintenta. La elección tiene que ser consistente: con sondas, lo natural es que aborte quien detectó el ciclo, o la de mayor id del ciclo (llevando en el probe el mayor id visto). Conviene que la víctima conserve su timestamp al reiniciarse, para no ser elegida siempre (starvation).</p>`,
    R.dl,
  ),

  dlComparar: part(
    `<div class="tablewrap"><table>
<tr><th></th><th>Centralizado</th><th>Distribuido (sondas)</th></tr>
<tr><td>Ventajas</td><td><strong>Simple</strong>; el coordinador tiene la foto completa, encuentra cualquier ciclo y elige una única víctima.</td><td><strong>Sin punto único de falla</strong> ni cuello de botella; solo trabaja cuando alguien se bloquea; los mensajes van solo por las cadenas de espera.</td></tr>
<tr><td>Desventajas</td><td><strong>Punto único de falla</strong> y <strong>cuello de botella</strong> (todos le informan cada cambio); <strong>falsos deadlocks</strong> por mensajes desordenados; tráfico constante hacia el coordinador.</td><td>Más complejo; varios procesos del mismo ciclo pueden detectarlo a la vez y abortar de más si no se coordina la víctima; los ciclos largos generan muchos probes.</td></tr>
<tr><td>Conviene</td><td>Pocos nodos en una red confiable, con pocos bloqueos (un cluster chico, una base con un servidor de locks).</td><td>Sistemas grandes o que no pueden depender de un nodo: muchos nodos, alta disponibilidad, bloqueos raros pero posibles en cualquier lado.</td></tr>
</table></div>`,
    R.dl,
  ),

  dlPrev: part(
    `<p><strong>Prevención con timestamps:</strong> cada transacción recibe un timestamp al nacer (menor = más vieja). Cuando una pide un recurso que tiene otra, se decide por la edad, de modo que las esperas van siempre en un solo sentido y nunca se forma un ciclo:</p>
<div class="tablewrap"><table>
<tr><th>Pide el recurso…</th><th>Wait-die (no apropiativo)</th><th>Wound-wait (apropiativo)</th></tr>
<tr><td>una <strong>más vieja</strong> que la que lo tiene</td><td><strong>espera</strong></td><td><strong>hiere</strong>: aborta a la joven y se queda con el recurso</td></tr>
<tr><td>una <strong>más joven</strong> que la que lo tiene</td><td><strong>muere</strong>: se aborta</td><td><strong>espera</strong></td></tr>
</table></div>
<p>En los dos, la transacción abortada se reinicia <strong>con su timestamp original</strong>: así envejece y en algún momento es la más vieja, lo que evita la starvation.</p>
<p><strong>Prevención vs detección:</strong></p>
<ul>
<li><strong>Prevención</strong>: se diseña el sistema para que el deadlock <strong>no pueda ocurrir</strong>, rompiendo una condición de Coffman (orden global de recursos, pedir todo junto, o wait-die y wound-wait, que impiden la espera circular). No hay que detectar nada, pero se abortan transacciones que quizás nunca iban a formar un ciclo y se limita la concurrencia.</li>
<li><strong>Detección</strong>: se lo deja ocurrir, se lo busca (grafo global o sondas) y se lo rompe abortando una víctima. Solo aborta cuando hay un deadlock real, pero cuesta mensajes, los procesos quedan trabados hasta que se detecta, y puede haber falsos positivos.</li>
<li>Conviene prevenir si los conflictos son frecuentes o un deadlock es muy caro; detectar si son raros y los abortos innecesarios cuestan más.</li>
</ul>`,
    R.waitdie,
    R.dl,
  ),

  /* ---------- Transacciones ---------- */
  twoPC: part(
    `<p><strong>Two-phase commit</strong> es un protocolo de <strong>commit atómico</strong> para una transacción que toca varios nodos: o confirman todos o no confirma ninguno. Hay un <strong>coordinador</strong> y varios <strong>participantes</strong>, y todos escriben cada paso en un <strong>log en almacenamiento estable</strong> para poder recuperarse.</p>
<ol>
<li><strong>Fase 1, votación:</strong> el coordinador envía PREPARE. Cada participante verifica si puede confirmar (tiene los locks, los datos son válidos, sus cambios están en el log): si puede, registra "listo" y vota <strong>YES</strong>; si no, vota <strong>NO</strong> y aborta.</li>
<li><strong>Fase 2, decisión:</strong> si todos votaron YES, el coordinador registra COMMIT en su log y lo envía a todos; si alguno votó NO (o no respondió a tiempo), envía ABORT. Cada participante aplica la decisión, libera sus locks y responde ACK.</li>
</ol>
${DG.twoPC}
<p><strong>Ventajas:</strong> atomicidad entre nodos; simple (dos rondas de mensajes); junto con locks da consistencia fuerte; gracias al log se recupera de caídas.</p>
<p><strong>Desventajas:</strong></p>
<ul>
<li><strong>Es bloqueante:</strong> si el coordinador cae después de que un participante votó YES y antes de mandar la decisión, ese participante queda en <strong>incertidumbre</strong> con los locks tomados: no puede confirmar ni abortar por su cuenta hasta que el coordinador vuelva (o algún otro participante sepa la decisión).</li>
<li>El coordinador es un <strong>punto único de falla</strong>.</li>
<li><strong>Costo:</strong> unos 4 mensajes por participante y escrituras forzadas al log; los locks se retienen durante todo el protocolo, lo que reduce la concurrencia; el participante más lento marca el ritmo.</li>
</ul>`,
    R.twopc,
  ),

  cc3: part(
    `<ul>
<li><strong>2PL (two-phase locking):</strong> pesimista. Antes de leer un dato se toma un lock compartido y antes de escribirlo uno exclusivo. Cada transacción tiene una <strong>fase de crecimiento</strong> (solo adquiere locks) y una de <strong>decrecimiento</strong> (solo libera): una vez que liberó uno, no puede tomar más. Garantiza serializabilidad. En el <strong>2PL estricto</strong> los locks se liberan recién en el commit o el abort, lo que evita lecturas sucias y abortos en cascada. Puede haber <strong>deadlock</strong>.</li>
<li><strong>Timestamps</strong> (ordenamiento por marcas de tiempo): cada transacción recibe un timestamp único al empezar y cada dato guarda el timestamp de la última transacción que lo leyó y lo escribió. Una operación solo se permite si respeta el orden de los timestamps: si una transacción quiere leer o escribir un dato que ya tocó una <strong>más nueva</strong> de forma incompatible, llegó "tarde": se <strong>aborta</strong> y se reinicia con un timestamp nuevo. Sin locks, así que <strong>no hay deadlock</strong>.</li>
<li><strong>Optimista (OCC):</strong> supone que los conflictos son raros. La transacción trabaja sin locks sobre una copia privada y al final <strong>valida</strong> que nadie haya modificado lo que leyó; si valida, escribe; si hay conflicto, aborta y reintenta.</li>
</ul>`,
    R.twopl,
    R.occ,
  ),

  occ: part(
    `<p><strong>Control de concurrencia optimista:</strong> supone que los conflictos son <strong>raros</strong>, así que no bloquea nada mientras la transacción trabaja y detecta los conflictos recién al final. Tiene tres fases:</p>
<ol>
<li><strong>Lectura (ejecución):</strong> la transacción lee los datos y escribe en un <strong>espacio de trabajo privado</strong>, registrando qué leyó y qué escribió.</li>
<li><strong>Validación:</strong> al hacer commit verifica que ninguna transacción que confirmó mientras tanto haya modificado lo que ella leyó (comparando conjuntos de lectura y escritura, o versiones).</li>
<li><strong>Escritura:</strong> si valida, aplica sus cambios; si no, <strong>aborta</strong>, descarta la copia y se reintenta.</li>
</ol>
<p><strong>Ventajas:</strong> sin locks ni esperas, así que <strong>no hay deadlocks</strong>, y las lecturas no se frenan entre sí; máximo paralelismo cuando los conflictos son pocos. <strong>Desventajas:</strong> con mucha contención aborta seguido y se pierde el trabajo hecho; una transacción larga puede abortar una y otra vez (starvation).</p>
<p><strong>Caso de uso:</strong> editar el perfil propio en una red social. Cada usuario modifica casi siempre sus propios datos, así que los conflictos son rarísimos: con locks se pagaría en todas las transacciones un costo que casi nunca hace falta, y con OCC solo se paga (un reintento) en el caso raro de conflicto. Lo mismo para una wiki con páginas poco editadas: si dos editan la misma, la segunda en confirmar es rechazada y reintenta sobre la versión nueva.</p>`,
    R.occ,
    R.elegir,
  ),

  txAcid: part(
    `<p>Una <strong>transacción</strong> es un conjunto de operaciones que se ejecutan como una <strong>unidad</strong>: o tienen efecto todas o ninguna. El programa marca dónde empieza y dónde termina, y el sistema garantiza que desde afuera nunca se la vea a medias.</p>
<div class="tablewrap"><table>
<tr><th>Primitiva</th><th>Qué hace</th></tr>
<tr><td><code>BEGIN_TRANSACTION</code></td><td>Marca el inicio: lo que sigue forma parte de la transacción.</td></tr>
<tr><td><code>END_TRANSACTION</code></td><td>Termina e <strong>intenta</strong> hacer commit. Puede no lograrlo, si cambiaron las condiciones (por ejemplo, un conflicto con otra transacción), y entonces se aborta.</td></tr>
<tr><td><code>ABORT_TRANSACTION</code></td><td>Termina forzadamente: descarta los cambios y restaura los valores anteriores.</td></tr>
<tr><td><code>READ</code></td><td>Lee datos de un archivo u otro objeto.</td></tr>
<tr><td><code>WRITE</code></td><td>Escribe datos. Los cambios no son definitivos, ni deberían verlos otros, hasta el commit.</td></tr>
</table></div>
<p><strong>Propiedades ACID</strong>, y qué aporta cada una a la corrección:</p>
<ul>
<li><strong>Atomicidad:</strong> la transacción es indivisible: se confirma completa o no queda nada de ella. <em>Aporta</em> que nunca quede un estado intermedio, ni por un abort ni por una caída: en una transferencia, nunca se debita una cuenta sin acreditar la otra.</li>
<li><strong>Consistencia:</strong> lleva el sistema de un estado válido a otro, respetando sus invariantes (en la transferencia, la suma total de dinero no cambia). <em>Aporta</em> la corrección de la aplicación misma; las otras tres propiedades son las que permiten sostenerla con concurrencia y con fallas.</li>
<li><strong>Aislamiento</strong> (serializabilidad): las transacciones concurrentes no interfieren entre sí; el resultado es el mismo que si se hubieran ejecutado una después de otra. <em>Aporta</em> que no haya race conditions entre transacciones, como actualizaciones perdidas o lecturas de datos a medio escribir. Es lo que garantizan 2PL, timestamps y el control optimista.</li>
<li><strong>Durabilidad:</strong> una vez confirmados, los cambios son permanentes, aunque después el sistema se caiga. <em>Aporta</em> que lo confirmado no se pierda; se apoya en almacenamiento estable, por ejemplo con un write-ahead log. La excepción son las transacciones anidadas: si la padre aborta, se deshacen también los cambios de la hija.</li>
</ul>`,
    R.acid,
  ),

  walPw: part(
    `<p>Son las dos formas de implementar transacciones para que se puedan <strong>abortar</strong> y sean <strong>atómicas y durables</strong> frente a caídas.</p>
<div class="tablewrap"><table>
<tr><th></th><th>Write-ahead log</th><th>Private workspace</th></tr>
<tr><td><strong>Antes del commit</strong></td><td>Los datos se modifican <strong>en su lugar</strong>, pero antes de cada cambio se escribe en un log, en almacenamiento estable, un registro con la transacción, el dato, el valor viejo y el nuevo: primero el log, después el dato.</td><td>La transacción recibe una <strong>copia privada</strong> de lo que usa, y todas sus lecturas y escrituras van ahí; el original no se toca. Para no copiar todo, se copian solo los <strong>índices</strong> (punteros a bloques) y un bloque se copia recién cuando se lo escribe (shadow blocks).</td></tr>
<tr><td><strong>Al confirmar</strong></td><td>Se escribe un registro de <strong>commit</strong> en el log. Los datos ya están en su lugar: no queda nada más que hacer.</td><td>Se verifica que no haya conflictos con lo que cambiaron otras transacciones y se <strong>instalan</strong> los cambios: el índice del workspace reemplaza al original.</td></tr>
<tr><td><strong>Al abortar</strong></td><td>Se recorre el log <strong>hacia atrás</strong> restaurando los valores viejos (rollback).</td><td>Se <strong>descarta</strong> el workspace: el original nunca se enteró.</td></tr>
<tr><td><strong>Qué se conserva para recuperarse de una falla</strong></td><td>El <strong>log</strong>, en almacenamiento estable: los registros de cada escritura, con el valor viejo y el nuevo, y los de commit. Al reiniciar se <strong>rehacen</strong> las transacciones que tienen registro de commit y se <strong>deshacen</strong> las que no.</td><td>El original, que queda intacto hasta el commit, y el workspace (los bloques nuevos y su índice) en almacenamiento estable hasta terminar de instalarlo. Si el sistema se cae antes del commit, se descarta el workspace; si se cae mientras se instala, se termina de instalar.</td></tr>
<tr><td><strong>Ventajas</strong></td><td>El commit es barato. Es robusto frente a fallas, como un corte de luz: con el log siempre se vuelve a un estado válido. Garantiza durabilidad y facilita la recuperación.</td><td>Aislamiento natural: nadie ve cambios a medio hacer. Abortar es gratis, y el original siempre está en un estado válido.</td></tr>
<tr><td><strong>Desventajas</strong></td><td>Se escribe dos veces (el log y el dato). Abortar es más caro, porque hay que deshacer. Como los cambios están en su lugar antes del commit, hacen falta locks para que otros no lean valores sin confirmar.</td><td>Copiar es muy costoso salvo por las optimizaciones (índices y shadow blocks). El commit es más caro, porque hay que instalar los cambios, y los conflictos se descubren recién al final.</td></tr>
</table></div>
<p><strong>En resumen:</strong> el workspace hace barato el abort y más caro el commit; el log, al revés. PostgreSQL, por ejemplo, usa un write-ahead log.</p>`,
    R.impl,
  ),
};

/* ================================================================ */
/* Ejercicios de diseño                                             */
/* ================================================================ */

const D = {
  conciertos: part(
    `<p><strong>Entidades:</strong> el <strong>usuario</strong> (navegador), el <strong>servicio de órdenes</strong> (coordina la compra), el <strong>servicio de asientos</strong> (dueño del inventario de cada función, en su base), la <strong>pasarela de pagos</strong> (externa) y un <strong>worker de vencimientos</strong>.</p>
<p><strong>Esquema: reserva temporal con lock corto, y commit en dos fases en el checkout.</strong></p>
<ol>
<li><strong>Elegir asientos (transacción corta, 2PL estricto):</strong> el servicio de asientos toma un <strong>lock exclusivo</strong> sobre cada asiento elegido (<code>SELECT … FOR UPDATE</code>), <strong>siempre en el mismo orden</strong> (por id), verifica que estén LIBRES, los pasa a <strong>RESERVADO</strong> con dueño y vencimiento (10 minutos) y hace commit, que suelta los locks enseguida. Lo que retiene el asiento mientras la persona completa sus datos es un <strong>estado con vencimiento</strong>, no un lock abierto: nunca se deja un lock tomado esperando a una persona.</li>
<li><strong>Checkout (2PC):</strong> el servicio de órdenes coordina un commit en dos fases con dos participantes: asientos (si la reserva sigue vigente y es de este usuario, los pasa a <strong>PREPARADO</strong> y vota YES) y pagos (vota YES si autoriza el cobro). Todos YES: COMMIT, los asientos pasan a VENDIDO, se captura el cobro y se emiten las entradas. Algún NO: ABORT, se anula la autorización y los asientos vuelven a LIBRE.</li>
<li><strong>Vencimientos:</strong> el worker pasa a LIBRE las reservas vencidas. Él y el voto del checkout usan actualizaciones <strong>condicionales</strong> con condiciones opuestas: el voto, <code>RESERVADO → PREPARADO … WHERE expires &gt; now</code>; el worker, <code>RESERVADO → LIBRE … WHERE expires &lt;= now</code>. Si el pago y el vencimiento compiten, gana exactamente uno. Un asiento PREPARADO ya no vence: el worker no lo toca, y el COMMIT lo pasa a VENDIDO sin volver a mirar el plazo, aunque llegue tarde.</li>
</ol>
${DG.conciertos}
<div class="tablewrap"><table>
<tr><th>Caso</th><th>Qué pasa</th></tr>
<tr><td>✅ Compra normal</td><td>El flujo del diagrama: reserva, pago dentro del plazo, 2PC con dos YES, asientos VENDIDOS y entradas emitidas.</td></tr>
<tr><td>✅ Dos usuarios eligen el mismo asiento a la vez</td><td>El lock de fila los serializa: el primero lo reserva; el segundo, al obtener el lock, lo ve RESERVADO y se le ofrece otro. Nadie paga por un asiento que no tiene.</td></tr>
<tr><td>❌ Pago rechazado</td><td>Pagos vota NO → ABORT: no se cobra nada y los asientos vuelven a LIBRE (o siguen reservados hasta vencer, para reintentar con otra tarjeta).</td></tr>
<tr><td>❌ El usuario abandona el checkout</td><td>Nadie confirma; al vencer la reserva, el worker libera los asientos.</td></tr>
<tr><td>❌ Se cae el coordinador después del PREPARE</td><td>Los participantes que votaron YES esperan la decisión (2PC es bloqueante). Al reiniciar, el coordinador lee su log: si había registrado COMMIT lo reenvía; si no, aborta. Pagos solo había autorizado, así que no hay cobro sin entrada.</td></tr>
</table></div>
<p><strong>Problemas que resuelve:</strong></p>
<ul>
<li><strong>Sobreventa</strong> (dos personas con el mismo asiento): el lock exclusivo serializa la reserva.</li>
<li><strong>Asientos trabados para siempre</strong> por usuarios que abandonan o servidores que caen: las reservas vencen solas.</li>
<li><strong>Deadlock</strong> entre dos usuarios que piden los mismos asientos en distinto orden (A1, A2 y A2, A1): se lockea siempre por id, así que no hay espera circular.</li>
<li><strong>Cobro sin entrada, o entrada sin cobro:</strong> el 2PC confirma la venta y el cobro juntos, o ninguno.</li>
</ul>`,
    R.twopl,
    R.twopc,
    R.pasajes,
  ),

  aviones: part(
    `<p>Es el mismo problema que el de las entradas, con una diferencia: algunos asientos tienen un <strong>cargo extra</strong> que se cobra aparte. Si se cobra el pasaje y falla el cargo extra, el pasajero queda con un pasaje a medias: el cargo extra tiene que confirmarse <strong>atómicamente</strong> con el resto.</p>
<p><strong>Entidades:</strong> usuario, servicio de órdenes (coordinador), servicio de asientos, pago de la tarifa, servicio de cargos extra y worker de vencimientos.</p>
<ol>
<li><strong>Elegir asiento:</strong> transacción corta con lock exclusivo (2PL estricto) que pasa el asiento a RESERVADO con vencimiento; si son varios, se lockean en orden de id.</li>
<li><strong>Checkout con 2PC:</strong> participantes: asientos y pago de la tarifa, más el servicio de cargos extra si el asiento lo tiene. COMMIT solo si todos votan YES.</li>
<li><strong>Vencimientos</strong> con un worker y actualizaciones condicionales, como en el de las entradas.</li>
</ol>
<p>Caso de falla: asiento con cargo extra, y el cargo extra rechazado.</p>
${DG.aviones}
<div class="tablewrap"><table>
<tr><th>Caso</th><th>Qué pasa</th></tr>
<tr><td>✅ Asiento común</td><td>2PC con dos participantes (asientos, tarifa): dos YES → COMMIT, asiento VENDIDO, pasaje emitido.</td></tr>
<tr><td>✅ Asiento con cargo extra</td><td>2PC con tres participantes; tres YES → COMMIT: se vende el asiento y se capturan juntos la tarifa y el cargo extra.</td></tr>
<tr><td>❌ Cargo extra rechazado</td><td>El servicio de cargos vota NO → ABORT para todos: se anula la autorización de la tarifa (no se cobra nada) y el asiento vuelve a LIBRE. No queda ningún pasaje a medias.</td></tr>
<tr><td>❌ El usuario abandona al ver el cargo</td><td>No hay checkout: la reserva vence y el worker libera el asiento.</td></tr>
<tr><td>❌ Dos usuarios, el mismo asiento</td><td>El lock de fila serializa: el segundo lo ve RESERVADO y elige otro.</td></tr>
</table></div>`,
    R.pasajes,
    R.twopc,
  ),

  hotel: part(
    `<p>La particularidad: una reserva ocupa una habitación <strong>varias noches</strong>, y dos reservas cuyos rangos se superponen compiten por las noches en común. El recurso es el par <strong>(habitación, noche)</strong>.</p>
<p><strong>Entidades:</strong> usuario, servicio de reservas (coordinador), inventario de habitaciones (una fila por habitación y noche), pasarela de pagos y worker de vencimientos.</p>
<ol>
<li><strong>Reserva temporal (lock pesimista corto):</strong> en una transacción se toman locks exclusivos sobre todas las noches del rango, <strong>en orden</strong> (habitación, fecha). Si alguna noche no está libre se aborta todo: o se retienen todas las noches o ninguna. Si están libres, pasan a PENDIENTE con vencimiento (15 minutos) y se hace commit.</li>
<li><strong>Checkout con 2PC:</strong> inventario (vota YES si la retención sigue vigente) y pagos (YES si autoriza). Con dos YES, las noches pasan a CONFIRMADA y se captura el cobro.</li>
<li><strong>Vencimientos:</strong> el worker libera las PENDIENTE vencidas con una actualización condicional.</li>
</ol>
<p>Flujo de éxito:</p>
${DG.hotel}
<div class="tablewrap"><table>
<tr><th>Caso</th><th>Qué pasa</th></tr>
<tr><td>✅ Reserva normal</td><td>El flujo del diagrama: noches PENDIENTE, 2PC con dos YES, reserva CONFIRMADA y cobro capturado.</td></tr>
<tr><td>✅ Rangos superpuestos</td><td>Ana pide la 12 del 10 al 12 y Beto del 11 al 13: compiten por la noche del 11. Como los dos lockean en orden de fecha, el segundo espera (no hay espera circular) y al entrar ve la noche ocupada: aborta su retención entera y se le ofrece otra habitación. Nadie queda con una reserva parcial.</td></tr>
<tr><td>❌ Pago rechazado</td><td>Pagos vota NO → ABORT: no se cobra nada y las noches vuelven a LIBRE (o siguen PENDIENTE hasta vencer, para reintentar con otra tarjeta).</td></tr>
<tr><td>❌ Timeout</td><td>Si el usuario no paga a tiempo, la retención vence y el worker la libera. Si la pasarela no responde, el coordinador no recibe su voto a tiempo y decide ABORT; si la pasarela llegó a autorizar, la autorización se anula. El cobro es idempotente y nunca se captura sin COMMIT.</td></tr>
</table></div>`,
    R.twopl,
    R.twopc,
  ),

  colectivos: part(
    `<p><strong>Esquema:</strong> el recurso es un asiento de un viaje, <strong>(viaje, asiento)</strong>. Entidades: pasajero (web), servicio de pasajes (coordinador), inventario de asientos, pasarela de pagos y worker de vencimientos.</p>
<ol>
<li>El pasajero busca viajes: es una <strong>lectura</strong> de disponibilidad sin locks; solo informa, y se vuelve a chequear al reservar.</li>
<li>Elige el asiento: <strong>transacción corta</strong> con lock exclusivo sobre la fila del asiento (2PL estricto). Si está LIBRE pasa a RESERVADO con vencimiento de 10 minutos; commit y se suelta el lock.</li>
<li>Paga: <strong>2PC</strong> entre el inventario (YES si la reserva sigue vigente) y pagos (YES si autoriza el cobro). COMMIT: el asiento pasa a VENDIDO y se emite el boleto.</li>
<li>Si no paga a tiempo, el worker libera el asiento.</li>
</ol>
<p>Dos pasajeros sobre el mismo viaje:</p>
${DG.colectivos}
<div class="tablewrap"><table>
<tr><th>Caso</th><th>Qué pasa</th></tr>
<tr><td>✅ Compra normal</td><td>Reserva, 2PC con dos YES, asiento VENDIDO y boleto emitido.</td></tr>
<tr><td>✅ Dos pasajeros, asientos distintos del mismo viaje</td><td>Los locks son por asiento, no por viaje: las dos compras avanzan en paralelo sin esperarse.</td></tr>
<tr><td>❌ Dos pasajeros, el mismo asiento</td><td>El segundo espera el lock y, al tomarlo, ve el asiento RESERVADO: recibe "no disponible" y elige otro (en el diagrama, B se queda con el 15). Nunca se vende dos veces.</td></tr>
<tr><td>❌ Tarjeta rechazada o banco que no responde</td><td>Pagos vota NO (o vence el timeout del coordinador) → ABORT: el asiento vuelve a LIBRE y no se cobra nada.</td></tr>
</table></div>`,
    R.twopl,
    R.twopc,
  ),

  restaurante: part(
    `${sub('1. Problemas al reservar a la vez en el mismo restaurante')}
<ul>
<li><strong>Sobreventa (race condition):</strong> dos clientes ven libre la última mesa para 4 a las 21 y los dos la reservan (consultar y después escribir, sin sincronizar).</li>
<li><strong>Lost update</strong> sobre un contador de mesas disponibles, si se lee, se resta y se escribe sin exclusión mutua.</li>
<li><strong>Mesas trabadas:</strong> si se toma un lock al elegir y se lo mantiene mientras el cliente paga, un cliente lento o que abandona (o un servidor que se cae) deja la mesa bloqueada.</li>
<li><strong>Deadlock:</strong> si una reserva grande junta varias mesas y dos reservas las lockean en distinto orden.</li>
<li><strong>Inconsistencia con el pago:</strong> mesa confirmada sin pago, o pago cobrado sin mesa (si el pago llega cuando la reserva ya venció).</li>
</ul>
${sub('2. Solución')}
<ol>
<li><strong>Reservar (transacción corta, lock pesimista):</strong> lock exclusivo sobre las mesas de ese restaurante, fecha y turno (<code>SELECT … FOR UPDATE</code>, en orden de id); se elige una mesa libre con capacidad suficiente, pasa a <strong>PENDIENTE</strong> con dueño y <code>expires = now + 5 min</code>, y commit. El lock dura milisegundos, no 5 minutos.</li>
<li><strong>Confirmar:</strong> con el pago aprobado, una actualización condicional <code>PENDIENTE → CONFIRMADA … WHERE owner = c AND expires &gt; now</code>. Si no actualiza ninguna fila, la reserva ya venció: se devuelve el pago.</li>
<li><strong>Vencer:</strong> un worker pasa a LIBRE las PENDIENTE vencidas, con la condición opuesta. Confirmar y vencer compiten por la misma fila: gana exactamente uno.</li>
</ol>
${DG.restaurante}
${sub('3. Casos')}
<div class="tablewrap"><table>
<tr><th>Caso</th><th>Qué pasa</th></tr>
<tr><td>Dos reservas de la última mesa</td><td>Las dos transacciones piden el lock de la mesa; la segunda <strong>espera</strong>. La primera la pasa a PENDIENTE y hace commit. La segunda toma el lock, ve que ya no está libre y responde "sin disponibilidad" (u ofrece otro horario o lista de espera). Nunca hay dos reservas sobre la misma mesa.</td></tr>
<tr><td>Falla del servidor con mesas lockeadas</td><td>Si cae <strong>durante</strong> la transacción corta, esta nunca hizo commit: al recuperarse, la base la deshace con su log y los locks desaparecen (no sobreviven a la transacción). Si cae <strong>después</strong>, la mesa quedó PENDIENTE con vencimiento, sin ningún lock abierto, y el worker la libera a los 5 minutos si nadie paga. En ningún caso queda trabada para siempre.</td></tr>
<tr><td>Timeout en el pago</td><td>Si la pasarela no responde a tiempo, no se confirma; a los 5 minutos la reserva vence y la mesa vuelve a LIBRE. Si el pago se aprueba tarde, la confirmación condicional falla (ya venció) y se <strong>reembolsa</strong>; si llega a tiempo, gana la confirmación y el worker no la toca. El pago lleva una clave de idempotencia para que un reintento no cobre dos veces.</td></tr>
</table></div>`,
    R.twopl,
    R.elegir,
  ),

  vehiculos: part(
    `${sub('Problemas de concurrencia')}
<ul>
<li><strong>Dos usuarios, el mismo vehículo:</strong> los dos piden la misma zona, horario y tipo; si el sistema busca "el primer vehículo libre" sin sincronizar, a los dos les asigna el mismo.</li>
<li><strong>Vencimiento del pago:</strong> el vehículo queda retenido 8 minutos; hay que liberarlo si no se paga, y no liberarlo si el pago llegó.</li>
<li><strong>Caída del servidor después de asignar:</strong> la asignación no puede perderse (el usuario está pagando) ni quedar retenida para siempre.</li>
</ul>
${sub('Solución')}
<p>Como se reserva para un horario, el recurso no es el vehículo entero sino el par <strong>(vehículo, horario)</strong>, como el par (habitación, noche) del hotel: una fila por combinación, cada una con su estado. El mismo vehículo puede estar RESERVADO a las 10 y LIBRE a las 14.</p>
<ol>
<li><strong>Asignar (transacción corta):</strong> <code>SELECT … WHERE zone = z AND type = t AND slot = s AND state = LIBRE … FOR UPDATE SKIP LOCKED LIMIT 1</code> toma un lock exclusivo sobre la fila de un vehículo libre en ese horario, salteando las que otra transacción está asignando en ese momento (así no se esperan entre sí). La pasa a <strong>ASIGNADO</strong> con usuario y <code>expires = now + 8 min</code>, y hace commit.</li>
<li><strong>Pagar:</strong> confirmación condicional <code>ASIGNADO → RESERVADO … WHERE user = u AND expires &gt; now</code>.</li>
<li><strong>Vencer:</strong> un worker pasa a LIBRE las filas ASIGNADO vencidas, con la condición opuesta.</li>
</ol>
${sub('Las tres situaciones')}
<div class="tablewrap"><table>
<tr><th>Situación</th><th>Qué pasa</th></tr>
<tr><td>Dos usuarios, el mismo vehículo</td><td>El lock de la fila (vehículo, horario) hace que se asigne en una sola transacción a la vez: la primera la asigna; la segunda la saltea (SKIP LOCKED) o, si espera, al tomar el lock ya la ve en ASIGNADO y busca otro vehículo. Si no queda ninguno en ese horario, "sin disponibilidad".</td></tr>
<tr><td>Expira el plazo de pago</td><td>A los 8 minutos el worker lo libera. Si el pago llega justo después, la confirmación condicional falla y se reembolsa (o se intenta asignar otro vehículo). Si llega antes, el worker no lo encuentra vencido. Entre los dos, gana uno solo.</td></tr>
<tr><td>Se cae el servidor después de asignar</td><td>La asignación hizo commit: está en el <strong>log</strong> de la base y sobrevive a la caída (durabilidad). Al volver, el usuario puede pagar si todavía está en plazo; si no, el worker lo libera al vencer. Si se cayó <strong>antes</strong> del commit, la transacción se deshace y el vehículo sigue LIBRE. Como el vencimiento es un dato guardado y no un timer en memoria, no se pierde con la caída.</td></tr>
</table></div>`,
    R.twopl,
    R.impl,
  ),

  tiendaActores: part(
    `<p><strong>Actores:</strong></p>
<ul>
<li><strong>OrderSupervisor:</strong> recibe los pedidos nuevos, crea un actor por pedido y lo supervisa: si uno falla, lo reinicia (uno por uno, sin tocar a los demás).</li>
<li><strong>OrderProcessor</strong> (uno por pedido): lleva el pedido por sus estados (CREADO → RESERVADO → PAGADO → CONFIRMADO, o CANCELADO) como una <strong>saga</strong>: cada paso es un mensaje y cada paso tiene su compensación.</li>
<li><strong>Inventory</strong> (uno por depósito o grupo de productos): dueño del stock. Como procesa un mensaje a la vez, dos pedidos no pueden llevarse la misma última unidad: el mailbox es la exclusión mutua.</li>
<li><strong>PaymentGateway:</strong> habla con el procesador de pagos externo, con timeouts, reintentos y <strong>circuit breaker</strong> (si el externo falla seguido, corta un rato en lugar de seguir esperándolo).</li>
<li><strong>Persistence:</strong> guarda cada cambio de estado del pedido en almacenamiento estable (un log de eventos) antes de seguir.</li>
</ul>
${DG.tiendaActores}
<p>El cliente le manda <code>NuevoPedido(7, items)</code> al supervisor:</p>
${DG.tiendaSeq}
<p><strong>Mensajes:</strong> <code>NuevoPedido(id, items)</code>; <code>Reservar(id, items)</code> → <code>Reservado(id)</code> o <code>SinStock(id)</code>; <code>Cobrar(id, monto, clave)</code> → <code>PagoOk(id)</code> o <code>PagoRechazado(id)</code>; <code>Confirmar(id)</code>; <code>Liberar(id)</code> (compensación); <code>Guardar(id, estado)</code> → <code>Guardado(id)</code>.</p>
<p><strong>Resiliencia:</strong></p>
<ul>
<li><strong>Supervisión:</strong> un actor que falla se reinicia ("let it crash") y retoma desde su último estado guardado.</li>
<li><strong>Timeouts</strong> en cada espera (en Actix, <code>ctx.run_later</code>): si Inventory o Pagos no responden, se reintenta con backoff o se cancela el pedido.</li>
<li><strong>Compensaciones:</strong> si el pago falla, <code>Liberar(id)</code> devuelve el stock reservado. No hacen falta locks distribuidos ni 2PC entre actores.</li>
<li><strong>Idempotencia:</strong> el cobro lleva una clave (el id del pedido), así un reintento después de un timeout no cobra dos veces. <code>Reservar</code> funciona igual: Inventory recuerda qué pedidos ya reservaron y, si le llega uno repetido, contesta <code>Reservado</code> sin descontar stock otra vez.</li>
</ul>
<p><strong>Persistencia y recuperación:</strong> cada transición se guarda antes de avanzar (el OrderProcessor espera el <code>Guardado</code>), como en un write-ahead log. Si el sistema se cae, al levantarse el OrderSupervisor le pide a Persistence los pedidos sin terminar, recrea un OrderProcessor por cada uno, y cada uno sigue desde su último estado guardado (en su <code>started</code>).</p>`,
    R.actores,
    R.actix,
    R.impl,
  ),

  supermercado: part(
    `<p>En hora pico, muchas cajas (y pedidos online) actualizan al mismo tiempo el stock de los <strong>mismos productos</strong> populares: alta contención sobre pocas filas, con transacciones cortas y muchas escrituras.</p>
<div class="tablewrap"><table>
<tr><th></th><th>Ventajas en el supermercado</th><th>Desventajas en el supermercado</th></tr>
<tr><td>2PL</td><td>Con conflictos frecuentes, <strong>esperar</strong> es más barato que abortar: no se pierde trabajo. Garantiza serializabilidad: el stock nunca queda mal.</td><td>Esperas por los locks de los productos más vendidos; posibles deadlocks (dos cajas con los mismos productos en distinto orden).</td></tr>
<tr><td>Timestamps</td><td>Sin locks ni deadlocks.</td><td>Con tanta contención, muchas transacciones llegan "tarde" a un dato y se abortan; al reiniciarse con un timestamp nuevo vuelven a chocar.</td></tr>
<tr><td>Optimista</td><td>Sin locks: muy rápido si los conflictos son raros.</td><td>Justo el caso malo: en hora pico la validación falla seguido, se descarta el trabajo hecho y se reintenta; una venta grande puede no confirmar nunca (starvation).</td></tr>
</table></div>
<p><strong>Elección: 2PL estricto.</strong> Con alta contención es el único de los tres que no desperdicia trabajo: las transacciones esperan en lugar de abortar. Las transacciones de una venta son cortas, así que las esperas también. Para evitar deadlocks, los locks de los productos se toman <strong>en orden de id</strong> (o se aplica wait-die), y el modo estricto (liberar recién en el commit) evita lecturas sucias y abortos en cascada.</p>`,
    R.elegir,
    R.twopl,
  ),

  turnos: part(
    `${sub('b) Ventajas y desventajas en el sistema de turnos')}
<p>Características: muchas <strong>lecturas</strong> (consultar disponibilidad), escrituras cortas (confirmar un turno) y <strong>picos de contención</strong> a primera hora sobre los mismos turnos.</p>
<div class="tablewrap"><table>
<tr><th></th><th>Ventajas</th><th>Desventajas</th></tr>
<tr><td>2PL</td><td>Las lecturas toman locks compartidos y no se bloquean entre sí; confirmar toma un lock exclusivo sobre el turno, así que <strong>nunca hay doble reserva</strong>. En el pico, el que llega segundo espera milisegundos en lugar de perder su trabajo.</td><td>Un lector largo frena a quien quiere confirmar ese turno; puede haber deadlocks (se previenen con orden o wait-die); si se pasa de lock compartido a exclusivo sobre el mismo turno, dos transacciones pueden trabarse entre sí.</td></tr>
<tr><td>Timestamps</td><td>Sin deadlocks; las lecturas no bloquean.</td><td>En el pico, muchos pacientes tocan el mismo turno: las transacciones que llegan tarde se abortan y reinician, y el paciente ve errores y reintentos justo cuando más carga hay.</td></tr>
<tr><td>Optimista</td><td>Ideal para las consultas (sin locks); fuera del pico casi no hay conflictos.</td><td>En el pico, la validación falla para todos menos uno de los que eligieron el mismo turno: mucho trabajo descartado y reintentos.</td></tr>
</table></div>
${sub('c) Recomendación: 2PL estricto')}
<ul>
<li><strong>Consistencia:</strong> lo central es que un turno no se asigne dos veces. Con el lock exclusivo sobre el turno, la segunda confirmación espera y al entrar lo ve ocupado.</li>
<li><strong>Contención:</strong> en las horas pico, esperar un lock corto cuesta menos que abortar y reintentar, que es lo que harían timestamps y optimista.</li>
<li><strong>Rendimiento:</strong> las consultas no se bloquean entre sí (locks compartidos), o directamente se leen sin lock y la confirmación <strong>vuelve a chequear</strong> la disponibilidad con el lock exclusivo (<code>SELECT … FOR UPDATE</code>). Tomar el exclusivo de entrada al confirmar evita el deadlock por conversión de compartido a exclusivo.</li>
<li><strong>Deadlocks:</strong> una confirmación toca un solo turno (o varios en orden fijo), y con transacciones cortas más un timeout o wait-die no quedan trabas.</li>
</ul>`,
    R.elegir,
    R.twopl,
    R.occ,
  ),

  bicis: part(
    `<p><strong>Supuestos</strong> (conviene escribirlos): la estación arranca llena, con 5 bicis, y en este ejercicio los usuarios retiran bicis y no las devuelven a esta estación.</p>
${sub('5.1 · El modelo')}
<div class="tablewrap"><table>
<tr><th>Lugar</th><th>Significado</th><th>M₀</th></tr>
<tr><td><code>disp</code></td><td>Bicis disponibles en la estación</td><td>5</td></tr>
<tr><td><code>libres</code></td><td>Anclajes libres (capacidad − bicis)</td><td>0</td></tr>
</table></div>
<div class="tablewrap"><table>
<tr><th>Transición</th><th>Consume</th><th>Produce</th></tr>
<tr><td><code>retirar</code></td><td>1 de disp</td><td>1 en libres</td></tr>
<tr><td><code>reponer</code> (el camión)</td><td><strong>3 de libres</strong> (arco de peso 3) · <strong>arco inhibidor desde disp</strong></td><td><strong>3 en disp</strong> (arco de peso 3)</td></tr>
</table></div>
${DG.bicis}
<p>Es una red <strong>general</strong> (arcos de peso 3) con <strong>arco inhibidor</strong>. Cada acción del enunciado es una transición, y el disparo es atómico. Grafo de alcance, con marcados (disp, libres):</p>
${DG.bicisGrafo}
<p>Son 6 marcados y ninguno es muerto; después de la primera reposición la red cicla entre (3,2), (2,3), (1,4) y (0,5). Está acotada (disp ≤ 5) y es viva, pero no es reversible: sin devoluciones nunca vuelve a tener 5 bicis.</p>
${sub('5.2 · Las garantías')}
<ul>
<li><strong>No se puede retirar con la estación vacía:</strong> <code>retirar</code> tiene un arco de entrada desde <code>disp</code>; si <span class="formula">M(disp) = 0</span>, no está habilitada.</li>
<li><strong>El camión solo repone con la estación vacía:</strong> el arco inhibidor desde <code>disp</code> hace que <code>reponer</code> solo esté habilitada si <span class="formula">M(disp) = 0</span>; mientras quede una bici, no puede actuar. Y repone exactamente 3, por el peso del arco.</li>
<li><strong>Nunca se supera la capacidad:</strong> invariante <span class="formula">disp + libres = 5</span>. Cuando disp = 0 hay 5 anclajes libres, así que <code>reponer</code> siempre puede tomar sus 3.</li>
</ul>
<span class="warn">Si se agregan devoluciones, tienen que consumir un token de <code>libres</code> (<code>devolver</code>: 1 de libres → 1 en disp). Sin el lugar <code>libres</code>, que es como lo modela el apunte, una devolución puede dejar la estación con más de 5 bicis.</span>`,
    R.inhib,
    R.grafo,
  ),

  carga: part(
    `<p>Está resuelto completo, con el grafo interactivo, en el tema de la estación de carga. El modelo, en resumen:</p>
<div class="tablewrap"><table>
<tr><th>Lugar</th><th>Significado</th><th>M₀</th></tr>
<tr><td><code>esp</code></td><td>Vehículos esperando para cargar (3, así se pone a prueba el límite de 2)</td><td>3</td></tr>
<tr><td><code>lib</code></td><td>Surtidores libres (regla 1)</td><td>2</td></tr>
<tr><td><code>carg</code></td><td>Vehículos cargando</td><td>0</td></tr>
<tr><td><code>cupo</code></td><td>Cargas que todavía se pueden iniciar antes del mantenimiento (regla 2)</td><td>4</td></tr>
<tr><td><code>fin</code></td><td>Cargas finalizadas desde el último mantenimiento</td><td>0</td></tr>
</table></div>
<div class="tablewrap"><table>
<tr><th>Transición</th><th>Consume</th><th>Produce</th></tr>
<tr><td><code>t1</code> · iniciar carga</td><td>esp, lib, cupo</td><td>carg</td></tr>
<tr><td><code>t2</code> · finalizar carga</td><td>carg</td><td>esp, lib, fin</td></tr>
<tr><td><code>t3</code> · mantenimiento</td><td><strong>4 de fin</strong> (peso 4) · <strong>inhibidor desde carg</strong></td><td><strong>4 en cupo</strong> (peso 4)</td></tr>
</table></div>
${DG.carga}
<p><strong>5.2</strong> · Una ejecución, con marcados (esp, lib, carg, cupo, fin):</p>
<span class="rust">M0 (3,2,0,4,0) -t1-&gt; (2,1,1,3,0) -t1-&gt; (1,0,2,2,0)   lib = 0: t1 deshabilitada
   -t2-&gt; (2,1,1,2,1) -t2-&gt; (3,2,0,2,2)
   -t1-&gt; (2,1,1,1,2) -t1-&gt; (1,0,2,0,2)                 cupo = 0: no se inician más cargas
   -t2-&gt; (2,1,1,0,3) -t2-&gt; (3,2,0,0,4)                 solo t3 habilitada
   -t3-&gt; (3,2,0,4,0) = M0</span>
<p><strong>5.3</strong> · El mantenimiento solo ocurre sin vehículos cargando por dos razones: el <strong>arco inhibidor</strong> desde <code>carg</code> (t3 solo está habilitada si <span class="formula">M(carg) = 0</span>) y el <strong>invariante</strong> <span class="formula">cupo + carg + fin = 4</span>: t3 necesita fin = 4, lo que fuerza carg = 0 y cupo = 0, así que la estación ya está vacía y no se pueden iniciar cargas. Por la atomicidad del disparo, no puede colarse un t1 entre que t3 mira <code>carg</code> y se ejecuta.</p>
<span class="warn">El modelo del apunte (Pdisp = 2, Pcargando, Pcont = 4, y el mantenimiento con inhibidor solo desde Pcargando y 4 tokens de salida hacia Pcont) deja disparar el mantenimiento al principio, con nadie cargando y sin ninguna carga hecha, y entonces Pcont pasa a 8. Falta exigir que se hayan completado las 4 cargas: un inhibidor desde Pcont o, como acá, un arco de peso 4 desde el lugar de cargas finalizadas.</span>`,
    R.carga,
    R.inhib,
  ),

  robots: part(
    `<p><strong>Entidades:</strong></p>
<ul>
<li><strong>Router de pedidos</strong> (actor): recibe cada pedido, calcula la tienda más cercana a la dirección y se lo envía.</li>
<li><strong>Tienda</strong> (actor, una por tienda): recibe pedidos y los reparte entre sus robots libres, con una cola de pendientes.</li>
<li><strong>Robot</strong> (actor, varios por tienda): arma un pedido; para cada producto tiene que entrar al stock de ese producto.</li>
<li><strong>Stock de un producto</strong> (actor, uno por producto y tienda): el recurso compartido, y a la vez el <strong>coordinador</strong> de su propia exclusión mutua.</li>
</ul>
${DG.robotsActores}
<p><strong>Exclusión mutua: algoritmo centralizado</strong>, con el actor Stock como coordinador de su producto. El robot le manda REQUEST; si nadie está adentro, Stock responde GRANT; si no, encola el pedido. Al terminar, el robot manda RELEASE y Stock le da GRANT al primero de la cola (FIFO: sin starvation). Son 3 mensajes por acceso.</p>
${DG.robotsSeq}
<ul>
<li><strong>Por qué centralizado:</strong> el coordinador aparece naturalmente (el stock de un producto vive en un lugar), son pocos robots por tienda en una red local, y cuesta 3 mensajes por acceso contra 2(n − 1) de Ricart-Agrawala. Cada producto tiene su propio coordinador, así que dos robots con productos distintos no se esperan.</li>
<li><strong>Deadlock:</strong> si un robot necesita varios productos, los pide <strong>en orden de id</strong> y los suelta al final, así no hay espera circular. Más simple todavía: que el robot pida "sacar k unidades" en un solo mensaje y Stock lo procese de una vez; el mailbox ya serializa los pedidos, y la exclusión mutua la da el propio modelo de actores.</li>
<li><strong>Fallas:</strong> si un robot muere con el GRANT, Stock usa un <strong>timeout</strong> (un lease): si no recibe RELEASE a tiempo, recupera el acceso y se lo da al siguiente. Pero el robot podría estar lento y no muerto. Por eso el GRANT dice hasta cuándo vale, y el robot lo renueva o sale antes de que venza; además lleva un número que crece, y Stock rechaza lo que llegue con uno viejo. Así, un robot atrasado no toca el stock cuando el turno ya es de otro.</li>
</ul>
<p><strong>Mensajes:</strong> <code>Pedido(id, dirección, items)</code> del router a la tienda; <code>Armar(pedido)</code> de la tienda a un robot; <code>Request</code>, <code>Grant(n, vence)</code> y <code>Release(n, unidades)</code> entre robot y stock; <code>PedidoListo(id)</code> del robot a la tienda.</p>`,
    R.em,
    R.actores,
  ),

  drones: part(
    `<p><strong>Supuestos</strong> (conviene escribirlos): cada misión despega y aterriza como una unidad, así que hay un despegue y un aterrizaje por misión, también en el mapeo (sus 2 drones salen juntos). Como no se modela la identidad, los drones y las baterías en vuelo no tienen lugares propios: un token en <code>vueloR</code> representa 1 dron y 1 batería, y uno en <code>vueloM</code>, 2 y 2.</p>
${sub('1.1 a) a c) Lugares, transiciones y marca inicial')}
<div class="tablewrap"><table>
<tr><th>Lugar</th><th>Significado</th><th>M₀</th></tr>
<tr><td><code>drones</code></td><td>Drones disponibles en la base</td><td>3</td></tr>
<tr><td><code>cargadas</code></td><td>Baterías cargadas, listas para asignar</td><td>3</td></tr>
<tr><td><code>descargadas</code></td><td>Baterías descargadas, esperando un cargador</td><td>0</td></tr>
<tr><td><code>recarga</code></td><td>Baterías recargándose</td><td>0</td></tr>
<tr><td><code>cargadores</code></td><td>Cargadores libres</td><td>2</td></tr>
<tr><td><code>pista</code></td><td>Pista libre</td><td>1</td></tr>
<tr><td><code>vueloR</code></td><td>Misiones de reconocimiento en vuelo</td><td>0</td></tr>
<tr><td><code>vueloM</code></td><td>Misiones de mapeo en vuelo</td><td>0</td></tr>
</table></div>
<div class="tablewrap"><table>
<tr><th>Transición</th><th>Consume</th><th>Produce</th></tr>
<tr><td><code>despegaR</code> · despega un reconocimiento</td><td>drones, cargadas, pista</td><td>vueloR, pista</td></tr>
<tr><td><code>aterrizaR</code> · aterriza un reconocimiento</td><td>vueloR, pista</td><td>drones, descargadas, pista</td></tr>
<tr><td><code>despegaM</code> · despega un mapeo</td><td><strong>2 de drones</strong> y <strong>2 de cargadas</strong> (arcos de peso 2), pista</td><td>vueloM, pista</td></tr>
<tr><td><code>aterrizaM</code> · aterriza un mapeo</td><td>vueloM, pista</td><td><strong>2 en drones</strong> y <strong>2 en descargadas</strong> (peso 2), pista</td></tr>
<tr><td><code>iniRecarga</code> · empieza una recarga</td><td>descargadas, cargadores</td><td>recarga</td></tr>
<tr><td><code>finRecarga</code> · termina una recarga</td><td>recarga</td><td>cargadas, cargadores</td></tr>
</table></div>
${DG.drones}
<p>Los arcos sin aclaración tienen peso 1. Marca inicial: <span class="formula">M₀ = (drones 3, cargadas 3, descargadas 0, recarga 0, cargadores 2, pista 1, vueloR 0, vueloM 0)</span>.</p>
<p>Es una red <strong>general</strong> por los arcos de peso 2: <code>despegaM</code> toma los 2 drones y las 2 baterías en un único disparo atómico, que es lo que pide "simultáneamente". Si los tomara de a uno habría retención y espera: tres mapeos con un dron y una batería cada uno se quedarían esperándose para siempre.</p>
${sub('1.1 d) La pista y los cargadores')}
<ul>
<li><strong>Pista:</strong> un lugar con 1 token. Cada despegue y cada aterrizaje lo toma y lo devuelve en el mismo disparo (un arco de ida y uno de vuelta). Así nunca hay dos despegues o aterrizajes a la vez, pero la pista no queda tomada durante el vuelo. Si una misión se quedara con la pista hasta aterrizar, solo podría haber una misión en el aire: esa sería la exclusión mutua artificial que el enunciado prohíbe. Con disparos de a uno, la atomicidad ya alcanza; el lugar lo hace explícito y lo sigue garantizando aunque se disparen transiciones independientes a la vez.</li>
<li><strong>Cargadores:</strong> un lugar con 2 tokens. <code>iniRecarga</code> toma uno y <code>finRecarga</code> lo devuelve; como el inicio y el fin son eventos distintos, el cargador sí queda ocupado entre los dos, y nunca hay más de 2 recargas a la vez.</li>
<li>Las recargas no tocan la pista ni los lugares de vuelo, así que se puede recargar con misiones en el aire, y ningún lugar lo usan todas las transiciones: no hay un recurso ficticio que serialice el sistema. Una batería en <code>recarga</code> no está en <code>cargadas</code>, así que no se puede asignar a una misión.</li>
</ul>
<p><strong>Invariantes</strong>, que se cumplen en todo marcado alcanzable y sirven para lo que sigue:</p>
<ul>
<li>Drones: <span class="formula">drones + vueloR + 2·vueloM = 3</span></li>
<li>Baterías: <span class="formula">cargadas + descargadas + recarga + vueloR + 2·vueloM = 3</span></li>
<li>Cargadores: <span class="formula">cargadores + recarga = 2</span>, y pista: <span class="formula">pista = 1</span></li>
</ul>
${sub('1.2 a) ¿Puede quedar sin transiciones habilitadas?')}
<p><strong>No.</strong> Supongamos un marcado sin ninguna transición habilitada:</p>
<ol>
<li><code>finRecarga</code> no está habilitada, así que <code>recarga = 0</code>, y por el invariante, <code>cargadores = 2</code>.</li>
<li><code>iniRecarga</code> no está habilitada con 2 cargadores libres, así que <code>descargadas = 0</code>.</li>
<li>La pista siempre está libre, así que si no se puede aterrizar es porque no hay nada en vuelo: <code>vueloR = vueloM = 0</code>.</li>
<li>Entonces, por los invariantes, <code>drones = 3</code> y <code>cargadas = 3</code>, y <code>despegaR</code> está habilitada. Contradicción.</li>
</ol>
<p>Intuitivamente: todo recurso ocupado se libera sin necesitar nada más. Una misión en vuelo siempre puede aterrizar, porque la pista nunca queda tomada, y una recarga en curso siempre puede terminar. El grafo de alcance lo confirma: tiene 23 marcados, ninguno muerto, y desde todos se puede volver a M₀, así que la red es reversible y viva.</p>
${sub('1.2 b) ¿Y la starvation del mapeo?')}
<p><strong>No.</strong> La ausencia de deadlock es una propiedad de <strong>safety</strong>: dice que el sistema siempre puede hacer algo, no que cada misión progrese. Que un mapeo llegue a despegar es de <strong>liveness</strong> (ausencia de starvation). Un mapeo necesita 2 drones y 2 baterías cargadas <strong>al mismo tiempo</strong>, y los reconocimientos pueden impedirlo para siempre. Con los marcados como (drones, cargadas, descargadas, recarga · vueloR):</p>
<span class="rust">M0  (3, 3, 0, 0 · 0)                  despegaM habilitada
    -despegaR-&gt;   (2, 2, 0, 0 · 1)
    -despegaR-&gt;   (1, 1, 0, 0 · 2)    dos reconocimientos en vuelo
    -aterrizaR-&gt;  (2, 1, 1, 0 · 1)    hay 2 drones, pero 1 sola batería cargada
    -despegaR-&gt;   (1, 0, 1, 0 · 2)
    -iniRecarga-&gt; (1, 0, 0, 1 · 2)
    -finRecarga-&gt; (1, 1, 0, 0 · 2)    igual al de la tercera línea: el ciclo se repite</span>
<p>Desde el tercer marcado, <code>despegaM</code> no vuelve a estar habilitada: nunca hay a la vez 2 drones y 2 baterías cargadas. El sistema nunca se traba, pero el mapeo espera para siempre: <strong>starvation</strong>. Ni siquiera un planificador justo lo evita, porque <code>despegaM</code> no está habilitada en ninguno de esos marcados. Que la red sea viva solo dice que <code>despegaM</code> <em>puede</em> volver a dispararse desde cualquier marcado, no que vaya a hacerlo.</p>
<span class="tip">Para evitarlo hace falta una política que el enunciado deja afuera del modelo: por ejemplo, un lugar "mapeo pendiente" con un arco inhibidor hacia <code>despegaR</code>, para que no despeguen reconocimientos nuevos mientras un mapeo espera.</span>`,
    R.petri,
    R.grafo,
    R.carga,
    R.correcto,
  ),

  canciones: part(
    `${sub('4.1 El diseño')}
<div class="tablewrap"><table>
<tr><th>Actor</th><th>Responsabilidad</th><th>Estado interno</th></tr>
<tr><td><strong>Coordinador</strong> (uno)</td><td>Recibe las operaciones de los editores y las reenvía al actor de la canción; si esa canción todavía no tiene actor, lo crea. Solo enruta: no aplica cambios ni espera respuestas.</td><td><code>songs: id → Addr&lt;Canción&gt;</code> y la dirección de la auditoría.</td></tr>
<tr><td><strong>Canción</strong> (uno por canción)</td><td>Único dueño del estado de su canción. Aplica, consulta y deshace cambios de a uno, en el orden en que llegan a su mailbox; responde al editor y le manda a la auditoría cada cambio confirmado.</td><td><code>id</code>, <code>tracks</code>, <code>metadata</code>, <code>version</code>, <code>history</code> (pila de cambios aplicados, para deshacer) y la dirección de la auditoría.</td></tr>
<tr><td><strong>Auditoría</strong> (uno, o un pool)</td><td>Registra una copia de cada cambio confirmado. Nadie espera su respuesta: si se atrasa, solo se le acumulan mensajes en el mailbox.</td><td>El registro de cambios.</td></tr>
<tr><td><strong>Editor</strong> (uno por usuario conectado)</td><td>Manda operaciones y recibe la confirmación o el rechazo.</td><td>Sus operaciones pendientes, por <code>op_id</code>.</td></tr>
</table></div>
<div class="tablewrap"><table>
<tr><th>Mensaje</th><th>Campos</th><th>De → a</th></tr>
<tr><td><code>AplicarCambio</code></td><td><code>op_id</code>, <code>song_id</code>, <code>data</code>, <code>editor</code> (la dirección para responder)</td><td>Editor → Coordinador → Canción</td></tr>
<tr><td><code>ConsultarVersión</code></td><td><code>op_id</code>, <code>song_id</code>, <code>editor</code></td><td>Editor → Coordinador → Canción</td></tr>
<tr><td><code>DeshacerÚltimoCambio</code></td><td><code>op_id</code>, <code>song_id</code>, <code>editor</code></td><td>Editor → Coordinador → Canción</td></tr>
<tr><td><code>Confirmación</code></td><td><code>op_id</code>, <code>song_id</code>, <code>version</code></td><td>Canción → Editor</td></tr>
<tr><td><code>Rechazo</code></td><td><code>op_id</code>, <code>song_id</code>, <code>reason</code></td><td>Canción → Editor</td></tr>
<tr><td><code>Versión</code></td><td><code>op_id</code>, <code>song_id</code>, <code>version</code></td><td>Canción → Editor</td></tr>
<tr><td><code>CambioConfirmado</code></td><td><code>song_id</code>, <code>op_id</code>, <code>version</code>, <code>data</code></td><td>Canción → Auditoría</td></tr>
</table></div>
${DG.cancionesActores}
<p>Dos editores cambian la misma canción casi a la vez:</p>
${DG.cancionesSeq}
<div class="tablewrap"><table>
<tr><th>Regla</th><th>Cómo se cumple</th></tr>
<tr><td>Cambios a una misma canción, de a uno y en orden de llegada</td><td>Hay un solo actor por canción, y un actor procesa un mensaje por vez, en el orden de su mailbox.</td></tr>
<tr><td>Canciones distintas, en paralelo</td><td>Cada canción es otro actor. Se reparten entre varios Arbiters (hilos) para que corran en paralelo de verdad, y el coordinador solo reenvía, sin esperar a nadie.</td></tr>
<tr><td>Sin memoria mutable compartida</td><td>Cada estado vive en un solo actor, y los mensajes llevan datos inmutables o se mueven (ownership).</td></tr>
<tr><td>Confirmación o rechazo al editor</td><td>Cada operación lleva la dirección del editor, y la canción le responde directamente con su <code>op_id</code>.</td></tr>
<tr><td>Auditoría demorada que no serializa</td><td>La canción le manda <code>CambioConfirmado</code> con <code>do_send</code>, después de confirmar y sin esperar respuesta. Si la auditoría se atrasa, las canciones siguen; si hace falta, se usa un pool (<code>SyncArbiter</code>).</td></tr>
<tr><td>Sin garantía ante caídas</td><td>Lo que estaba en el mailbox de la auditoría se puede perder. El enunciado lo acepta, así que no hace falta persistirlo.</td></tr>
</table></div>
<p><strong>Por qué hace falta el coordinador:</strong></p>
<ul>
<li>No está para sincronizar: el mailbox de cada canción ya hace que sus cambios vayan de a uno y en orden, y dos canciones distintas no tienen nada que sincronizar entre sí.</li>
<li><strong>Encontrar el actor.</strong> La operación trae un <code>song_id</code>, no una dirección. Para mandarle un mensaje a un actor hace falta su <code>Addr</code>, así que alguien tiene que tener el mapa <code>id → Addr&lt;Canción&gt;</code>.</li>
<li><strong>Crearlo una sola vez.</strong> Las canciones aparecen mientras el sistema corre. Si dos editores abrieran la misma canción a la vez y cada uno creara su actor, quedarían dos actores con dos copias del estado: los cambios ya no irían de a uno y las versiones divergirían. Evitarlo sin coordinador obliga a compartir el mapa protegido con un Mutex, que es la memoria mutable compartida que prohíbe el enunciado. El coordinador tiene el mapa como estado privado y procesa un mensaje por vez, así que "¿tiene actor? si no, lo creo" no se puede intercalar.</li>
<li><strong>Sin coordinador</strong> solo se puede si las canciones son fijas y se conocen al arrancar: se crean todos los actores al principio y cada editor recibe el mapa, que como no cambia se puede compartir.</li>
<li><strong>No es un cuello de botella:</strong> serializa el ruteo, no el procesamiento. Por cada mensaje solo busca en el mapa y hace <code>do_send</code>, sin esperar a la canción. Si hiciera falta, el editor puede pedirle la dirección una vez y después hablarle directo a la canción (con el riesgo de que quede vieja si ese actor se detiene o se reinicia), o se reparten las canciones entre varios coordinadores por <code>hash(id) % N</code>.</li>
</ul>
${sub('4.2 El actor Canción')}
<span class="rust">actor Canción
  state (private):
    id, tracks, metadata
    version: integer = 0
    history: stack of (op_id, previous state)      // for undo
    audit: Addr&lt;Auditoría&gt;

  on AplicarCambio { op_id, data, editor }:
    if data can't be applied to the current state:
      editor.send(Rechazo { op_id, id, reason })
      return
    history.push((op_id, (tracks, metadata)))
    apply data to tracks and metadata
    version := version + 1
    editor.send(Confirmación { op_id, id, version })
    audit.send(CambioConfirmado { id, op_id, version, data })      // no waiting

  on ConsultarVersión { op_id, editor }:
    editor.send(Versión { op_id, id, version })

  on DeshacerÚltimoCambio { op_id, editor }:
    if history is empty:
      editor.send(Rechazo { op_id, id, reason: "nothing to undo" })
      return
    (undone, previous) := history.pop()
    (tracks, metadata) := previous
    version := version + 1                         // undoing is a change too
    editor.send(Confirmación { op_id, id, version })
    audit.send(CambioConfirmado { id, op_id, version, data: Deshace(undone) })</span>
<ul>
<li>Deshacer <strong>sube</strong> la versión en lugar de bajarla: si bajara, dos estados distintos tendrían el mismo número, y un editor que había consultado esa versión no se enteraría del cambio.</li>
<li>Guardar el estado previo es lo más simple; si las canciones son grandes, se guarda el cambio inverso.</li>
<li>Como cada operación trae un <code>op_id</code>, el actor puede recordar las últimas que procesó y, si llega una repetida (un editor que reintenta), reenviar la misma respuesta sin aplicarla dos veces.</li>
</ul>
<p><strong>Por qué no hace falta un Mutex:</strong></p>
<ul>
<li>El estado es <strong>privado</strong>: nadie más tiene una referencia a él. Los editores y el coordinador solo tienen la dirección del actor, y la única forma de tocar el estado es mandarle un mensaje.</li>
<li>El actor procesa <strong>un mensaje por vez</strong>: un handler termina antes de que empiece el siguiente, así que nunca hay dos accesos simultáneos al estado ni race conditions. El mailbox hace de exclusión mutua implícita, y además en orden de llegada, que es justo lo que pide la primera regla.</li>
<li>En Actix se ve en los tipos: el handler recibe <code>&amp;mut self</code>, y el framework nunca corre dos handlers del mismo actor a la vez. Los mensajes se mueven (ownership), así que tampoco se comparte memoria con quien los mandó.</li>
</ul>
<span class="warn">Esto vale mientras el handler haga todo el cambio de una vez. Si lanzara un futuro que toca el estado más tarde (por ejemplo con <code>ctx.spawn</code>), entre medio se podrían procesar otros mensajes.</span>`,
    R.actores,
    R.actix,
  ),
};

/* ================================================================ */
/* Los finales                                                      */
/* ================================================================ */

/** los ejercicios resueltos paso a paso, antes de los finales: uno de reservas con transacciones y uno con una red de Petri */
const PASAJES: Final = {
  title: 'Ejercicio resuelto: compra de pasajes con 2PL',
  short: 'Pasajes',
  note: 'Un ejercicio tipo final resuelto paso a paso. Junta two-phase locking, deadlocks y commit en dos fases, y es la base de los ejercicios de reservas que se toman en casi todos los finales.',
  ejs: [
    {
      k: ['diseno'],
      q: 'Una aerolínea vende pasajes online. Comprar implica <strong>reservar el asiento</strong> en el sistema de vuelos y <strong>cobrarle al cliente</strong> en el sistema de pagos, que debita su cuenta y acredita a la aerolínea. Muchos clientes compran al mismo tiempo. Proponer una solución con un modelo de transacciones usando <strong>two-phase locking</strong>.',
      a: ans(
        part(
          `<p><strong>Qué puede salir mal sin control de concurrencia:</strong></p>
<ul>
<li><strong>Overbooking</strong>: dos clientes ven el asiento 12A libre, los dos lo compran y el último pisa al primero (un <em>lost update</em>).</li>
<li><strong>Estado a medias</strong>: se reserva el asiento pero el cobro falla, o se cobra y no queda asiento.</li>
<li><strong>Saldo inconsistente</strong>: dos compras del mismo cliente leen el mismo saldo y debitan una sola vez.</li>
</ul>
<p><strong>1 · La transacción con 2PL estricto</strong> (en un solo sistema, para empezar):</p>
<span class="rust">buy(customer, flight, num, price):
  BEGIN TRANSACTION

  // growing phase: ALL the locks are taken, in a global order
  write_lock(seat[flight, num])
  write_lock(account[customer])
  write_lock(account[airline])
  // locked point: no more locks are taken

  if seat[flight, num].status != FREE:      ABORT   // someone else bought it first
  if account[customer].balance &lt; price:     ABORT   // insufficient funds

  seat[flight, num].status    = SOLD
  seat[flight, num].passenger = customer
  account[customer].balance -= price
  account[airline].balance  += price

  END TRANSACTION   // commit: written to the log (WAL)

  // shrinking phase: in STRICT 2PL only after the commit
  unlock(seat[flight, num], account[customer], account[airline])</span>
<p>Si hay <code>ABORT</code>, se deshacen los cambios leyendo el log hacia atrás y se liberan los locks.</p>
<p><strong>Por qué funciona:</strong></p>
<ul>
<li>Si dos clientes quieren el 12A, el segundo <strong>se bloquea</strong> en <code>write_lock</code> hasta que el primero hace commit. Al entrar ve el asiento <code>SOLD</code> y aborta: no hay overbooking. El chequeo de "está libre" se hace <strong>con el lock tomado</strong>, nunca antes.</li>
<li>2PL garantiza que las transacciones son <strong>serializables</strong>: el resultado es el mismo que si las compras se hubieran hecho de a una, en el orden de sus locked points.</li>
<li>Ser <strong>estricto</strong> (liberar después del commit) evita que otra transacción lea un asiento "vendido" por una compra que después aborta, porque se le rechazó el pago. Así no hay lecturas sucias ni abortos en cascada.</li>
<li>Se toma el <strong>write lock directamente</strong> sobre el asiento. Si dos transacciones tomaran un read lock para mirar y después quisieran pasarlo a write, se esperarían mutuamente: es el deadlock clásico de la conversión de locks.</li>
</ul>
<p><strong>2 · Deadlocks.</strong> 2PL no los evita. Si una familia compra 12A y 12B mientras otra compra 12B y 12A, cada una toma un asiento y espera el otro. Hay tres formas de manejarlo:</p>
<ul>
<li><strong>Orden global de locks</strong>, la más simple: siempre asientos antes que cuentas, los asientos ordenados por número y, entre las cuentas, primero la del cliente y al final la de la aerolínea. Así se rompe la espera circular de Coffman.</li>
<li><strong>Wait-die o wound-wait</strong> con timestamps, si no se puede saber de antemano qué locks se van a necesitar.</li>
<li><strong>Timeout</strong>: si se espera un lock demasiado tiempo, se aborta y se reintenta.</li>
</ul>
<p><strong>3 · Granularidad.</strong> Se lockea <strong>cada asiento</strong>, no el vuelo entero: un lock por vuelo serializaría todas las compras de ese vuelo aunque sean asientos distintos. Las consultas del tipo "mostrar el mapa de asientos" pueden leer sin lock, o con read locks compartidos. Lo importante es que la compra <strong>vuelve a chequear</strong> con el write lock tomado.</p>
<p><strong>4 · El pago está en otro sistema: 2PL + 2PC.</strong> Si vuelos y pagos son sistemas distintos, cada uno aplica 2PL sobre sus propios datos. Para que el asiento y el cobro se confirmen <strong>los dos o ninguno</strong>, el servicio de compras coordina con <strong>two-phase commit</strong>:</p>
<ol>
<li><strong>PREPARE</strong> a los dos. Vuelos toma el lock del asiento, chequea que esté libre, deja la reserva escrita en su log y vota SÍ. Pagos toma el lock de la cuenta, chequea los fondos, lo escribe en su log y vota SÍ. Los dos <strong>se quedan con los locks</strong>.</li>
<li>Si los dos votaron SÍ → <strong>COMMIT</strong>: cada uno aplica los cambios y recién ahí libera los locks (2PL estricto). Si alguno votó NO o no respondió → <strong>ABORT</strong>: los dos deshacen y liberan.</li>
</ol>
<span class="warn">El costo de combinarlos: entre el voto y la decisión, el asiento y la cuenta quedan <strong>bloqueados</strong>. Si el coordinador se cae en ese momento, el asiento queda trabado hasta que vuelva (2PC es bloqueante). Por eso las transacciones tienen que ser cortas, y en la práctica se agregan timeouts.</span>
<span class="tip">Por qué 2PL y no optimista acá: en una venta con mucha demanda (un hot sale, un vuelo que se agota) muchos clientes pelean por los mismos asientos. Con control optimista casi todas las compras abortarían en la validación y se reintentarían. Con 2PL hacen fila y la que llega tarde se entera enseguida de que el asiento ya no está.</span>
<p><strong>5 · Reserva temporal con vencimiento.</strong> Las variantes de final (pasajes de micro, mesas de restaurante) agregan un paso entre <em>elegir</em> y <em>pagar</em>: el asiento queda <strong>reservado provisoriamente</strong> mientras el usuario paga, con un plazo (por ejemplo, 5 minutos). No conviene tener un lock tomado durante esos minutos, porque el usuario puede tardar o irse. Se parte en <strong>transacciones cortas</strong>:</p>
<span class="rust">reserve(customer, seat):                 // short transaction with strict 2PL
  write_lock(seat)
  if seat.status != FREE:  ABORT
  seat.status = RESERVED
  seat.customer = customer
  seat.expires = now + 5 min
  COMMIT; unlock(seat)

pay(customer, seat):                     // 2PC between seats and payments
  PREPARE seats:    lock, RESERVED by this customer and not expired?
  PREPARE payments: account lock, are there funds?
  all YES → COMMIT: seat SOLD + charge
  any NO or timeout → ABORT

release_expired():                       // periodic, also under the lock
  for seat in seats:
    write_lock(seat)                       // without it, it races with pay()
    if seat.status == RESERVED and seat.expires &lt; now:
      seat.status = FREE
    unlock(seat)</span>
<p><strong>Entidades y mensajes</strong>: el <em>cliente</em> habla con el <em>servicio de compras</em>, que es el coordinador del 2PC; los participantes son el <em>sistema de asientos</em> y el <em>sistema de pagos</em>. Mensajes: RESERVAR / OK o NO_DISPONIBLE, PAGAR, PREPARE, SÍ / NO, COMMIT / ABORT, ACK.</p>
<p><strong>Casos de éxito y de falla</strong> (lo que piden explicar):</p>
<div class="tablewrap"><table>
<tr><th>Caso</th><th>Qué pasa</th></tr>
<tr><td>✅ Compra normal</td><td>Reserva OK, paga dentro del plazo, los dos participantes votan SÍ, COMMIT: el asiento queda <code>SOLD</code> y el cobro hecho.</td></tr>
<tr><td>✅ Dos usuarios quieren el último asiento</td><td>El primero que toma el lock lo reserva. El segundo se bloquea en el lock, después ve <code>RESERVED</code> y recibe NO_DISPONIBLE. No hay overbooking.</td></tr>
<tr><td>❌ Pago rechazado</td><td>Pagos vota NO y el coordinador manda ABORT a todos. El asiento sigue <code>RESERVED</code> hasta que vence: el usuario puede probar con otra tarjeta y, si no paga a tiempo, vuelve a <code>FREE</code>. No queda un asiento reservado para siempre ni un cobro sin asiento.</td></tr>
<tr><td>❌ Vence el plazo</td><td>El usuario no paga a tiempo: la reserva vence y el asiento vuelve a <code>FREE</code>. Si después intenta pagar, el chequeo "sin vencer" falla en el PREPARE y no se le cobra.</td></tr>
<tr><td>❌ Se cae el servidor de locks o el coordinador</td><td>Los locks y las reservas tienen <strong>vencimiento</strong>, así que no quedan tomados para siempre. La excepción son los locks de un participante que ya votó SÍ: esos no vencen, porque la decisión puede ser COMMIT. Si el coordinador cae en medio del 2PC, los que votaron SÍ esperan con los locks tomados; al volver, el coordinador lee su <strong>log</strong> y reenvía la decisión. Para no depender de un solo nodo, el servicio se replica y, si cae el líder, se elige otro (bully o anillo).</td></tr>
<tr><td>❌ Se cae un participante después de votar SÍ</td><td>Al volver lee su log, ve que estaba "preparado" y le pregunta la decisión al coordinador: no puede decidir solo.</td></tr>
</table></div>`,
          R.twopl,
          R.dl,
          R.waitdie,
          R.twopc,
        ),
      ),
    },
  ],
};

const CARGA: Final = {
  title: 'Ejercicio resuelto: estación de carga con una red de Petri',
  short: 'Estación de carga',
  note: 'El ejercicio 5 de un final, resuelto paso a paso: arcos con peso, un arco inhibidor, el grafo de alcance y los invariantes. Al pie del tema está el grafo de alcance de la solución, para recorrerlo disparando transiciones.',
  widget: 'reach-carga',
  ejs: [
    {
      k: ['petriModelo'],
      q: `<p>Una estación de carga de vehículos eléctricos opera con estas reglas:</p>
<ol>
<li>Hasta <strong>2 vehículos</strong> pueden cargarse a la vez.</li>
<li>Si la estación completó <strong>4 cargas seguidas</strong>, un técnico debe hacer un <strong>mantenimiento</strong> antes de permitir nuevas cargas.</li>
<li>El mantenimiento solo puede hacerse si <strong>ningún vehículo está cargando</strong>.</li>
<li>"Iniciar carga", "finalizar carga" y "realizar mantenimiento" son <strong>atómicas</strong>.</li>
</ol>
<p>Se pide modelarlo con una red de Petri, mostrar un grafo de alcance y explicar cómo el modelo garantiza la regla 3.</p>`,
      a: ans(
        part(
          `<p><strong>5.1 · El modelo.</strong> Las acciones atómicas son transiciones y los "contadores" del enunciado son lugares con tokens. Uso 3 vehículos, así la regla de los 2 surtidores efectivamente se pone a prueba:</p>
<div class="tablewrap"><table>
<tr><th>Lugar</th><th>Significado</th><th>M₀</th></tr>
<tr><td><code>esp</code></td><td>Vehículos esperando para cargar</td><td>3</td></tr>
<tr><td><code>lib</code></td><td>Surtidores libres (regla 1)</td><td>2</td></tr>
<tr><td><code>carg</code></td><td>Vehículos cargando</td><td>0</td></tr>
<tr><td><code>cupo</code></td><td>Cargas que todavía se pueden iniciar antes del mantenimiento (regla 2)</td><td>4</td></tr>
<tr><td><code>fin</code></td><td>Cargas finalizadas desde el último mantenimiento</td><td>0</td></tr>
</table></div>
<div class="tablewrap"><table>
<tr><th>Transición</th><th>Consume</th><th>Produce</th></tr>
<tr><td><code>t1</code> · iniciar carga</td><td>1 de esp, 1 de lib, 1 de cupo</td><td>1 en carg</td></tr>
<tr><td><code>t2</code> · finalizar carga</td><td>1 de carg</td><td>1 en esp (el vehículo se va y puede volver), 1 en lib, 1 en fin</td></tr>
<tr><td><code>t3</code> · realizar mantenimiento</td><td><strong>4 de fin</strong> (arco de peso 4) · <strong>arco inhibidor desde carg</strong></td><td><strong>4 en cupo</strong> (arco de peso 4)</td></tr>
</table></div>
<p>Es una red <strong>general</strong>, porque tiene pesos, y con <strong>arco inhibidor</strong>. También está cargada, con nombres completos, en el simulador de la sección de redes de Petri (preset "Estación de carga").</p>
<p><strong>Interpretación de "4 cargas seguidas":</strong> el lugar <code>cupo</code> hace que se puedan <strong>iniciar</strong> como mucho 4 cargas entre dos mantenimientos. Sin él, con 3 cargas finalizadas y 1 en curso podría arrancar una quinta, y la estación pasaría las 4 cargas antes del mantenimiento. Conviene aclarar esta decisión en el examen.</p>
<p><strong>5.2 · Grafo de alcance.</strong> Una ejecución posible, con marcados <span class="formula">(esp, lib, carg, cupo, fin)</span>:</p>
<span class="rust">M0 (3,2,0,4,0) -t1-> (2,1,1,3,0) -t1-> (1,0,2,2,0)   lib = 0: t1 deshabilitada
   -t2-> (2,1,1,2,1) -t2-> (3,2,0,2,2)
   -t1-> (2,1,1,1,2) -t1-> (1,0,2,0,2)                 cupo = 0: no se inician más cargas
   -t2-> (2,1,1,0,3) -t2-> (3,2,0,0,4)                 solo t3 habilitada
   -t3-> (3,2,0,4,0) = M0</span>
<p>Con el botón <strong>BFS</strong> del simulador al pie de este tema se ve el grafo completo: <strong>12 marcados</strong>, ninguno muerto. La red es <strong>viva</strong>, está <strong>acotada</strong> (ningún lugar pasa de 4 tokens) y es <strong>reversible</strong>, porque siempre se puede volver a M₀.</p>
<p><strong>5.3 · Por qué el mantenimiento solo ocurre sin vehículos cargando.</strong> Hay dos garantías:</p>
<ul>
<li><strong>El arco inhibidor</strong> de <code>carg</code> a <code>t3</code>: t3 solo está habilitada si <span class="formula">M(carg) = 0</span>. Es la regla 3 escrita directamente en la red.</li>
<li><strong>Los invariantes</strong>, que se ven en todos los marcados del grafo:
<ul>
<li><span class="formula">lib + carg = 2</span>: nunca hay más de 2 cargando (regla 1).</li>
<li><span class="formula">cupo + carg + fin = 4</span>: t3 necesita <span class="formula">fin = 4</span>, y eso fuerza <span class="formula">carg = 0</span> y <span class="formula">cupo = 0</span>. Cuando hay que hacer mantenimiento, la estación ya está vacía y no se pueden iniciar cargas nuevas (regla 2).</li>
<li><span class="formula">esp + carg = 3</span>: los vehículos no se crean ni se pierden.</li>
</ul></li>
</ul>
<p>Por la atomicidad del disparo, entre que t3 "mira" <code>carg</code> y lo ejecuta no puede colarse un t1. Es la misma garantía que la regla 4 del enunciado.</p>
<p><strong>Variante de otro final:</strong> técnicos que hacen diagnósticos sobre una base de datos, hasta <strong>3 a la vez</strong>; después de <strong>3 diagnósticos</strong> un ingeniero tiene que aplicar un parche, y no puede parchear mientras haya técnicos trabajando (ni viceversa). Es <strong>la misma red</strong> con otros números: <code>lib</code> = 3 lugares libres en la base, <code>cupo</code> = 3, arcos de <strong>peso 3</strong> en "aplicar parche" y el mismo inhibidor desde "diagnosticando". El "y viceversa" sale gratis: el parche exige que no haya nadie diagnosticando, y hasta que se aplica <code>cupo</code> = 0, así que no se puede iniciar ningún diagnóstico. Si el parche tuviera duración, se lo parte en "iniciar parche" → lugar "parcheando" → "terminar parche", y "iniciar diagnóstico" lleva un inhibidor desde "parcheando".</p>
<span class="tip">Receta para estos ejercicios: (1) cada <strong>acción atómica</strong> es una transición; (2) cada <strong>recurso o contador</strong> es un lugar con tokens: surtidores, cupo; (3) "esperar N" se modela con un <strong>arco de peso N</strong>; (4) "solo si no hay nadie" se modela con un <strong>arco inhibidor</strong>; (5) verificá con el grafo de alcance y escribí los <strong>invariantes</strong>, que son la mejor justificación.</span>`,
          R.petri,
          R.grafo,
          R.inhib,
        ),
      ),
    },
  ],
};

const FINALES: Final[] = [
  {
    title: 'Final 1 · 2C 2024',
    short: 'F1 2C24',
    ejs: [
      {
        k: ['sc'],
        q: `Sección crítica.${parts(
          '1) Explicar claramente la definición del problema de la sección crítica: cómo se define el programa modelo y cuáles son sus especificaciones de corrección.',
          '2) ¿Cuál es la importancia de los criterios de corrección?',
        )}`,
        a: ans(sub('1) El problema y el programa modelo'), A.scDef, sub('2) Importancia de los criterios'), A.scImportancia),
      },
      {
        k: ['petri'],
        q: `Redes de Petri.${parts(
          '1) Describir qué se entiende por una red ordinaria de Petri y por una red general de Petri.',
          '2) ¿Qué es el grafo de alcance? Dibujar un ejemplo y explicarlo.',
          '3) Dibujar una red de Petri que modele un productor y un consumidor con un buffer acotado.',
        )}`,
        a: ans(sub('1) Ordinaria y general'), A.petriDef, sub('2) Grafo de alcance'), A.grafo, sub('3) Productor-consumidor con buffer acotado'), A.prodCons),
      },
      {
        k: ['redes'],
        q: `Redes.${parts(
          '1) Describir las capas del modelo OSI de la ISO, explicando los objetivos y características de cada una.',
          '2) ¿Qué son los sockets y qué modelo de concurrencia implementan?',
        )}`,
        a: ans(sub('1) Modelo OSI'), A.osi, sub('2) Sockets'), A.socket),
      },
      {
        k: ['amb'],
        q: `Ambientes distribuidos.${parts(
          '1) Enumerar los tipos de eventos que se consideran en un ambiente distribuido.',
          '2) Explicar cómo se calcula el costo y la complejidad de un algoritmo en un ambiente distribuido, y compararlo con un sistema centralizado.',
          '3) ¿Cómo está compuesto el estado interno de una unidad y cómo puede modificarse?',
        )}`,
        a: ans(sub('1) Tipos de eventos'), A.eventos, sub('2) Costo y complejidad'), A.costo, sub('3) Estado interno'), A.estadoInterno),
      },
      {
        k: ['diseno'],
        q: 'Diseño. Un sistema de venta de entradas para conciertos: las personas eligen concierto y fecha, el sistema les muestra los asientos disponibles, eligen cuáles quieren y pasan al checkout, donde pagan y reciben las entradas digitales. Proponer un esquema de transaccionalidad: cómo se usa y qué problemas resuelve. Hacer un diagrama con las entidades y los mensajes que intercambian, y casos de éxito y de falla.',
        a: ans(D.conciertos),
      },
    ],
  },
  {
    title: 'Final 2 · 2C 2024',
    short: 'F2 2C24',
    ejs: [
      {
        k: ['sc'],
        q: 'Explicar las propiedades de safety y liveness, y cuáles son las propiedades de cada tipo.',
        a: ans(A.safetyLiveness),
      },
      {
        k: ['async'],
        q: 'Explicar la programación asincrónica, compararla con los threads, dar ventajas y desventajas de cada uno y un ejemplo de uso de cada uno.',
        a: ans(sub('Qué es'), A.asyncQue, sub('Comparación con threads'), A.asyncVsThreads, sub('Ejemplos de uso'), A.asyncUsos),
      },
      {
        k: ['deadlock'],
        q: 'Explicar qué es un deadlock y el algoritmo distribuido de detección de deadlocks, y graficar un ejemplo del algoritmo.',
        a: ans(sub('Deadlock'), A.dlDef, sub('Detección distribuida, con un ejemplo'), A.dlProbe, A.dlQueHacer),
      },
      {
        k: ['fj'],
        q: 'Explicar fork-join y work stealing, y por qué conviene work stealing en lugar de una única cola de tareas.',
        a: ans(A.forkjoin),
      },
      {
        k: ['diseno'],
        q: 'Diseño. Como en el final anterior, un esquema transaccional, ahora para la venta de pasajes de avión, donde algunos asientos tienen un pago extra que hay que procesar.',
        a: ans(D.aviones),
      },
    ],
  },
  {
    title: 'Final 3 · 2C 2024',
    short: 'F3 2C24',
    ejs: [
      {
        k: ['sc'],
        q: `Sección crítica.${parts('a) Definir el problema de la sección crítica.', 'b) Decir las tres propiedades de corrección que debe cumplir.')}`,
        a: ans(A.scDef),
      },
      {
        k: ['modelos'],
        q: `Comparar los modelos de exclusión mutua (estado compartido), fork-join, pasaje de mensajes y actores.${parts(
          'a) Compararlos.',
          'b) Dar ventajas y desventajas de cada uno.',
          'c) Dar ejemplos de uso de cada uno y por qué conviene.',
        )}`,
        a: ans(A.modelos),
      },
      {
        k: ['actores'],
        q: `Modelo de actores.${parts('a) Explicar el modelo de actores y sus componentes.', 'b) Explicar qué es el Arbiter.', 'c) Explicar qué es el contexto.')}`,
        a: ans(sub('a) El modelo'), A.actoresMotivacion, A.actoresCaract, sub('b) Arbiter'), A.arbiter, sub('c) Contexto'), A.contexto),
      },
      {
        k: ['tx', 'cc'],
        q: `Transacciones.${parts(
          'a) Explicar el commit en dos fases, con sus ventajas y desventajas.',
          'b) Explicar la concurrencia optimista, dar un caso de uso y explicar por qué conviene.',
        )}`,
        a: ans(sub('a) Commit en dos fases'), A.twoPC, sub('b) Concurrencia optimista'), A.occ),
      },
      {
        k: ['diseno'],
        q: 'Diseño. Lo mismo que en los otros finales, pero con reservas de habitaciones de hotel.',
        a: ans(D.hotel),
      },
    ],
  },
  {
    title: 'Final 4 · 2C 2024',
    short: 'F4 2C24',
    note: 'Enunciado reconstruido de memoria por quien lo rindió: en el ejercicio 4 había una parte más que no se recuerda.',
    ejs: [
      {
        k: ['fj'],
        q: 'Fork-join, work stealing, y cuál es el problema de tener una sola cola de tareas.',
        a: ans(A.forkjoin),
      },
      {
        k: ['deadlock'],
        q: 'Deadlocks y algoritmos de prevención en sistemas distribuidos.',
        a: ans(sub('Deadlock en un sistema distribuido'), A.dlDef, sub('Prevención'), A.dlPrev),
      },
      {
        k: ['redes'],
        q: 'Sockets: qué son y qué tipos hay. Diferencias entre los channels de Rust y los sockets de Unix.',
        a: ans(sub('Qué es un socket'), A.socket, A.socketTipos),
      },
      {
        k: ['amb'],
        q: 'La entidad y sus capacidades. ¿Qué se entiende por restricción temporal?',
        a: ans(A.entidad),
      },
      {
        k: ['petriModelo'],
        q: `Una estación de bicicletas con capacidad para 5 bicis: solo se puede retirar una si hay al menos una disponible; un camión repone 3 bicis cada vez que la estación queda vacía, y no puede reponer mientras queden bicis. Retirar y reponer son acciones atómicas.${parts(
          '5.1) Modelarlo con una red de Petri: lugares con sus marcas iniciales, transiciones y arcos.',
          '5.2) Explicar por qué no se puede retirar una bici con la estación vacía y por qué el camión solo actúa cuando está vacía.',
        )}`,
        a: ans(D.bicis),
      },
    ],
  },
  {
    title: 'Final 5 · 2C 2024',
    short: 'F5 2C24',
    ejs: [
      {
        k: ['async'],
        q: 'Explicar la programación asincrónica, sus diferencias con los threads, y ejemplos en los que convenga más uno y el otro.',
        a: ans(sub('Qué es'), A.asyncQue, sub('Diferencias con threads'), A.asyncVsThreads, sub('Cuándo conviene cada uno'), A.asyncUsos),
      },
      {
        k: ['sem'],
        q: 'Explicar qué es un monitor y en qué se diferencia de un semáforo.',
        a: ans(sub('Qué es un monitor'), A.monitorQue, sub('Diferencias con un semáforo'), A.monitorVsSem),
      },
      {
        k: ['petri'],
        q: 'Explicar qué son las funciones de entrada y salida y el grafo de alcance de una red de Petri, y hacer la red de una comunicación cliente-servidor.',
        a: ans(sub('Funciones de entrada y salida'), A.petriIO, sub('Grafo de alcance'), A.grafo, sub('Red cliente-servidor'), A.cliSrv, A.cliSrvGrafo),
      },
      {
        k: ['deadlock'],
        q: 'Explicar el algoritmo distribuido de detección de deadlocks y las diferencias entre prevención y detección.',
        a: ans(sub('Detección distribuida'), A.dlProbe, A.dlQueHacer, sub('Prevención y detección'), A.dlPrev),
      },
      {
        k: ['diseno', 'actores'],
        q: 'Diseñar un sistema concurrente distribuido para manejar los pedidos de una tienda usando actores: detallar los mensajes y los mecanismos de resiliencia y de persistencia de datos.',
        a: ans(D.tiendaActores),
      },
    ],
  },
  {
    title: 'Final 1 · 1C 2025',
    short: 'F1 1C25',
    ejs: [
      {
        k: ['redes'],
        q: 'Describir las capas del modelo OSI. Qué es un socket y qué modelo implementa.',
        a: ans(sub('Modelo OSI'), A.osi, sub('Socket'), A.socket),
      },
      {
        k: ['problemas'],
        q: 'Describir busy wait, race condition, deadlock y starvation, y compararlos.',
        a: ans(A.problemas),
      },
      {
        k: ['amb'],
        q: 'Entidades: a qué eventos responden, cómo es su estado interno y cómo se modifica.',
        a: ans(sub('Eventos'), A.eventos, sub('Estado interno y cómo se modifica'), A.estadoInterno),
      },
      {
        k: ['deadlock'],
        q: 'Cómo se identifican los deadlocks en un ambiente distribuido. Hacer un diagrama, y explicar qué hay que hacer al detectar uno.',
        a: ans(A.dlDef, sub('Identificarlos'), A.dlCentral, A.dlProbe, sub('Al detectar uno'), A.dlQueHacer),
      },
      {
        k: ['diseno'],
        q: 'Modelo transaccional de una web para comprar boletos de colectivo. Un diagrama escrito o un esquema, con dos casos de éxito y dos casos de falla.',
        a: ans(D.colectivos),
      },
    ],
  },
  {
    title: 'Final 2 · 1C 2025',
    short: 'F2 1C25',
    ejs: [
      {
        k: ['fj'],
        q: 'Fork-join: definición; qué es work stealing y por qué es mejor que una sola cola de tareas.',
        a: ans(A.forkjoin),
      },
      {
        k: ['petri'],
        q: 'Redes de Petri: definición y para qué sirven, ordinaria vs general, definición de grafo de alcance con un ejemplo, y la red de un productor-consumidor con buffer acotado.',
        a: ans(sub('Definición, ordinaria y general'), A.petriDef, sub('Grafo de alcance'), A.grafo, sub('Productor-consumidor'), A.prodCons),
      },
      {
        k: ['actores'],
        q: 'Actores: motivación del modelo, características detalladas de la entidad actor y ciclo de vida de un actor de Actix.',
        a: ans(sub('Motivación'), A.actoresMotivacion, sub('Características del actor'), A.actoresCaract, sub('Ciclo de vida en Actix'), A.cicloVida),
      },
      {
        k: ['amb'],
        q: 'Entidades: qué son, sus capacidades y las restricciones temporales.',
        a: ans(A.entidad),
      },
      {
        k: ['cc', 'diseno'],
        q: 'Control de concurrencia: definir two-phase locking, timestamps y concurrencia optimista. En un supermercado con mucha contención en hora pico, dar ventajas y desventajas de los tres, elegir uno y explicar por qué es el mejor.',
        a: ans(sub('Los tres algoritmos'), A.cc3, sub('En el supermercado'), D.supermercado),
      },
    ],
  },
  {
    title: 'Final 3 · 1C 2025',
    short: 'F3 1C25',
    ejs: [
      {
        k: ['sem'],
        q: 'Explicar los semáforos: sus operaciones y sus variables internas.',
        a: ans(A.sem),
      },
      {
        k: ['petri'],
        q: 'Qué son las funciones de entrada y salida de una red de Petri. Diagrama de la red cliente-servidor, explicando cada paso.',
        a: ans(sub('Funciones de entrada y salida'), A.petriIO, sub('Red cliente-servidor'), A.cliSrv, A.cliSrvGrafo),
      },
      {
        k: ['em'],
        q: 'Exclusión mutua en un ambiente distribuido: diagramas y problemas que presenta cada modelo.',
        a: ans(A.emCentral, A.emRicart, A.emRicartDiagrama, A.emToken, sub('Problemas de cada uno'), A.emTabla),
      },
      {
        k: ['amb'],
        q: 'Entidades: regla, acción, comportamiento y conocimiento.',
        a: ans(A.reglas, sub('Conocimiento'), A.conocimiento),
      },
      {
        k: ['diseno'],
        q: `Reservas de restaurantes: el cliente elige restaurante y fecha, horario y número de comensales. La mesa se asigna automáticamente y la reserva se confirma en a lo sumo 5 minutos.${parts(
          '1) Analizar los problemas que aparecen cuando se quiere reservar al mismo tiempo en el mismo restaurante.',
          '2) Proponer una solución (locks, transacciones, etc.).',
          '3) Explicar los casos: dos reservas de la última mesa; falla del servidor con mesas lockeadas; timeout en el proceso de pago.',
        )}`,
        a: ans(D.restaurante),
      },
    ],
  },
  {
    title: 'Final 4 · 1C 2025',
    short: 'F4 1C25',
    ejs: [
      {
        k: ['sc'],
        q: 'Definir el problema de la sección crítica y sus propiedades de corrección.',
        a: ans(A.scDef),
      },
      {
        k: ['modelos'],
        q: 'Comparar los modelos de estado mutable compartido, fork-join, actores y pasaje de mensajes: ventajas y desventajas de cada uno y casos de uso.',
        a: ans(A.modelos),
      },
      {
        k: ['actores'],
        q: 'Modelo de actores. Qué es el Arbiter y qué es el contexto.',
        a: ans(sub('El modelo'), A.actoresMotivacion, A.actoresCaract, sub('Arbiter'), A.arbiter, sub('Contexto'), A.contexto),
      },
      {
        k: ['tx', 'cc'],
        q: 'Explicar el commit en dos fases y la concurrencia optimista, con casos de uso.',
        a: ans(
          sub('Commit en dos fases'),
          A.twoPC,
          '<p><strong>Caso de uso del 2PC:</strong> una compra que descuenta stock en el servicio de inventario y cobra en el servicio de pagos, cada uno con su base: o se hacen las dos cosas o ninguna.</p>',
          sub('Concurrencia optimista'),
          A.occ,
        ),
      },
      {
        k: ['diseno'],
        q: 'Reserva de vehículos eléctricos: el usuario elige zona, horario y tipo de vehículo, y el sistema le asigna uno automáticamente; si no paga en 8 minutos, el vehículo se libera. Detectar los problemas de concurrencia, dar una solución y explicar cómo se resuelven tres situaciones: dos usuarios y el mismo vehículo, el plazo de pago que expira, y una caída del servidor después de asignar el vehículo.',
        a: ans(D.vehiculos),
      },
    ],
  },
  {
    title: 'Final 3 · 2C 2025',
    short: 'F3 2C25',
    note: 'Es el final del 3/2/2026.',
    ejs: [
      {
        k: ['sem'],
        q: `Monitores.${parts(
          'a) Explicar qué es un monitor y qué métodos implementa.',
          'b) Enumerar las similitudes y diferencias entre un semáforo y un monitor.',
          'c) Describir una situación en la que convenga usar un monitor en lugar de un semáforo, y justificar.',
        )}`,
        a: ans(sub('a) Qué es un monitor'), A.monitorQue, sub('b) Similitudes y diferencias'), A.monitorVsSem, sub('c) Cuándo conviene un monitor'), A.monitorBuffer),
      },
      {
        k: ['async'],
        q: `Programación asincrónica.${parts(
          'a) Explicar qué se entiende por programación asincrónica.',
          'b) Compararla con el modelo tradicional de threads.',
          'c) Describir un caso de uso en el que convenga el modelo asincrónico y otro en el que convengan los threads, y justificar.',
        )}`,
        a: ans(sub('a) Qué es'), A.asyncQue, sub('b) Comparación con threads'), A.asyncVsThreads, sub('c) Casos de uso'), A.asyncUsos),
      },
      {
        k: ['deadlock'],
        q: `Deadlocks.${parts(
          'a) ¿Qué se entiende por deadlock? ¿Qué dificultades agrega la concurrencia distribuida?',
          'b) Describir y comparar los algoritmos de detección de deadlock centralizado y distribuido.',
          'c) Analizar las ventajas y desventajas de cada uno. ¿En qué escenarios conviene cada uno?',
        )}`,
        a: ans(sub('a) Deadlock y sus dificultades en un ambiente distribuido'), A.dlDef, sub('b) Detección centralizada y distribuida'), A.dlCentral, A.dlProbe, sub('c) Ventajas, desventajas y escenarios'), A.dlComparar),
      },
      {
        k: ['lider', 'amb'],
        q: `Elección de líder y ambientes distribuidos.${parts(
          'a) Describir el algoritmo de anillo (ring) para elegir líder.',
          'b) Hacer un diagrama con un escenario de ejemplo que muestre todos los pasos.',
          'c) Enumerar los tipos de eventos que se consideran en un ambiente distribuido.',
          'd) Explicar qué son la acción, la regla y el comportamiento de una entidad.',
        )}`,
        a: ans(
          sub('a) Algoritmo de anillo'),
          A.lider,
          sub('b) Un ejemplo paso a paso'),
          A.liderDiagrama,
          sub('c) Tipos de eventos'),
          A.eventos,
          '<p>En la elección: la <strong>alarma del reloj</strong> (el timeout esperando al líder) o un impulso espontáneo la inician; el resto son <strong>recepciones</strong> de ELECTION y COORDINATOR.</p>',
          sub('d) Acción, regla y comportamiento'),
          A.reglas,
        ),
      },
      {
        k: ['petriModelo'],
        q: `Estación de carga de vehículos eléctricos: hasta 2 vehículos pueden cargar a la vez; después de 4 cargas completadas, un técnico tiene que hacer un mantenimiento antes de permitir nuevas cargas; el mantenimiento solo puede hacerse si ningún vehículo está cargando; iniciar carga, finalizar carga y hacer el mantenimiento son atómicas.${parts(
          '5.1) Modelarlo con una red de Petri: lugares con marcas iniciales y su significado, transiciones y arcos (con arcos inhibidores si hace falta).',
          '5.2) Mostrar un grafo de alcance de una ejecución posible.',
          '5.3) Explicar cómo el modelo garantiza que el mantenimiento solo se hace cuando no hay vehículos cargando.',
        )}`,
        a: ans(D.carga),
      },
    ],
  },
  {
    title: 'Final 4 · 2C 2025',
    short: 'F4 2C25',
    ejs: [
      {
        k: ['petri'],
        q: `Redes de Petri.${parts(
          'a) Describir qué se entiende por una red ordinaria y por una red general. ¿Qué las diferencia?',
          'b) ¿Qué es un grafo de alcance? Dibujar un ejemplo y explicarlo.',
          'c) Dada una red que modela un protocolo cliente-servidor (el cliente hace pedidos y el servidor los procesa y responde), describir cada uno de los lugares y transiciones.',
        )}`,
        a: ans(sub('a) Ordinaria y general'), A.petriDef, sub('b) Grafo de alcance'), A.grafo, sub('c) Cliente-servidor'), A.cliSrv, A.cliSrvGrafo),
      },
      {
        k: ['sc', 'sem'],
        q: `Propiedades de corrección y semáforos.${parts(
          'a) Explicar qué son las propiedades de safety y liveness. Enumerar y describir las de cada tipo.',
          'b) Explicar detalladamente cómo se implementa un semáforo, con sus operaciones internas.',
          'c) Describir una situación en la que convenga usar un semáforo, y justificar.',
        )}`,
        a: ans(sub('a) Safety y liveness'), A.safetyLiveness, sub('b) Implementación de un semáforo'), A.sem, sub('c) Cuándo conviene un semáforo'), A.semUso),
      },
      {
        k: ['actores'],
        q: `Modelo de actores.${parts(
          'a) Explicar cuál es la motivación del modelo de actores.',
          'b) Describir detalladamente las características de las entidades actor.',
          'c) ¿Qué es un Arbiter en Actix? ¿Para qué se usa?',
        )}`,
        a: ans(sub('a) Motivación'), A.actoresMotivacion, sub('b) Características'), A.actoresCaract, sub('c) Arbiter'), A.arbiter),
      },
      {
        k: ['em', 'amb'],
        q: `Exclusión mutua distribuida y ambientes distribuidos.${parts(
          'a) Explicar el algoritmo distribuido de exclusión mutua.',
          'b) Hacer un diagrama de un ejemplo de ejecución, indicando los mensajes que se intercambian.',
          'c) ¿Qué dificultades presenta la exclusión mutua en un ambiente distribuido respecto de un programa concurrente en una sola computadora?',
          'd) Explicar qué es el conocimiento en un ambiente distribuido y qué tipos hay.',
        )}`,
        a: ans(sub('a) Ricart-Agrawala'), A.emRicart, sub('b) Ejemplo'), A.emRicartDiagrama, sub('c) Dificultades frente a una sola computadora'), A.emDificultades, sub('d) Conocimiento'), A.conocimiento),
      },
      {
        k: ['cc', 'diseno'],
        q: `Un sistema de reservas de turnos médicos en línea para una red de clínicas, con muchos usuarios a la vez: muchas lecturas para consultar disponibilidad y escrituras para confirmar un turno, con picos de carga a primera hora. Hay que elegir un control de concurrencia que garantice la consistencia, minimice los conflictos y rinda bien en esas condiciones.${parts(
          'a) Describir 2PL, timestamps y control de concurrencia optimista.',
          'b) Analizar sus ventajas y desventajas en este sistema.',
          'c) Recomendar el más adecuado y justificar: nivel de concurrencia, consistencia y rendimiento.',
        )}`,
        a: ans(sub('a) Los tres algoritmos'), A.cc3, D.turnos),
      },
    ],
  },
  {
    title: 'Final 1 · 2C 2026',
    short: 'F1 2C26',
    note: 'Es el final del 9/12/2026. Tuvo cuatro ejercicios, con dos de aplicación: una red de Petri y un diseño con actores.',
    ejs: [
      {
        k: ['petriModelo'],
        q: `Redes de Petri: base de drones. Una base de apoyo a expediciones científicas opera drones para dos tipos de misiones: <strong>reconocimiento</strong>, que requiere 1 dron y 1 batería cargada, y <strong>mapeo cooperativo</strong>, que requiere, simultáneamente, 2 drones y 2 baterías cargadas. La base tiene una única pista, que puede usarse para un solo despegue o aterrizaje a la vez; el despegue y el aterrizaje son acciones atómicas. Al terminar una misión, los drones vuelven a quedar disponibles y cada batería usada regresa descargada; las descargadas pueden recargarse y volver a usarse. Hay 2 cargadores independientes, y cada uno recarga una batería por vez; el inicio y el fin de una recarga son eventos distintos, y mientras una batería se recarga no puede asignarse a una misión. Al principio hay 3 drones disponibles, 3 baterías cargadas, ninguna descargada ni en recarga, 2 cargadores libres, la pista libre y ninguna misión en vuelo. El sistema funciona indefinidamente y las misiones pueden repetirse; no se modelan duraciones, prioridades, condiciones meteorológicas ni la identidad de cada dron o batería.${parts(
          '1.1) Modelar el sistema con una red de Petri general: a) lugares, transiciones, arcos y pesos; b) la marca inicial; c) una tabla con el significado de cada lugar y transición; d) el tratamiento de la pista y de los cargadores como recursos compartidos. El modelo debe permitir toda la concurrencia compatible con las reglas: no puede introducir una exclusión mutua artificial que impida recargar baterías mientras hay misiones en vuelo, ni un único recurso ficticio que serialice todo el sistema.',
          '1.2 a) ¿Puede la red alcanzar un estado sin ninguna transición habilitada? Analizar los estados posibles de los drones y las baterías.',
          '1.2 b) ¿La ausencia de deadlock garantiza que toda misión de mapeo cooperativo que podría realizarse obtenga eventualmente los recursos para despegar?',
        )}`,
        a: ans(D.drones),
      },
      {
        k: ['amb'],
        q: `Ambientes distribuidos.${parts(
          '1) Enumerar los tipos de eventos que se consideran en un ambiente distribuido.',
          '2) Explicar cómo se calculan el costo y la complejidad de un algoritmo en un ambiente distribuido.',
          '3) Explicar qué es el comportamiento de una entidad.',
        )}`,
        a: ans(sub('1) Tipos de eventos'), A.eventos, sub('2) Costo y complejidad'), A.costo, sub('3) Comportamiento'), A.reglas),
      },
      {
        k: ['tx'],
        q: `Transacciones.${parts(
          'a) Explicar qué es una transacción y describir las primitivas BEGIN TRANSACTION, END TRANSACTION, ABORT TRANSACTION, READ y WRITE. Enunciar las propiedades ACID y explicar qué aporta cada una a la corrección del sistema.',
          'b) Describir los mecanismos de implementación write-ahead log y private workspace. Para cada uno: cómo se hacen las modificaciones antes del commit; qué pasa al confirmar y al abortar; qué información hay que conservar para recuperarse de una falla; sus principales ventajas y desventajas.',
        )}`,
        a: ans(sub('a) Transacciones y ACID'), A.txAcid, sub('b) Write-ahead log y private workspace'), A.walPw),
      },
      {
        k: ['actores', 'diseno'],
        q: `Modelo de actores. Una plataforma permite editar canciones de forma colaborativa; cada canción tiene un conjunto de pistas, una versión y metadatos de edición. Reglas: las modificaciones sobre una misma canción se procesan de a una, en el orden en que las recibe la entidad responsable de esa canción; las modificaciones sobre canciones distintas deben poder procesarse concurrentemente; no se usa memoria mutable compartida entre los editores; cada operación tiene un identificador, la canción sobre la que se aplica y los datos de la modificación; el editor que envió una operación debe recibir una confirmación o un rechazo; un servicio de auditoría recibe una copia de cada cambio confirmado, puede estar demorado y no debe serializar el procesamiento de todas las canciones; no hace falta garantizar la entrega a la auditoría si el sistema se cae.${parts(
          '4.1) Proponer un diseño basado en actores que considere, como mínimo, la coordinación, la edición de canciones y la auditoría. Describir las responsabilidades, el estado interno y los mensajes que recibe y envía cada actor, con sus campos relevantes.',
          '4.2) Escribir en pseudocódigo el comportamiento del actor Canción al recibir <code>AplicarCambio</code>, <code>ConsultarVersión</code> y <code>DeshacerÚltimoCambio</code>, manteniendo la versión actualizada y enviando las respuestas. Explicar por qué no hace falta proteger el estado de la canción con un Mutex.',
        )}`,
        a: ans(D.canciones),
      },
    ],
  },
];

/* ================================================================ */
/* Temas extra                                                      */
/* ================================================================ */

const EXTRA: Final[] = [
  {
    title: 'Otras preguntas que tomaron',
    short: 'Otras',
    note: 'Preguntas sueltas de otros finales, sin fecha exacta. También tomaron "diagramar actores, entidades y mensajes" de un ejercicio igual al TP2 (el del combustible); el enunciado no está en el apunte, pero el diseño de la tienda con actores del final 5 de 2C 2024 sirve de modelo.',
    ejs: [
      {
        k: ['fj'],
        q: 'Explicar fork-join y qué características tiene que tener un problema para aplicarlo. Explicar work stealing y sus ventajas frente a una única cola para todos los threads.',
        a: ans(sub('Características que tiene que tener el problema'), A.fjCond, A.forkjoin),
      },
      {
        k: ['tx'],
        q: 'Explicar write-ahead log y private workspace.',
        a: ans(A.walPw),
      },
      {
        k: ['em'],
        q: 'Detallar el algoritmo distribuido de exclusión mutua, dibujar un ejemplo explicando qué mensajes intervienen, y decir qué desventajas tiene frente a una sola máquina.',
        a: ans(
          A.emRicart,
          A.emRicartDiagrama,
          sub('Frente a una sola máquina'),
          '<p>Dentro de una sola máquina este algoritmo no tiene sentido: hay memoria compartida, y un lock o un semáforo resuelve lo mismo con una instrucción atómica, sin 2(n − 1) mensajes. Las desventajas aparecen al comparar los dos mundos:</p>',
          A.emDificultades,
        ),
      },
      {
        k: ['em', 'actores', 'diseno'],
        q: 'Una tienda online recibe pedidos, que se envían a la tienda más cercana a la dirección del pedido. En cada tienda hay varios robots que atienden los pedidos y acceden al stock de los productos, pero al stock de cada producto solo puede entrar un robot a la vez. Modelar las entidades y explicar cómo se resuelve con un algoritmo de exclusión mutua. Al menos una entidad tiene que modelarse con actores.',
        a: ans(D.robots),
      },
    ],
  },
  {
    title: 'Situaciones para practicar',
    short: 'Práctica',
    note: 'Cuatro escenarios cortos, del estilo de las preguntas de diseño, para practicar a qué algoritmo lleva cada enunciado.',
    ejs: [
      {
        k: ['em'],
        q: 'Un cluster de 5 servidores de procesamiento científico necesita acceder de a uno por vez a una base de datos compartida para guardar sus resultados. La red es local y muy estable. ¿Qué algoritmo de exclusión mutua distribuida usarías, y por qué?',
        a: ans(
          `<p><strong>El centralizado.</strong></p>
<ul>
<li><strong>Mensajes:</strong> 3 por acceso, el mínimo. Con 5 nodos el coordinador no se satura.</li>
<li><strong>Su desventaja pesa poco acá:</strong> el coordinador es un punto único de falla, pero en una red local y estable el riesgo es bajo, y si cae se elige otro (bully o anillo). Además la base compartida ya es, de hecho, un punto central.</li>
<li><strong>Las alternativas:</strong> Ricart-Agrawala cuesta 2(n − 1) = 8 mensajes por acceso y se traba si cae cualquiera de los 5; el token ring hace circular el token aunque ningún servidor necesite la base.</li>
</ul>`,
          A.emTabla,
        ),
      },
      {
        k: ['lider', 'redes'],
        q: 'Sensores industriales conectados en un anillo lógico fijo; uno de ellos recolecta las métricas. Si el recolector se incendia, los demás tienen que elegir un reemplazo. Los sensores tienen poca memoria y poco ancho de banda. ¿Qué algoritmo de elección usarías, y qué método de <code>std::net</code> usarían los sensores para quedarse esperando instrucciones del nuevo coordinador?',
        a: ans(
          `<p><strong>El algoritmo de anillo.</strong> Aprovecha la topología fija (cada sensor solo habla con su sucesor), cuesta O(n) mensajes (unas 2n hops) y necesita poca memoria: una lista de ids o, con la variante de Chang-Roberts, un solo id. Bully le manda mensajes a todos los de id mayor (O(n²) en el peor caso) y necesita conocer a todos.</p>
<p><strong>En Rust:</strong> el nuevo coordinador abre un <code>TcpListener::bind</code> y acepta conexiones; cada sensor se conecta con <code>TcpStream::connect</code> y queda esperando instrucciones con <code>read</code> sobre ese stream. <code>read</code> es bloqueante: si el coordinador no manda nada, el thread del sensor queda suspendido en esa línea sin consumir CPU hasta que llegan bytes (y devuelve 0 si se cerró la conexión).</p>`,
          A.lider,
        ),
      },
      {
        k: ['tx', 'deadlock'],
        q: `Un banco digital distribuido en 3 nodos maneja transferencias críticas que no pueden quedar bloqueadas indefinidamente si el coordinador se cae en medio de una operación. Para evitar deadlocks entre cuentas se usa prevención por timestamps.${parts(
          '1) ¿Es buena idea usar two-phase commit puro? Justificar.',
          '2) La transacción A (timestamp 100) tiene un recurso y la B (timestamp 200) lo pide, con wound-wait. ¿Qué le pasa a B?',
        )}`,
        a: ans(
          `${sub('1) 2PC puro: no')}
<p>El 2PC es <strong>bloqueante</strong>: si el coordinador envía PREPARE, todos votan YES y se cae antes de mandar la decisión, los participantes quedan en <strong>incertidumbre</strong>: no pueden confirmar ni abortar por su cuenta y retienen sus locks hasta que el coordinador vuelva. Es justo lo que el enunciado prohíbe. Habría que sumarle un protocolo de terminación (que los participantes se pregunten entre sí la decisión), usar 3PC (agrega una fase para no bloquear, si no hay particiones de red) o replicar al coordinador.</p>
${sub('2) B espera')}
<p>A (100) es la más vieja y tiene el recurso; B (200) es la más joven y lo pide. En wound-wait, una <strong>joven que pide</strong> el recurso de una vieja <strong>espera</strong>: B se bloquea hasta que A termine y lo libere. (Si fuera al revés, A hería a B: la abortaba y se quedaba con el recurso. Con wait-die, B moriría y se reiniciaría con su timestamp 200.)</p>`,
          A.twoPC,
          A.dlPrev,
        ),
      },
      {
        k: ['amb'],
        q: `Hay que recolectar el estado de alerta de n sensores conectados en un anillo lógico estático, con canales FIFO y entrega en tiempo finito. Una propuesta usa broadcast a todos (como Ricart-Agrawala); otra hace circular un mensaje acumulador nodo a nodo.${parts(
          '1) ¿Qué tipo de conocimiento tiene el sistema que justifica descartar el broadcast?',
          '2) Si hay que minimizar la cantidad de mensajes (M), ¿cuál elegís y por qué?',
        )}`,
        a: ans(
          `${sub('1) Conocimiento de propiedades topológicas')}
<p>El sistema sabe que la red es un <strong>anillo</strong>: es conocimiento de <strong>propiedades topológicas</strong>. Un broadcast lo ignora y trata la red como si fuera completa o desconocida; sabiendo que es un anillo, los mensajes pueden recorrerlo en orden, nodo a nodo.</p>
${sub('2) El acumulador')}
<p>Con broadcast, cada sensor manda n − 1 mensajes y recibe n − 1 respuestas: 2(n − 1) por sensor, <strong>O(n²)</strong> en total. Un único mensaje acumulador que da una vuelta al anillo usa un mensaje por enlace: <strong>M = n</strong>. Además, con delays unitarios, tarda n unidades de tiempo.</p>`,
          A.conocimiento,
          A.costo,
        ),
      },
    ],
  },
];

/* ================================================================ */

const TX: FinalesText = {
  answer: 'Ver respuesta',
  alsoIn: 'También en:',
  cols: ['Tema', 'Veces', 'Dónde'],
  themes: {
    sc: 'Sección crítica y propiedades de corrección',
    problemas: 'Busy wait, race condition, deadlock y starvation',
    sem: 'Semáforos y monitores',
    fj: 'Fork-join y work stealing',
    modelos: 'Comparar los modelos de concurrencia',
    async: 'Programación asincrónica vs threads',
    actores: 'Modelo de actores y Actix',
    petri: 'Redes de Petri: definición, grafo de alcance, redes clásicas',
    petriModelo: 'Redes de Petri: modelar un enunciado',
    redes: 'Modelo OSI y sockets',
    amb: 'Ambientes distribuidos: entidades, eventos, conocimiento',
    em: 'Exclusión mutua distribuida',
    lider: 'Elección de líder',
    deadlock: 'Deadlock distribuido: detección y prevención',
    tx: 'Transacciones: ACID, implementación y commit en dos fases',
    cc: 'Control de concurrencia: 2PL, timestamps, optimista',
    diseno: 'Diseño de un sistema (reservas, actores)',
  },
};

const GUIDE = {
  title: 'Cómo usar esta sección y qué se repite',
  before: `
<p>Los finales de <strong>2C 2024 a 2C 2026</strong>, ejercicio por ejercicio, con una respuesta corregida contra el contenido de la materia. Cada respuesta está <strong>plegada</strong>: intentá contestar primero (en voz alta o en papel) y después abrí <strong>Ver respuesta</strong> para comparar. Al pie de cada una hay links a los temas del resumen que lo explican en detalle, y debajo de cada enunciado, los otros finales que tomaron lo mismo.</p>
<p>Casi todos tienen la misma forma: <strong>cuatro ejercicios de teoría</strong> y un <strong>quinto de aplicación</strong> (un sistema de reservas con transacciones, un sistema con actores o una red de Petri). El de diciembre de 2026 tuvo cuatro, con dos de aplicación. Y se repiten muchísimo. Este cuadro cuenta cuántas veces se tomó cada tema y en qué finales:</p>`,
  after: `
<p><strong>Cómo encarar el ejercicio 5 de reservas</strong> (entradas, pasajes, hotel, restaurante, vehículos, turnos). Es siempre el mismo problema: muchos usuarios compiten por un recurso que se reserva, se paga con un servicio externo y no se puede vender dos veces. Una receta que cubre lo que piden:</p>
<ol>
<li><strong>Entidades:</strong> usuario, servicio de reservas (coordinador), inventario del recurso, pasarela de pagos y un worker de vencimientos.</li>
<li><strong>Problemas de concurrencia:</strong> sobreventa (race condition sobre el mismo recurso), recursos trabados por usuarios que abandonan o servidores que caen, deadlock por locks tomados en distinto orden, y cobros sin reserva (o reservas sin cobro) cuando intervienen varios servicios.</li>
<li><strong>Reserva temporal:</strong> una transacción corta con lock exclusivo (2PL estricto) que pasa el recurso a RESERVADO, con dueño y vencimiento, y suelta el lock enseguida. Nunca dejar un lock tomado mientras se espera a una persona, y tomar los locks siempre en el mismo orden.</li>
<li><strong>Confirmación:</strong> commit en dos fases entre el inventario y los pagos (o una actualización condicional, si hay un solo servicio). El pago, idempotente.</li>
<li><strong>Vencimientos:</strong> el worker libera lo vencido con una actualización condicional, con la condición opuesta a la de la confirmación (<code>expires &lt;= now</code> contra <code>expires &gt; now</code>): entre el pago y el vencimiento gana uno solo. Con 2PC, una reserva que ya votó YES no vence.</li>
<li><strong>Diagrama</strong> de mensajes entre las entidades y una <strong>tabla de casos</strong>: éxito, dos usuarios por el mismo recurso, pago rechazado, timeout, caída de un servidor.</li>
</ol>
<p>El tema que sigue resuelve uno completo, paso a paso: la compra de pasajes de avión. El siguiente hace lo mismo con el segundo tipo de ejercicio 5 más frecuente, modelar con una red de Petri: la estación de carga.</p>
<span class="tip">En los de teoría piden casi siempre lo mismo: definir, comparar (una tabla ayuda mucho), dar un ejemplo y justificar. Si piden "graficar", hacé el diagrama aunque sea en texto: columnas con flechas para los mensajes, o la lista de lugares y transiciones de la red.</span>
<p class="ej-teo">Fuente: el apunte de finales que circula entre estudiantes. Algunos enunciados se reconstruyeron de memoria. Donde la respuesta del apunte no coincide con la materia, acá se sigue a la materia y se avisa.</p>`,
};

export const FINALES_SECTION: Section = {
  slug: 'finales',
  title: 'Finales resueltos',
  short: 'Finales',
  icon: '📝',
  color: '#a3e635',
  tag: 'Práctica',
  tagline: 'Los finales de 2024 a 2026 resueltos ejercicio por ejercicio, y qué temas se repiten.',
  topics: finalesTopics(GUIDE, { pasajes: PASAJES, carga: CARGA }, FINALES, EXTRA, TX),
};
