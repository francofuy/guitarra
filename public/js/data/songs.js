// Canciones de ejemplo: tradicionales de dominio público y dos ruedas de acordes propias.
export const DEMO_SONGS = [
  {
    id: 'demo-cucaracha', title: 'La cucaracha', artist: 'Tradicional mexicana', beats: 3, bpm: 100, pattern: 'vals', per: 3, demo: true,
    durations: { 0: 9, 1: 3, 2: 9, 3: 3, 4: 9, 5: 3, 6: 9, 7: 3 },
    text: `[Coro]
C
La cucaracha, la cucaracha
                G7
ya no puede caminar
G7
porque no tiene, porque le faltan
                    C
las dos patitas de atrás
[Coro otra vez]
C
La cucaracha, la cucaracha
                G7
ya no puede caminar
G7
porque no tiene, porque le faltan
                    C
las dos patitas de atrás`,
  },
  {
    id: 'demo-noche', title: 'Noche de paz', artist: 'Franz Xaver Gruber · letra de Federico Fliedner', beats: 3, bpm: 84, pattern: 'vals', per: 6, demo: true,
    durations: { 0: 12, 9: 3, 10: 3, 11: 6 },
    text: `[Estrofa]
G
Noche de paz, noche de amor
D7             G
Todo duerme en derredor
C                      G
Entre los astros que esparcen su luz
C                     G
bella anunciando al niñito Jesús
D7                    G
Brilla la estrella de paz
G           D7        G
Brilla la estrella de paz`,
  },
  {
    id: 'demo-cuatro', title: 'Rueda de cuatro acordes', artist: 'Ejercicio', beats: 4, bpm: 76, pattern: 'popular', per: 4, demo: true,
    text: `[Vuelta 1]
G  D  Em  C
[Vuelta 2]
G  D  Em  C
[Vuelta 3]
G  D  Em  C
[Final]
G`,
  },
  {
    id: 'demo-blues', title: 'Blues de doce compases en La', artist: 'Ejercicio', beats: 4, bpm: 84, pattern: 'rock', per: 4, demo: true,
    text: `[Compases 1 a 4]
A7  A7  A7  A7
[Compases 5 a 8]
D7  D7  A7  A7
[Compases 9 a 12]
E7  D7  A7  E7`,
  },
];
