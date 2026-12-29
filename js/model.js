/* Wyposażenie biura do mapy 3D. Obrysy pomieszczeń i drzwi mapa bierze z dane.js (plan).
   Metry, układ jak w dane.js: x = wschód, y = północ. Prostokąty: x0, y0, x1, y1. Kąty w stopniach od osi x, przeciwnie do zegara.
   Pozycje zmierzone na zdjęciach wyprostowanych do rzutu z góry.
   Po zmianie czegokolwiek w tym pliku trzeba od nowa wypalić cienie: _warsztat/narzedzia/wypal.ps1 */
window.SPACER.model = {
  wersja: 3,       // zwiększ po ponownym wypaleniu cieni, żeby przeglądarki pobrały nowy plik
  wysokosc: 1.05,  // na tej wysokości ściany są "ucięte", żeby było widać środek
  parapet: .62,

  /* Podpisy na dużej mapie: domyślnie na środku pokoju, tu wyjątki [x, y]. Podpis bieżącego pokoju wisi nad znacznikiem. */
  etykiety: { korytarz: [.93, 1.6], budki: [-2.6, -.2], lounge: [4.3, 3.5], sala: [4.3, -.1] },

  podlogi: {
    wejscie: '#d8cebd', korytarz: '#c3bab3', sala: '#beb5af', lounge: '#c3bab3', kuchnia: '#b9b2b0',
    gabinet: '#bab3b2', narozny: '#beb5af', zespol: '#beb5af', budki: '#8b8c92', open: '#8b8c92'
  },
  dywan: { pokoj: 'lounge', kolor: '#4a628f', p: [[1.97, 2.2], [2.1, 2.05], [3.8, 1.85], [6.0, 1.55], [6.6, 1.55], [6.6, 5.24], [5.0, 5.24], [2.15, 4.95], [1.97, 4.8]] },

  /* Pokoje, których nie ma w spacerze: widać je na mapie, ale nie da się do nich przejść */
  pozaSpacerem: [
    { id: 'poza-1', podloga: '#beb5af', p: [[2.66, 7.20], [4.68, 7.20], [4.68, 8.05], [6.85, 8.05], [6.85, 10.20], [2.66, 10.20]], drzwi: [2.94, 7.08, 3.74, 7.20] }
  ],

  /* Pełne bryły między pokojami: szafy w zabudowie i grube ściany */
  bryly: [
    [-4.25, 5.60, 0, 6.22], [-.47, 1.07, 0, 4.76], [-.42, 6.96, 0, 10.20], [-.55, -1.60, 0, .08], [-.55, .79, 0, 1.20],
    [-.34, -3.90, .02, -1.55], [-4.39, 1.07, 0, 1.58], [-1.27, -3.56, -.34, -3.06], [1.87, 1.10, 3.64, 1.51], [1.87, 5.61, 3.77, 6.02]
  ],
  okna: [
    [-4.7, -7.20, -4.4, -6.40], [-4.7, -5.05, -4.4, -4.10], [-4.7, -2.70, -4.4, -1.90],
    [-4.4, 1.85, -4.1, 2.95], [-4.4, 4.10, -4.1, 5.10],
    [-4.5, 6.60, -4.2, 7.50], [-4.5, 8.60, -4.2, 9.65], [-2.0, 10.55, -.9, 10.85],
    [1.1, 10.15, 1.9, 10.45], [6.8, 6.30, 7.1, 7.45], [6.55, 2.30, 6.85, 3.10], [6.55, 4.05, 6.85, 4.95], [6.45, -.30, 6.75, 1.00]
  ],
  szklane: [[1.86, -1.36, 1.98, .18], [3.72, 1.39, 5.10, 1.52], [5.24, 1.39, 6.44, 1.52]],

  /* Kolor ścian w wybranych miejscach (prostokąt, w którym leży ściana) */
  akcenty: [
    [6.55, 1.45, 6.7, 5.30, '#4a70bf'], [-.02, -.30, .06, 1.12, '#4a70bf'],
    [-4.45, -1.50, -2.66, -.26, '#43464e'], [-4.45, -.20, -2.66, 1.14, '#43464e']
  ],

  /* zawias x, y, kąt, szerokość */
  drzwi: [
    [.62, -1.70, -98, .76], [2.0, 1.08, -6, .74], [-.58, .77, 168, .70], [-1.71, -1.67, -72, .76],
    [-.50, 5.56, 188, .80], [-.45, 6.26, 174, .70], [2.46, 7.23, 94, .86], [2.94, 7.15, 0, .80]
  ],

  meble: [
    /* Sala konferencyjna */
    ['stol', 3.15, -.68, 5.45, .52, '#8a5a3c'],
    ['krzeslo', 3.70, .78, -90], ['krzeslo', 4.35, .80, -90], ['krzeslo', 5.00, .78, -90],
    ['krzeslo', 3.70, -.95, 90], ['krzeslo', 4.35, -.97, 90], ['krzeslo', 5.00, -.95, 90],
    ['krzeslo', 2.90, -.10, 0], ['krzeslo', 5.72, -.12, 180],
    ['szafka', 5.95, -1.39, 6.48, -.80, .95, '#7d5a40'], ['flipchart', 2.45, -1.10, 35], ['kubek', 4.45, -.08],

    /* Lounge */
    ['sofa', 2.30, 2.87, 3.20, 4.35, 0, '#6d6169', ['#ffc928', '#4b82dc']],
    ['sofa', 4.95, 2.90, 5.72, 3.58, 180, '#6d6169', ['#e8472f']], ['sofa', 4.95, 3.64, 5.72, 4.32, 180, '#6d6169', ['#4b82dc']],
    ['szklanyStolik', 3.72, 3.12, 4.22, 4.20],
    ['palma', 2.45, 1.86, .62], ['palma', 3.20, 1.82, .5], ['krzak', 4.50, 1.80, .34], ['krzak', 5.42, 1.82, .36], ['krzak', 6.30, 3.62, .38],
    ['palma', 2.22, 5.38, .42], ['rollup', 2.62, 5.44, 3.66],
    ['szafka', 6.10, 1.56, 6.58, 2.10, .55, '#b77f52'], ['drukarka', 6.16, 1.62, 6.54, 2.02],
    ['dystrybutor', 6.12, 4.72], ['odkurzacz', 6.36, 2.52],
    ['zielonaSciana', 1.90, 1.52, 2.50, 1.60], ['zielonaSciana', 1.88, 5.53, 2.44, 5.61],

    /* Korytarz */
    ['wieszak', .20, -1.24], ['romb', 0, 3.02, .55, .19], ['romb', 0, 3.50, .40, .15], ['romb', 0, 3.86, .62, .17], ['romb', 0, 4.18, .34, .13],
    ['gasnica', .10, .92],

    /* Kuchnia */
    ['blat', 4.82, 5.37, 6.83, 5.92], ['kuchnia', 4.82, 5.37],
    ['stol', 5.40, 7.18, 5.95, 7.85, '#c99b62'], ['taboret', 5.22, 7.36], ['taboret', 6.13, 7.36], ['kosz', 6.50, 6.88, .17, .62, '#8d9299'],

    /* Gabinet */
    ['biurko', .80, 9.40, 2.00, 10.08, '#4c4141'], ['fotel', 1.38, 9.16, 90, '#33406e'], ['laptop', 1.38, 9.76, 90, '#aeb4bd'],
    ['biurko', .30, 7.22, 1.50, 7.82, '#d9b078'], ['fotel', .90, 8.08, -90, '#33406e'], ['laptop', .82, 7.50, -90],
    ['lampa', 2.24, 9.92],

    /* Pokój narożny */
    ['biurko', -4.10, 7.48, -2.93, 8.26, '#d9a566'], ['biurko', -4.10, 8.28, -2.93, 9.06, '#d9a566'],
    ['fotel', -3.42, 7.16, 90], ['fotel', -3.30, 9.40, -90], ['monitor', -3.62, 7.98, -90], ['klawiatura', -3.55, 7.66, 90], ['laptop', -3.42, 8.78, -90], ['doniczka', -3.12, 8.25],
    ['biurko', -1.70, 8.00, -.55, 8.58, '#d9a566'], ['biurko', -1.70, 8.60, -.55, 9.18, '#d9a566'],
    ['fotel', -1.18, 7.66, 90], ['fotel', -1.30, 9.52, -90], ['scianka', -.52, 7.30, -.45, 9.55],
    ['szafka', -4.22, 10.12, -2.62, 10.58, 1.0, '#e4e4e2'],

    /* Pokój zespołu */
    ['biurko', -4.06, 3.04, -2.50, 3.84, '#d9a566'], ['biurko', -4.06, 3.86, -2.50, 4.66, '#d9a566'],
    ['fotel', -3.20, 2.70, 90, '#33406e'], ['fotel', -2.92, 5.00, -90], ['monitor', -3.05, 3.92, 90], ['laptop', -3.28, 3.36, 90], ['laptop', -3.50, 4.40, -90],
    ['biurko', -1.70, 2.50, -.50, 3.12, '#d9a566'], ['biurko', -1.70, 3.14, -.50, 3.92, '#d9a566'],
    ['fotel', -1.20, 2.16, 90, '#33406e'], ['fotel', -1.22, 4.28, -90], ['monitor', -1.05, 3.02, 90], ['laptop', -1.05, 2.74, 90], ['laptop', -1.05, 3.58, -90],
    ['scianka', -2.92, 1.60, -1.72, 1.67],

    /* Budki */
    ['szafka', -1.22, -1.36, -.60, -.74, 1.04, '#b9bec6'],
    ['stolikBudka', -3.95, .62], ['krzeslo', -3.72, .12, 90, '#4a4d55'], ['stolikBudka', -3.95, -.62], ['krzeslo', -3.72, -1.12, 90, '#4a4d55'],
    ['szyba', -2.625, -1.40, -2.625, -.48], ['szyba', -2.625, -.02, -1.75, .24],

    /* Open space */
    ['biurko', -4.25, -5.94, -3.02, -5.35, '#d9a566'], ['biurko', -4.25, -5.33, -3.02, -4.74, '#d9a566'],
    ['fotel', -3.70, -6.28, 90], ['fotel', -3.62, -4.40, -90, '#33406e'], ['papiery', -3.22, -5.60], ['papiery', -3.24, -5.06], ['laptop', -3.78, -5.64, 90],
    ['biurko', -2.68, -6.72, -1.52, -6.12, '#d9a566'], ['biurko', -1.50, -6.74, -.40, -6.16, '#d9a566'], ['biurko', -1.50, -6.14, -.40, -5.56, '#d9a566'],
    ['fotel', -2.05, -7.06, 90], ['fotel', -.92, -7.08, 90], ['fotel', -.90, -5.20, -90, '#33406e'], ['monitor', -2.00, -6.30, 90], ['papiery', -2.50, -6.40], ['papiery', -1.28, -6.10], ['laptop', -.85, -5.86, -90], ['monitor', -.80, -6.30, 90],
    ['biurko', -4.12, -3.36, -2.95, -2.74, '#5d4a42'], ['fotel', -3.55, -2.38, -90], ['papiery', -3.12, -3.14], ['laptop', -3.68, -3.02, -90],
    ['szafka', -.78, -3.03, -.36, -1.70, 1.04, '#e4e4e2'], ['tablica', -1.24, -3.62, -.52, -3.57],

    /* Pokój poza spacerem (układ z rysunku użytkownika): regal = środek tylnej krawędzi x, y, przodem w stronę kąta, szerokość */
    ['regal', 2.67, 8.95, 0, 1.60], ['regal', 3.90, 10.19, -90, 1.50],
    ['biurko', 5.08, 8.10, 5.68, 9.30, '#d9a566', true], ['fotel', 6.02, 8.70, 180], ['laptop', 5.40, 8.70, 180]
  ]
};
