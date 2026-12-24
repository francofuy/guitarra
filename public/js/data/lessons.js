// El curso. Cada lección es una lista de pasos; los que tienen `t` distinto de 'text' escuchan.
const text = (title, body, fig = null) => ({ t: 'text', title, body, fig });
const chord = (name, body = '') => ({ t: 'chord', chord: name, body });
const strings = (name) => ({ t: 'strings', chord: name });
const changes = (a, b, goal = 20) => ({ t: 'changes', pair: [a, b], goal });
const notes = (seq, title, body = '') => ({ t: 'notes', seq, title, body });
const rhythm = (pattern, bpm, chordName, body = '') => ({ t: 'rhythm', pattern, bpm, chord: chordName, body });

export const MODULES = [
  {
    name: 'Antes de tocar',
    lessons: [
      {
        id: 1, title: 'Conoce tu guitarra', min: 5, steps: [
          text('Las partes que vas a usar', ['Las <b>clavijas</b> tensan las cuerdas y sirven para afinar. Los <b>trastes</b> son las barras de metal del mástil: al pisar una cuerda justo detrás de uno, la nota sube.', 'La <b>boca</b> es el agujero por donde sale el sonido. Ahí, o un poco más hacia el puente, pulsarás las cuerdas.'], { kind: 'guitar' }),
          text('Las cuerdas se cuentan de abajo arriba', ['La <b>cuerda 1</b> es la más fina y la más cercana al suelo. La <b>cuerda 6</b> es la más gruesa y queda junto a tu cara.', 'De la 6 a la 1 suenan: <b>Mi, La, Re, Sol, Si, Mi</b>. En notación inglesa, que verás en casi todas las canciones: <b>E, A, D, G, B, E</b>.'], { kind: 'openneck' }),
          text('Los dedos también tienen número', ['En la mano que pisa las cuerdas: <b>1</b> índice, <b>2</b> medio, <b>3</b> anular, <b>4</b> meñique. El pulgar se queda detrás del mástil.', 'Los diagramas usan esos números para decirte qué dedo va en cada sitio.'], { kind: 'fingers' }),
        ],
      },
      {
        id: 2, title: 'Siéntate y coge la púa', min: 4, steps: [
          text('Una postura que no duela', ['Siéntate en una silla sin brazos. Apoya la curva de la guitarra en el muslo y pégala al cuerpo, con el mástil un poco hacia arriba.', 'La mano del mástil no sostiene la guitarra: si la sueltas, no debe caerse. Los hombros, abajo y sueltos.'], null),
          text('La púa, corta y sin apretar', ['Ponla sobre el lado del índice y sujétala con el pulgar. Que asome solo medio centímetro.', 'Agárrala lo justo para que no se escape. Si no tienes púa, usa la yema del pulgar: todo el curso funciona igual.'], null),
          text('Las yemas van a molestar un poco', ['Durante las dos primeras semanas es normal que las yemas estén sensibles. Practica <b>10 o 15 minutos al día</b> mejor que dos horas el domingo.', 'Si te duele la muñeca o el antebrazo, para: eso no es normal y suele venir de apretar de más.'], null),
        ],
      },
      {
        id: 3, title: 'Afina', min: 5, steps: [
          text('Siempre lo primero', ['Una guitarra desafinada hace que todo suene mal aunque lo toques bien. Afina cada vez que la cojas.', 'Pulsa <b>una sola cuerda</b> y déjala sonar. Si la aguja está a la izquierda, la nota está baja: tensa. Si está a la derecha, afloja. Gira poco a poco.'], null),
          { t: 'tuner' },
        ],
      },
      {
        id: 4, title: 'Lee diagramas y tablatura', min: 5, steps: [
          text('El diagrama es el mástil de pie', ['Las líneas verticales son las cuerdas, con la 6 a la izquierda. Las horizontales son los trastes. Cada punto es un dedo.', 'Arriba, un <b>círculo</b> significa que la cuerda suena al aire y una <b>equis</b>, que no se toca. Este es Do mayor.'], { kind: 'chord', chord: 'C' }),
          text('La tablatura es el mástil tumbado', ['Seis líneas, con la cuerda 1 <b>arriba</b>. El número dice qué traste pisar y se lee de izquierda a derecha. Un 0 es la cuerda al aire.', 'Esto es el principio de una melodía que tocarás muy pronto.'], { kind: 'tab', seq: 'himno', count: 8 }),
        ],
      },
    ],
  },
  {
    name: 'Primeros sonidos',
    lessons: [
      {
        id: 5, title: 'Una cuerda cada vez', min: 8, steps: [
          text('Pulsa hacia abajo, sin prisa', ['Apoya la palma cerca del puente, sin tapar las cuerdas. Pulsa hacia el suelo con un movimiento pequeño de muñeca.', 'La app escucha y avanza cuando oye la cuerda correcta.'], null),
          notes('aire', 'De la 6 a la 1'),
          notes('aireMezcla', 'Ahora salteadas', 'Mira la tablatura, no la mano. Fallar de cuerda es normal al principio.'),
        ],
      },
      {
        id: 6, title: 'Pisa tu primera nota', min: 8, steps: [
          text('Justo detrás del traste', ['Pisa con la <b>punta</b> del dedo, pegado al traste metálico pero sin ponerte encima. Cuanto más cerca, menos fuerza hace falta.', 'Si zumba, estás lejos del traste. Si suena apagada, otro dedo la está tocando o falta un poco de presión.'], { kind: 'neck', dots: [{ s: 5, f: 1, label: 1 }, { s: 5, f: 3, label: 3 }], label: 'Cuerda 1: dedo 1 en el traste 1 y dedo 3 en el traste 3' }),
          notes('pisar', 'Trastes 1 y 3 en las cuerdas 1 y 2'),
        ],
      },
      {
        id: 7, title: 'La araña', min: 8, steps: [
          text('El calentamiento de siempre', ['Un dedo por traste: 1, 2, 3 y 4, subiendo de cuerda en cuerda. Deja cada dedo puesto hasta que cambies de cuerda.', 'Ve despacio. Aquí importa que las 24 notas suenen limpias, no la velocidad.'], { kind: 'neck', dots: [1, 2, 3, 4].map((f) => ({ s: 0, f, label: f })), label: 'Cuerda 6: dedos 1, 2, 3 y 4 en los trastes 1 a 4' }),
          notes('arana', 'Las 24 notas'),
        ],
      },
      {
        id: 8, title: 'Tu primera melodía', min: 10, steps: [
          text('El Himno a la alegría', ['Beethoven lo escribió con notas que van de una en una, así que cae perfecto bajo los dedos. Dedo 1 para el traste 1 y dedo 3 para el traste 3.', 'Escúchalo antes con el botón del altavoz y luego tócalo a tu ritmo: la app te espera.'], null),
          notes('himno', 'Himno a la alegría'),
        ],
      },
    ],
  },
  {
    name: 'Primeros acordes',
    lessons: [
      {
        id: 9, title: 'Mi menor (Em)', min: 8, steps: [
          text('Dos dedos y suenan las seis', ['Un acorde son varias notas a la vez. Mi menor es el más agradecido: dedos 2 y 3 en el traste 2, y se tocan <b>todas</b> las cuerdas.', 'Arquea los dedos para que no rocen las cuerdas de al lado.'], { kind: 'chord', chord: 'Em' }),
          strings('Em'),
          chord('Em', 'Rasguea de la cuerda 6 a la 1 con un solo movimiento y déjalo sonar.'),
        ],
      },
      {
        id: 10, title: 'La menor (Am)', min: 8, steps: [
          text('Tres dedos, cinco cuerdas', ['Dedo 1 en el traste 1 de la cuerda 2. Dedos 2 y 3 en el traste 2 de las cuerdas 4 y 3.', 'La cuerda 6 no se toca: empieza el rasgueo en la 5.'], { kind: 'chord', chord: 'Am' }),
          strings('Am'),
          chord('Am', 'Apunta con la púa a la cuerda 5 antes de bajar.'),
        ],
      },
      {
        id: 11, title: 'Tu primer cambio', min: 10, steps: [
          text('Los dedos 2 y 3 viajan juntos', ['En Em y en Am, los dedos 2 y 3 forman la <b>misma pareja</b>. Levántalos a la vez y bájalos una cuerda más abajo; luego añade el 1.', 'Cambiar de acorde es lo que más cuesta y lo que más desbloquea. Se entrena contando cambios en un minuto.'], { kind: 'pair', chords: ['Em', 'Am'] }),
          changes('Em', 'Am', 12),
        ],
      },
      {
        id: 12, title: 'Mi mayor (E)', min: 8, steps: [
          text('Ya casi te lo sabes', ['Es la forma de La menor subida una cuerda. Se tocan las seis.', 'Compáralo con Mi menor: solo cambia el dedo 1, y pasa de sonar triste a sonar alegre. Esa nota es la <b>tercera</b>, la que decide si un acorde es mayor o menor.'], { kind: 'pair', chords: ['E', 'Am'] }),
          chord('E'),
          changes('E', 'Am', 15),
        ],
      },
    ],
  },
  {
    name: 'Ritmo',
    lessons: [
      {
        id: 13, title: 'Cuatro golpes por compás', min: 8, steps: [
          text('El pulso manda', ['Casi toda la música que conoces se cuenta de cuatro en cuatro: <b>1, 2, 3, 4</b>. Marca el pie y da un golpe hacia abajo en cada número.', 'La app mide si llegas antes o después del clic. No distingue si el golpe va hacia arriba o hacia abajo: eso vigílalo tú.'], { kind: 'pattern', name: 'negras' }),
          rhythm('negras', 60, 'Em', 'Con Em, un golpe por clic.'),
          rhythm('negras', 80, 'Em', 'Lo mismo, un poco más rápido.'),
        ],
      },
      {
        id: 14, title: 'La mano que no para', min: 10, steps: [
          text('Abajo en el número, arriba en la «y»', ['Cuenta <b>1 y 2 y 3 y 4 y</b>. La mano baja en los números y sube en las «y», como un péndulo.', 'Al subir basta con tocar las tres o cuatro cuerdas finas.'], { kind: 'pattern', name: 'corcheas' }),
          rhythm('corcheas', 55, 'Em'),
          rhythm('rock', 65, 'Am', 'Dos golpes largos y cuatro seguidos. La mano sigue moviéndose aunque no toque.'),
        ],
      },
      {
        id: 15, title: 'El rasgueo comodín', min: 12, steps: [
          text('Abajo, abajo-arriba, arriba-abajo-arriba', ['Con este patrón puedes acompañar cientos de canciones. El truco está en el tercer pulso: la mano baja <b>sin tocar</b> y suena al volver.', 'Dilo en voz alta antes de tocarlo.'], { kind: 'pattern', name: 'popular' }),
          rhythm('popular', 55, 'Em'),
          rhythm('popular', 75, 'Am'),
        ],
      },
    ],
  },
  {
    name: 'Los acordes de mil canciones',
    lessons: [
      {
        id: 16, title: 'Re (D) y La (A)', min: 12, steps: [
          text('Re: un triángulo en las finas', ['Solo cuatro cuerdas: empieza en la 4. Los dedos 1 y 2 en el traste 2 y el 3 en el traste 3.'], { kind: 'chord', chord: 'D' }),
          chord('D'),
          text('La: tres en fila', ['Tres dedos en el mismo traste, apretados. Si no caben, junta el 1 un poco por detrás. Empieza en la cuerda 5.'], { kind: 'chord', chord: 'A' }),
          chord('A'),
          changes('D', 'A', 15),
        ],
      },
      {
        id: 17, title: 'Sol (G)', min: 10, steps: [
          text('El más abierto', ['Dedo 3 en la cuerda 6, dedo 2 en la 5 y dedo 4 en la 1. Las tres de en medio suenan al aire.', 'Colocar el meñique cuesta al principio, pero deja la mano lista para pasar a Do.'], { kind: 'chord', chord: 'G' }),
          strings('G'),
          chord('G'),
          changes('G', 'Em', 15),
        ],
      },
      {
        id: 18, title: 'Do (C)', min: 12, steps: [
          text('Una escalera de tres dedos', ['Dedos 3, 2 y 1 en los trastes 3, 2 y 1. Arquea mucho el dedo 1: la cuerda 1 tiene que sonar al aire.'], { kind: 'chord', chord: 'C' }),
          strings('C'),
          chord('C'),
          changes('C', 'Am', 20),
          changes('C', 'G', 15),
        ],
      },
      {
        id: 19, title: 'Cuatro acordes, mil canciones', min: 12, steps: [
          text('Sol, Re, Mi menor, Do', ['Es una de las secuencias más usadas del pop y el rock. Los músicos la llaman <b>I–V–vi–IV</b>: el primer, quinto, sexto y cuarto acorde de la tonalidad.', 'Practica los cambios que faltan y luego toca una canción completa.'], { kind: 'pair', chords: ['G', 'D', 'Em', 'C'] }),
          changes('G', 'D', 20),
          changes('Em', 'C', 20),
          { t: 'song', song: 'demo-cuatro' },
        ],
      },
      {
        id: 20, title: 'Re menor (Dm)', min: 8, steps: [
          text('El hermano triste de Re', ['Cuatro cuerdas, como Re. El dedo 1 va al traste 1 de la cuerda 1. Con Dm, Am y E ya puedes tocar en <b>La menor</b>.'], { kind: 'chord', chord: 'Dm' }),
          chord('Dm'),
          changes('Dm', 'Am', 20),
        ],
      },
    ],
  },
  {
    name: 'Séptimas y tu primera canción',
    lessons: [
      {
        id: 21, title: 'Séptimas: G7, C7, D7', min: 12, steps: [
          text('Acordes que piden volver a casa', ['Una séptima añade una nota que crea tensión. <b>G7</b> quiere resolver en Do; <b>D7</b>, en Sol.'], { kind: 'pair', chords: ['G7', 'D7', 'C7'] }),
          chord('G7'),
          chord('D7'),
          changes('C', 'G7', 18),
        ],
      },
      {
        id: 22, title: 'Toca «La cucaracha»', min: 12, steps: [
          text('Dos acordes y una canción entera', ['Solo Do y Sol séptima, en compás de tres: un golpe y dos más suaves.', 'Primero en modo «Me espera», que avanza cuando aciertas. Después, a tempo.'], { kind: 'pair', chords: ['C', 'G7'] }),
          rhythm('vals', 90, 'C', 'Uno, dos, tres. El uno, más fuerte.'),
          { t: 'song', song: 'demo-cucaracha' },
        ],
      },
      {
        id: 23, title: 'Blues en La', min: 14, steps: [
          text('Doce compases que lo empezaron todo', ['El blues usa tres séptimas: <b>A7, D7 y E7</b>. Cuatro compases de A7, dos de D7, dos de A7, uno de E7, uno de D7, uno de A7 y uno de E7 para volver a empezar.'], { kind: 'pair', chords: ['A7', 'D7', 'E7'] }),
          chord('A7'),
          chord('E7'),
          changes('A7', 'D7', 20),
          { t: 'song', song: 'demo-blues' },
        ],
      },
    ],
  },
  {
    name: 'Cejillas y más allá',
    lessons: [
      {
        id: 24, title: 'Fa (F) sin sufrir', min: 15, steps: [
          text('Empieza por la versión pequeña', ['El índice tapa solo las cuerdas 1 y 2. Es un Fa de verdad y suena en cualquier canción.'], { kind: 'chord', chord: 'F', voicing: 1 }),
          { t: 'chord', chord: 'F', voicing: 1, body: 'Cuatro cuerdas: empieza en la 4.' },
          text('La cejilla completa', ['El índice cruza las seis cuerdas. Gíralo un poco hacia el lado duro, el del pulgar, y pégalo al traste. El peso del brazo ayuda más que apretar.', 'Tarda semanas en salir limpia. Dos minutos al día bastan.'], { kind: 'chord', chord: 'F' }),
          strings('F'),
          chord('F', 'Si no sale todavía, salta este paso y vuelve mañana.'),
        ],
      },
      {
        id: 25, title: 'Una forma, doce acordes', min: 12, steps: [
          text('La forma de Mi se mueve', ['La cejilla de Fa es la forma de <b>Mi</b> con el índice haciendo de cejuela. Desplázala y cambia de nombre: traste 1 es Fa, 3 es Sol, 5 es La.', 'La forma de <b>La</b> hace lo mismo con la raíz en la cuerda 5: traste 2 es Si, 3 es Do.'], { kind: 'pair', chords: ['F', 'Bm'] }),
          chord('Bm', 'La forma de La menor, con cejilla en el traste 2.'),
          changes('Bm', 'G', 15),
        ],
      },
      {
        id: 26, title: 'Arpegios y pentatónica', min: 15, steps: [
          text('Las notas del acorde, de una en una', ['Mantén la postura completa y pulsa cuerda por cuerda. El pulgar toca las graves; índice, medio y anular, las cuerdas 3, 2 y 1.'], { kind: 'chord', chord: 'C' }),
          notes('arpegioDo', 'Arpegio de Do'),
          text('Cinco notas para improvisar', ['La pentatónica menor es la escala de los solos de rock y blues. Esta posición empieza en el traste 5 y suena bien sobre todo el blues en La de antes.'], { kind: 'neck', from: 4, to: 9, seq: 'pentatonica', label: 'Pentatónica menor de La en el traste 5' }),
          notes('pentatonica', 'Pentatónica menor de La'),
        ],
      },
    ],
  },
];

export const LESSONS = MODULES.flatMap((m, i) => m.lessons.map((l) => ({ ...l, module: i })));
