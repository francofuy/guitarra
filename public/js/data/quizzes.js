// Preguntas de lectura de acordes. La primera opción es la correcta; en pantalla se barajan.
// Opciones: t texto, c símbolo, l nombre largo, d diagrama. Encima de la pregunta: name, frets o diagram.
const t = (...list) => list.map((x) => ({ t: x }));
const c = (...list) => list.map((x) => ({ c: x }));
const l = (...list) => list.map((x) => ({ l: x }));
const d = (...list) => list.map((x) => ({ d: x }));

export const QUIZZES = {
  letras: { title: '¿Qué nota es?', questions: [
    { q: '¿Qué acorde es?', name: 'C', options: l('C', 'D', 'G', 'A'), why: 'C es Do. La cuenta empieza en A, que es La.' },
    { q: '¿Qué acorde es?', name: 'E', options: l('E', 'A', 'D', 'B'), why: 'E es Mi, como la cuerda 6 al aire.' },
    { q: '¿Cómo se escribe Sol mayor?', options: [...c('G'), ...t('S'), ...c('F', 'B')], why: 'G es Sol. La S no existe en esta notación.' },
    { q: '¿Cómo se escribe La mayor?', options: [...c('A'), ...t('L'), ...c('E', 'C')], why: 'A es La, la primera letra.' },
    { q: '¿Qué te dice la letra de un acorde?', options: t('Su nota principal, la raíz', 'El dedo que va primero', 'El traste donde empieza', 'La cuerda más fina'), why: 'La letra siempre es la raíz, sea cual sea la postura.' },
  ] },
  nombres: { title: 'Mayor, menor, sostenido y bemol', questions: [
    { q: '¿Qué acorde es?', name: 'Am', options: l('Am', 'A', 'Bm', 'Em'), why: 'La m minúscula significa menor.' },
    { q: '¿Qué acorde es?', name: 'E', options: l('E', 'Em', 'F', 'B'), why: 'Sin nada detrás de la letra, el acorde es mayor.' },
    { q: '¿Cómo se escribe Re menor?', options: [...c('Dm', 'D'), ...t('Rm'), ...c('Bm')], why: 'D es Re y la m lo hace menor.' },
    { q: '¿Qué hace el signo # en F#?', options: t('Sube la nota un traste', 'Baja la nota un traste', 'Lo hace menor', 'Añade una cuerda'), why: 'F# es Fa sostenido, un traste por encima de Fa.' },
    { q: '¿Qué acorde es?', name: 'Bb', options: l('Bb', 'B', 'Bm', 'Ab'), why: 'La b minúscula es un bemol: baja la nota un traste.' },
    { q: '¿Cuál es Fa sostenido menor?', options: c('F#m', 'Fm', 'F#', 'Gm'), why: 'Letra, alteración y tipo, siempre en ese orden.' },
  ] },
  dibujo: { title: '¿Qué quiere decir?', questions: [
    { q: 'La × encima de la cuerda 6, ¿qué indica?', diagram: 'C', options: t('Esa cuerda no se toca', 'Esa cuerda suena al aire', 'Ahí va el pulgar', 'Es la más fina'), why: 'Empieza el rasgueo en la siguiente cuerda.' },
    { q: 'Los círculos vacíos de arriba, ¿qué indican?', diagram: 'Em', options: t('Cuerdas al aire: suenan sin pisarlas', 'Cuerdas que no se tocan', 'Dedos levantados que no importan', 'Trastes opcionales'), why: 'El círculo suena; la × no.' },
    { q: 'El número dentro de un punto es…', diagram: 'Am', options: t('El dedo que lo pisa', 'El traste', 'La cuerda', 'El orden en que suena'), why: '1 índice, 2 medio, 3 anular y 4 meñique. El traste lo da la altura del punto.' },
    { q: 'El 4 que hay al lado del dibujo, ¿qué indica?', diagram: 'C#m', options: t('El dibujo empieza en el traste 4', 'Hay que usar 4 dedos', 'Se repite 4 veces', 'Solo suenan 4 cuerdas'), why: 'Sin número, el dibujo empieza en el traste 1.' },
    { q: 'La barra que cruza las cuerdas es una…', diagram: 'F', options: t('Cejilla: un dedo pisa varias cuerdas', 'Cuerda rota', 'Marca de afinación', 'Pausa'), why: 'Casi siempre la hace el índice, dedo 1.' },
    { q: 'La cuerda 6, la más gruesa, ¿dónde está en el dibujo?', diagram: 'G', options: t('A la izquierda', 'A la derecha', 'Arriba', 'Abajo'), lefty: 1, why: 'Es como mirar la guitarra de frente, con el mástil hacia arriba.' },
  ] },
  primeros: { title: '¿Cuál es cuál?', questions: [
    { q: '¿Qué acorde es?', diagram: 'Em', options: c('Em', 'Am', 'E', 'D'), why: 'Dos dedos en el traste 2 y las seis cuerdas suenan.' },
    { q: '¿Cuál es Am?', name: 'Am', options: d('Am', 'E', 'Em', 'C'), why: 'Igual que E, una cuerda más hacia las finas.' },
    { q: '¿Qué acorde es?', diagram: 'E', options: c('E', 'Em', 'Am', 'G'), why: 'Es Em con el dedo 1 añadido: esa nota lo hace mayor.' },
    { q: '¿Cuál es Em?', name: 'Em', options: d('Em', 'E', 'Am', 'A'), why: 'Dedos 2 y 3 en el traste 2.' },
  ] },
  abiertos: { title: 'Ponles nombre', questions: [
    { q: '¿Qué acorde es?', diagram: 'D', options: c('D', 'Dm', 'A', 'G'), why: 'Un triángulo en las tres cuerdas finas.' },
    { q: '¿Qué acorde es?', diagram: 'A', options: c('A', 'Am', 'E', 'D'), why: 'Tres dedos en fila en el traste 2.' },
    { q: '¿Cuál es G?', name: 'G', options: d('G', 'C', 'Em', 'D'), why: 'Toca las dos puntas del mástil: cuerdas 6, 5 y 1.' },
    { q: '¿Qué acorde es?', diagram: 'C', options: c('C', 'Am', 'G', 'D'), why: 'Una escalera de tres dedos.' },
    { q: '¿Cuál es Dm?', name: 'Dm', options: d('Dm', 'D', 'Am', 'A'), why: 'La nota de la cuerda 1 baja al traste 1: esa es la tercera.' },
  ] },
  signos: { title: 'Los signos que más verás', questions: [
    { q: '¿Qué significa el 7 en G7?', options: t('Se añade la séptima menor', 'Se toca en el traste 7', 'Lleva siete notas', 'Dura siete pulsos'), why: 'El 7 solo es la séptima menor. Crea tensión.' },
    { q: '¿En qué se diferencian C7 y Cmaj7?', options: t('En la séptima: menor o mayor', 'En nada, son el mismo', 'Cmaj7 es menor', 'C7 se toca más fuerte'), why: 'maj7 lleva la séptima mayor, un traste más alta. Suena mucho más suave.' },
    { q: '¿Qué hace sus4?', options: t('Cambia la tercera por la cuarta', 'Añade cuatro notas', 'Sube cuatro trastes', 'Silencia la cuerda 4'), why: 'Sin tercera no es mayor ni menor: queda suspendido.' },
    { q: '¿Qué significa la barra en D/F#?', options: t('Re mayor con Fa# en el bajo', 'Re o Fa#, el que prefieras', 'Primero Re y luego Fa#', 'La mitad de Re'), why: 'Detrás de la barra va la nota más grave.' },
    { q: '¿Cuál es La menor séptima?', options: c('Am7', 'A7', 'Amaj7', 'Asus4'), why: 'm de menor y 7 de séptima.' },
    { q: '¿Qué significa add9?', options: t('Se suma la novena, sin séptima', 'Se usan nueve dedos', 'Va en el traste 9', 'Es lo mismo que menor'), why: 'add viene del inglés «añadir».' },
  ] },
};

const pickOthers = (pool, not, n) => pool.filter((x) => x !== not).sort(() => Math.random() - 0.5).slice(0, n);
/** Preguntas sin fin a partir de una lista de acordes. */
export function randomQuestions(pool, n = 8) {
  const bag = [];
  while (bag.length < n) bag.push(...[...pool].sort(() => Math.random() - 0.5));
  return bag.slice(0, n).map((name, i) => {
    const others = pickOthers(pool, name, 3);
    return [
      { q: '¿Qué acorde es?', diagram: name, options: c(name, ...others) },
      { q: '¿Cuál es su postura?', name, options: d(name, ...others) },
      { q: '¿Cómo se llama?', name, options: l(name, ...others) },
      { q: '¿Cómo se escribe?', long: name, options: c(name, ...others) },
    ][i % 4];
  });
}
