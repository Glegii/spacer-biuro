/* Dane spaceru: tu zmienisz nazwy, opisy, kolejność trasy i połączenia.
   Współrzędne w metrach: x = wschód, y = północ planu (północ umowna: kierunek od drzwi wejściowych w głąb korytarza).
   Kierunki przejść wyliczają się same z położenia kamer. */
window.SPACER = {
  firma: 'wedo',
  wysokoscKamery: 1.32,

  /* Zwiększ po każdej podmianie zdjęć: przeglądarki pobiorą wtedy nowe pliki zamiast zapamiętanych */
  wersja: 4,

  /* Zdjęcie na ekranie startowym i punkt [azymut, pochylenie], który ma być na środku */
  intro: { scena: 'lounge-1', widok: [333, -5] },

  pokoje: [
    { id: 'wejscie', nazwa: 'Wejście', opis: 'Hol przed drzwiami biura' },
    { id: 'korytarz', nazwa: 'Korytarz', opis: 'Łączy wszystkie pomieszczenia' },
    { id: 'sala', nazwa: 'Sala konferencyjna', opis: 'Stół dla 8 osób, projektor, flipchart' },
    { id: 'lounge', nazwa: 'Strefa lounge', opis: 'Kanapa, fotele i dużo zieleni' },
    { id: 'kuchnia', nazwa: 'Kuchnia', opis: 'Ekspres do kawy, mikrofalówka, stolik' },
    { id: 'gabinet', nazwa: 'Gabinet', opis: 'Dwa biurka i szafa na dokumenty' },
    { id: 'narozny', nazwa: 'Pokój narożny', opis: 'Cztery stanowiska, okna z dwóch stron' },
    { id: 'zespol', nazwa: 'Pokój zespołu', opis: 'Cztery stanowiska przy oknach' },
    { id: 'budki', nazwa: 'Budki do rozmów', opis: 'Dwie wyciszone budki na telefony i wideo' },
    { id: 'open', nazwa: 'Open space', opis: 'Największy pokój w biurze' }
  ],

  /* przejscia: duże romby ze strzałką.
     punkty: delikatne białe punkty, czyli dalsze miejsca widoczne z tego przystanku. Sama nazwa sceny stawia punkt tam,
     gdzie stała kamera; { do, x, y } stawia go we wskazanym miejscu, np. w drzwiach do pokoju ("pochylenie" w stopniach nadpisuje jego wysokość na zdjęciu). */
  /* widok: [azymut, pochylenie] w stopniach, czyli kadr po wejściu z menu lub przyciskiem „Dalej” */
  sceny: [
    { id: 'wejscie', pokoj: 'wejscie', x: 1.29, y: -2.45, widok: [-14, -4], przejscia: ['korytarz-1'],
      punkty: ['korytarz-3', 'korytarz-4'] },

    { id: 'korytarz-1', pokoj: 'korytarz', x: 1.04, y: -0.81, widok: [4, -6], przejscia: ['wejscie', 'korytarz-2'],
      punkty: ['korytarz-3', 'korytarz-4', { do: 'sala-konferencyjna-1', x: 1.92, y: 0.70 }, { do: 'budki-1', x: -0.27, y: 0.43 }] },
    { id: 'korytarz-2', pokoj: 'korytarz', x: 0.97, y: 0.70, widok: [18, -6], przejscia: ['korytarz-1', 'sala-konferencyjna-1', 'budki-1', 'korytarz-3'],
      punkty: ['korytarz-4', 'korytarz-5', 'budki-2', 'sala-konferencyjna-2', { do: 'lounge-1', x: 2.30, y: 2.60 }] },
    { id: 'korytarz-3', pokoj: 'korytarz', x: 1.08, y: 2.54, widok: [55, -6], przejscia: ['korytarz-2', 'lounge-1', 'korytarz-4'],
      punkty: ['korytarz-5', 'gabinet', { do: 'pokoj-zespolu-1', x: -0.23, y: 5.18 }, { do: 'sala-konferencyjna-1', x: 1.92, y: 0.70 }, { do: 'budki-1', x: -0.27, y: 0.43 }, { do: 'wejscie', x: 1, y: -1.35 }] },
    { id: 'korytarz-4', pokoj: 'korytarz', x: 1.08, y: 4.90, widok: [115, -8], przejscia: ['korytarz-3', 'lounge-2', 'pokoj-zespolu-1', 'korytarz-5'],
      punkty: ['korytarz-2', 'korytarz-6', { do: 'gabinet', x: 2.03, y: 7.10 }, { do: 'pokoj-narozny-1', x: 0, y: 6.55 }, { do: 'sala-konferencyjna-1', x: 1.92, y: 0.70 }, { do: 'wejscie', x: 1, y: -1.35 }] },
    { id: 'korytarz-5', pokoj: 'korytarz', x: 0.63, y: 6.54, widok: [118, -6], przejscia: ['korytarz-4', 'pokoj-narozny-1', 'korytarz-6'],
      punkty: ['korytarz-3', 'korytarz-7', 'kuchnia', { do: 'lounge-2', x: 2.00, y: 4.50 }, { do: 'pokoj-zespolu-1', x: -0.23, y: 5.18 }, { do: 'gabinet', x: 2.03, y: 7.10, pochylenie: -36 }, { do: 'sala-konferencyjna-1', x: 1.92, y: 0.70 }, { do: 'wejscie', x: 1, y: -1.35 }] },
    { id: 'korytarz-6', pokoj: 'korytarz', x: 2.13, y: 6.50, widok: [28, -6], przejscia: ['korytarz-5', 'gabinet', 'korytarz-7'],
      punkty: ['korytarz-4', 'pokoj-narozny-1', 'kuchnia', { do: 'pokoj-zespolu-1', x: -0.23, y: 5.18 }] },
    { id: 'korytarz-7', pokoj: 'korytarz', x: 4.17, y: 6.48, widok: [95, -8], przejscia: ['korytarz-6', 'kuchnia', 'lounge-2'],
      punkty: ['korytarz-5', 'pokoj-narozny-1', 'lounge-1', { do: 'gabinet', x: 2.03, y: 7.10 }] },

    { id: 'sala-konferencyjna-1', pokoj: 'sala', x: 2.62, y: 0.31, widok: [92, -8], przejscia: ['korytarz-2', 'sala-konferencyjna-2', 'sala-konferencyjna-3'],
      punkty: [{ do: 'budki-1', x: -0.27, y: 0.43 }] },
    /* kamera stała na stole, stąd inna wysokość (h) i znacznik na blacie (z) */
    { id: 'sala-konferencyjna-2', pokoj: 'sala', x: 4.23, y: -0.03, z: 0.75, h: 1.51, widok: [84, -8], przejscia: ['sala-konferencyjna-1', 'sala-konferencyjna-3'],
      punkty: ['korytarz-2'] },
    { id: 'sala-konferencyjna-3', pokoj: 'sala', x: 5.79, y: 0.76, widok: [264, -6], przejscia: ['sala-konferencyjna-1', 'sala-konferencyjna-2'],
      punkty: ['korytarz-2'] },

    { id: 'lounge-1', pokoj: 'lounge', x: 4.68, y: 2.73, widok: [318, -8], przejscia: ['korytarz-3', 'lounge-2'],
      punkty: ['korytarz-7'] },
    { id: 'lounge-2', pokoj: 'lounge', x: 4.15, y: 4.88, widok: [182, -10], przejscia: ['lounge-1', 'korytarz-4', 'korytarz-7'],
      punkty: ['pokoj-zespolu-1', { do: 'budki-1', x: -0.27, y: 0.43 }, { do: 'kuchnia', x: 4.75, y: 6.52 }] },

    { id: 'kuchnia', pokoj: 'kuchnia', x: 5.52, y: 6.74, widok: [160, -12], przejscia: ['korytarz-7'],
      punkty: ['korytarz-6', 'korytarz-5', 'pokoj-narozny-1', { do: 'gabinet', x: 2.10, y: 6.95 }] },
    { id: 'gabinet', pokoj: 'gabinet', x: 1.93, y: 8.57, widok: [328, -10], przejscia: ['korytarz-6'],
      punkty: ['korytarz-3', { do: 'wejscie', x: 1, y: -1.35 }] },

    { id: 'pokoj-narozny-1', pokoj: 'narozny', x: -1.74, y: 6.88, widok: [325, -8], przejscia: ['korytarz-5', 'pokoj-narozny-2'],
      punkty: ['korytarz-6', 'kuchnia'] },
    { id: 'pokoj-narozny-2', pokoj: 'narozny', x: -2.48, y: 9.54, widok: [168, -8], przejscia: ['pokoj-narozny-1'] },

    { id: 'pokoj-zespolu-1', pokoj: 'zespol', x: -1.61, y: 5.08, widok: [228, -8], przejscia: ['korytarz-4', 'pokoj-zespolu-2'],
      punkty: ['lounge-2'] },
    { id: 'pokoj-zespolu-2', pokoj: 'zespol', x: -3.03, y: 2.17, widok: [28, -8], przejscia: ['pokoj-zespolu-1'],
      punkty: [{ do: 'korytarz-4', x: -0.60, y: 5.35 }] },

    { id: 'budki-1', pokoj: 'budki', x: -1.77, y: -0.11, widok: [262, -6], przejscia: ['korytarz-2', 'budki-2', 'open-space-1'],
      punkty: ['open-space-2', { do: 'lounge-1', x: 2.60, y: 2.45 }] },
    { id: 'budki-2', pokoj: 'budki', x: -3.01, y: 0.49, widok: [270, -12], przejscia: ['budki-1'],
      punkty: ['korytarz-2', 'sala-konferencyjna-1'] },

    { id: 'open-space-1', pokoj: 'open', x: -2.21, y: -2.37, widok: [188, -8], przejscia: ['budki-1', 'open-space-2'],
      punkty: [{ do: 'open-space-3', x: -3.00, y: -6.60 }] },
    { id: 'open-space-2', pokoj: 'open', x: -2.09, y: -4.94, widok: [192, -10], przejscia: ['open-space-1', 'open-space-3'],
      punkty: ['budki-1'] },
    { id: 'open-space-3', pokoj: 'open', x: -3.54, y: -7.08, widok: [14, -8], przejscia: ['open-space-2'],
      punkty: ['budki-1', { do: 'open-space-1', x: -1.90, y: -2.70 }] }
  ],

  /* Kolejność zwiedzania dla przycisków „Wstecz” i „Dalej”: pętla prawą stroną w głąb biura i lewą z powrotem do wejścia */
  trasa: [
    'wejscie', 'korytarz-1', 'korytarz-2',
    'sala-konferencyjna-1', 'sala-konferencyjna-2', 'sala-konferencyjna-3',
    'korytarz-3', 'lounge-1', 'lounge-2',
    'korytarz-7', 'kuchnia',
    'korytarz-6', 'gabinet',
    'korytarz-5', 'pokoj-narozny-1', 'pokoj-narozny-2',
    'korytarz-4', 'pokoj-zespolu-1', 'pokoj-zespolu-2',
    'budki-1', 'budki-2',
    'open-space-1', 'open-space-2', 'open-space-3'
  ],

  /* Schemat biura: obrysy pomieszczeń [x, y] zmierzone na zdjęciach */
  plan: {
    obrysy: [
      { pokoj: 'wejscie', p: [[0.02, -3.9], [2.43, -3.9], [2.43, -1.67], [0.02, -1.67]] },
      { pokoj: 'korytarz', p: [[0, -1.55], [1.87, -1.55], [1.87, 6.02], [4.70, 6.02], [4.70, 7.08], [0, 7.08]] },
      { pokoj: 'sala', p: [[1.97, -1.41], [6.50, -1.41], [6.50, 1.40], [3.64, 1.40], [3.64, 1.12], [1.97, 1.12]] },
      { pokoj: 'lounge', p: [[1.87, 1.51], [6.61, 1.51], [6.61, 5.25], [4.67, 5.25], [4.67, 6.02], [3.77, 6.02], [3.77, 5.61], [1.87, 5.61]] },
      { pokoj: 'kuchnia', p: [[4.80, 5.35], [6.85, 5.35], [6.85, 7.93], [4.80, 7.93]] },
      { pokoj: 'gabinet', p: [[0, 7.20], [2.54, 7.20], [2.54, 10.20], [0, 10.20]] },
      { pokoj: 'narozny', p: [[-4.25, 6.22], [-0.42, 6.22], [-0.42, 10.60], [-4.25, 10.60]] },
      { pokoj: 'zespol', p: [[-4.15, 1.58], [-0.47, 1.58], [-0.47, 5.60], [-4.15, 5.60]] },
      { pokoj: 'budki', p: [[-2.57, -1.50], [-0.55, -1.50], [-0.55, 1.07], [-2.57, 1.07]] },
      { pokoj: 'budki', p: [[-4.39, -1.45], [-2.68, -1.45], [-2.68, -0.28], [-4.39, -0.28]] },
      { pokoj: 'budki', p: [[-4.39, -0.18], [-2.68, -0.18], [-2.68, 1.10], [-4.39, 1.10]] },
      { pokoj: 'open', p: [[-4.45, -7.90], [-0.34, -7.90], [-0.34, -3.56], [-1.27, -3.56], [-1.27, -3.06], [-0.34, -3.06], [-0.34, -1.64], [-4.45, -1.64]] }
    ],
    drzwi: [
      [0.60, -1.67, 1.40, -1.55], [1.87, 0.31, 1.97, 1.10], [-0.55, 0.08, 0, 0.79], [-2.49, -1.64, -1.69, -1.50],
      [-2.68, -0.02, -2.57, 0.97], [-2.68, -1.40, -2.57, -0.48], [-0.47, 4.76, 0, 5.60], [-0.42, 6.22, 0, 6.96],
      [1.58, 7.08, 2.49, 7.20], [4.70, 6.12, 4.80, 6.92]
    ]
  }
};
