(function () {
  'use strict';

  var D = window.SPACER, M = window.Marzipano, RAD = Math.PI / 180;
  var $ = function (id) { return document.getElementById(id); };
  var korzen = $('spacer');
  var wIframe = (function () { try { return window.self !== window.top; } catch (e) { return true; } })();
  var bezRuchu = window.matchMedia('(prefers-reduced-motion: reduce)');

  function pokazBlad(html) { $('blad').innerHTML = html; $('blad').hidden = false; }

  if (!/^https?:$/.test(location.protocol)) return; // plik z dysku: komunikat pokazuje index.html

  /* ---------- Dane ---------- */
  var SCIANY = ['f', 'r', 'b', 'l', 'u', 'd'];
  var sceny = {}, pokoje = {};
  D.pokoje.forEach(function (p) { pokoje[p.id] = p; p.sceny = []; });
  D.sceny.forEach(function (s) {
    sceny[s.id] = s;
    pokoje[s.pokoj].sceny.push(s);
  });

  function norm(a) { while (a > 180) a -= 360; while (a <= -180) a += 360; return a; }
  function ogranicz(v, a, b) { return Math.max(a, Math.min(b, v)); }

  /* Kierunek i odległość z jednej kamery do drugiej */
  function kierunek(z, d) {
    var dx = d.x - z.x, dy = d.y - z.y, odl = Math.hypot(dx, dy);
    var h = (z.h || D.wysokoscKamery) - (d.z || 0);
    return { yaw: Math.atan2(dx, dy) / RAD, pitch: -Math.atan(h / odl) / RAD, odl: odl };
  }

  /* Delikatne punkty: gdzie leżą na zdjęciu (najbliższe ciut wyżej, żeby nie chowały się za dolnym paskiem) i w którą stronę patrzy się po wejściu (start) */
  D.sceny.forEach(function (s) {
    s.punkty = (s.punkty || []).map(function (p) {
      var cel = sceny[p.do || p], k = kierunek(s, p.do ? { x: p.x, y: p.y } : cel);
      return { cel: cel, yaw: k.yaw, pitch: p.pochylenie || Math.max(k.pitch, -31), odl: k.odl, start: p.do ? kierunek(p, cel).yaw : k.yaw };
    });
  });
  function punktDo(s, id) { return s.punkty.filter(function (p) { return p.cel.id === id; })[0]; }

  /* ---------- Widok 360 ---------- */
  var viewer;
  try {
    viewer = new M.Viewer($('pano'), {
      controls: { mouseViewMode: 'drag', scrollZoom: !wIframe }, // w iframe kółko myszy przewija stronę nadrzędną
      stage: { progressive: true }
    });
  } catch (e) {
    pokazBlad('<p>Ta przeglądarka nie obsługuje widoku 360° (WebGL).</p><p>Spróbuj w aktualnej wersji Chrome, Edge, Firefox lub Safari.</p>');
    return;
  }

  /* Rozpakowanie dużego kafelka trwa kilkanaście milisekund i zacinało ruch w trakcie przejścia. Robimy to w tle,
     a do karty graficznej oddajemy najwyżej jeden kafelek na klatkę. Bez wsparcia przeglądarki zostaje zwykła droga Marzipano. */
  var KAFEL = { imageOrientation: 'flipY', premultiplyAlpha: 'premultiply' }, bloby = {}, wTle = false;
  var sprawdzone = new Promise(function (ok) {
    if (!window.createImageBitmap || !window.fetch) { ok(); return; }
    setTimeout(ok, 500);
    try { // sprawdzamy, czy przeglądarka naprawdę odwraca obraz: górny piksel biały, dolny czarny
      var c = document.createElement('canvas'); c.width = 1; c.height = 2;
      var x = c.getContext('2d'); x.fillStyle = '#000'; x.fillRect(0, 0, 1, 2); x.fillStyle = '#fff'; x.fillRect(0, 0, 1, 1);
      // toDataURL zamiast toBlob, bo toBlob w karcie w tle potrafi odpowiedzieć dopiero po sekundzie
      var png = atob(c.toDataURL('image/png').split(',')[1]), bajty = new Uint8Array(png.length);
      for (var i = 0; i < png.length; i++) bajty[i] = png.charCodeAt(i);
      createImageBitmap(new Blob([bajty], { type: 'image/png' }), KAFEL).then(function (o) { x.drawImage(o, 0, 0); wTle = x.getImageData(0, 0, 1, 1).data[0] < 50 && x.getImageData(0, 1, 1, 1).data[0] > 200; }).catch(function () { }).then(ok);
    } catch (e) { ok(); }
  });
  function pobierz(url, sygnal) { return fetch(url, { signal: sygnal }).then(function (r) { if (!r.ok) throw new Error(url); return r.blob(); }); }
  var kolejka = [], pompa = false;
  function oddaj() {
    var f = kolejka.shift(); if (!f) { pompa = false; return; }
    pompa = true; f();
    if (document.hidden) setTimeout(oddaj, 0); else requestAnimationFrame(oddaj);
  }
  (function () {
    var plansza = viewer.stage(), zwykle = plansza.loadImage.bind(plansza);
    plansza.loadImage = function (url, wycinek, gotowe) {
      if (wycinek) return zwykle(url, wycinek, gotowe);
      var koniec = false, przerwij = null, stop = window.AbortController ? new AbortController() : null;
      sprawdzone.then(function () {
        if (!wTle) throw new Error('zwykła droga'); // obsłuży ją catch poniżej
        return koniec ? null : bloby[url] || pobierz(url, stop ? stop.signal : undefined);
      }).then(function (b) { return koniec ? null : createImageBitmap(b, KAFEL); }).then(function (o) {
        if (!o) return;
        kolejka.push(function () {
          if (koniec) { o.close(); return; }
          var a = new M.StaticAsset(o); koniec = true;
          a.destroy = function () { o.close(); M.StaticAsset.prototype.destroy.call(a); }; // od razu zwalniamy pamięć
          gotowe(null, a);
        });
        if (!pompa) oddaj();
      }).catch(function () { if (!koniec) przerwij = zwykle(url, wycinek, gotowe); });
      return function () {
        if (przerwij) { przerwij.apply(null, arguments); return; }
        if (koniec) return;
        koniec = true; if (stop) stop.abort(); gotowe.apply(null, arguments);
      };
    };
  })();

  /* Klawiatura: strzałki obracają widok, + i - na klawiaturze numerycznej przybliżają (Marzipano ma je domyślnie wyłączone) */
  function klawisze(wlacz) {
    ['leftArrowKey', 'rightArrowKey', 'upArrowKey', 'downArrowKey', 'plusKey', 'minusKey'].forEach(function (n) { viewer.controls()[wlacz ? 'enableMethod' : 'disableMethod'](n); });
  }
  klawisze(true);
  document.addEventListener('keydown', function (e) {
    if (/^Arrow/.test(e.key) && $('lista').hidden && !duza) { e.preventDefault(); animacja++; schowajPodpowiedz(); } // bez przewijania strony wokół iframe
  });

  /* Telefon potrafi odebrać kartę graficzną stronie w tle: wczytujemy spacer ponownie w tym samym miejscu (adres pamięta widok) */
  $('pano').addEventListener('webglcontextlost', function () {
    var teraz = Date.now(), bylo = 0;
    try { bylo = +sessionStorage.getItem('spacer-webgl') || 0; sessionStorage.setItem('spacer-webgl', teraz); } catch (e) { }
    if (teraz - bylo < 15000) { pokazBlad('<p>Karta graficzna przerwała wyświetlanie widoku 360°.</p><p>Odśwież stronę, aby wrócić do spaceru.</p>'); return; }
    if (!document.hidden) location.reload();
    else document.addEventListener('visibilitychange', function () { if (!document.hidden) location.reload(); });
  }, true);

  var POZIOMY = [
    { tileSize: 320, size: 320, fallbackOnly: true },
    { tileSize: 640, size: 640 },
    { tileSize: 1280, size: 1280 },
    { tileSize: 1280, size: 2560 }
  ];
  var zapas = navigator.connection && navigator.connection.saveData ? .5 : 1.25; // włączone oszczędzanie danych: lżejsze zdjęcia
  // gdy ekran i tak potrzebuje pełnej rozdzielczości, pomijamy pośrednią: mniej danych i szybciej ostry obraz
  var pliki = rozdzielczosc($('pano').clientHeight, bazowyFov() * RAD) > 1280 ? [0, 1, 3] : [0, 1, 2, 3];
  var geometria = new M.CubeGeometry(pliki.map(function (z) { return POZIOMY[z]; }));
  var L = M.RectilinearView.limit;
  var ogranicznik = M.util.compose(L.vfov(28 * RAD, 100 * RAD), L.hfov(20 * RAD, 125 * RAD), L.pitch(-88 * RAD, 82 * RAD)); // uwaga: w Marzipano pitch rośnie w dół, w danych spaceru w górę

  function adres(scena, z, nr) { return 'panoramy/' + scena + '/' + (z === 0 ? '0' : z + '-' + nr) + '.webp?v=' + D.wersja; }

  /* Marzipano wybiera kafelki 1:1 do ekranu, a te po przeliczeniu perspektywy wyglądają miękko: bierzemy z zapasem 25% */
  function rozdzielczosc(wysokosc, fov) { return zapas * (window.devicePixelRatio || 1) * wysokosc / Math.tan(fov / 2); }
  function wybierzPoziom(poziomy) {
    var potrzeba = rozdzielczosc(this.height(), this.fov());
    for (var i = 0; i < poziomy.length; i++) if (poziomy[i].height() >= potrzeba) return poziomy[i];
    return poziomy[poziomy.length - 1];
  }

  /* Pole widzenia dobrane do proporcji okna */
  function bazowyFov() {
    var a = $('pano').clientWidth / Math.max(1, $('pano').clientHeight);
    var v = 72, h = 2 * Math.atan(Math.tan(v / 2 * RAD) * a) / RAD;
    if (h < 62) v = Math.min(88, 2 * Math.atan(Math.tan(31 * RAD) / a) / RAD);
    if (h > 112) v = 2 * Math.atan(Math.tan(56 * RAD) / a) / RAD;
    return v;
  }

  function zbuduj(s) {
    if (s.mz) return s.mz;
    var zrodlo = new M.ImageUrlSource(function (t) {
      var i = SCIANY.indexOf(t.face);
      var z = pliki[t.z], n = z === 3 ? 2 : 1;
      if (z === 0) return { url: adres(s.id, 0), rect: { x: 0, y: i / 6, width: 1, height: 1 / 6 } };
      return { url: adres(s.id, z, i * n * n + t.y * n + t.x) };
    }, { concurrency: 6, retryDelay: 1500 });
    s.view = new M.RectilinearView({ yaw: s.widok[0] * RAD, pitch: -s.widok[1] * RAD, fov: bazowyFov() * RAD }, ogranicznik);
    s.view.selectLevel = wybierzPoziom;
    s.mz = viewer.createScene({ source: zrodlo, geometry: geometria, view: s.view, pinFirstLevel: true });
    s.view.addEventListener('change', function () { if (aktualna === s) obrocStozek(); });
    s.przejscia.forEach(function (id) { dodajZnacznik(s, sceny[id]); });
    var podpisane = [s.pokoj].concat(s.przejscia.map(function (id) { return sceny[id].pokoj; })); // te pokoje mają już podpis przy rombie
    s.punkty.forEach(function (p) {
      dodajPunkt(s, p, podpisane.indexOf(p.cel.pokoj) < 0); podpisane.push(p.cel.pokoj);
    });
    return s.mz;
  }

  function dodajPunkt(s, p, podpis) {
    var nazwa = pokoje[p.cel.pokoj].nazwa, w = Math.round(ogranicz(120 / p.odl, 26, 46));
    var el = document.createElement('div'); el.className = 'punkt' + (podpis ? ' podpisany' : '');
    el.style.setProperty('--w', w + 'px');
    var b = document.createElement('button'); b.type = 'button';
    b.setAttribute('aria-label', 'Przejdź do punktu: ' + nazwa + ', widok ' + (pokoje[p.cel.pokoj].sceny.indexOf(p.cel) + 1));
    b.innerHTML = '<svg viewBox="0 0 44 22" aria-hidden="true"><ellipse class="cien" cx="22" cy="11" rx="20" ry="9"/><ellipse class="obrecz" cx="22" cy="11" rx="20" ry="9"/><ellipse class="srodek" cx="22" cy="11" rx="8" ry="3.6"/></svg><span class="podpis">' + nazwa + '</span>';
    b.addEventListener('click', function () { przejdz(p.cel.id); });
    // te zdjęcia wczytujemy dopiero, gdy ktoś celuje w punkt
    ['pointerenter', 'focus'].forEach(function (n) { b.addEventListener(n, function () { przygotuj(p.cel).catch(function () { }); }); });
    el.appendChild(b);
    s.mz.hotspotContainer().createHotspot(el, { yaw: p.yaw * RAD, pitch: -p.pitch * RAD });
  }

  function dodajZnacznik(s, cel) {
    var k = kierunek(s, cel), innyPokoj = cel.pokoj !== s.pokoj;
    var w = Math.round(ogranicz(190 / k.odl, 58, innyPokoj ? 108 : 88));
    var el = document.createElement('div'); el.className = 'znacznik';
    el.style.setProperty('--w', w + 'px'); el.style.setProperty('--w2', w / 2 + 'px'); el.style.setProperty('--pol', w / 4 + 'px');
    var b = document.createElement('button'); b.type = 'button';
    var nr = pokoje[cel.pokoj].sceny.indexOf(cel) + 1;
    b.setAttribute('aria-label', innyPokoj ? 'Przejdź: ' + pokoje[cel.pokoj].nazwa : 'Przejdź dalej, widok ' + nr);
    b.innerHTML = (innyPokoj ? '<span class="etykieta">' + pokoje[cel.pokoj].nazwa + '</span>' : '') +
      '<svg viewBox="0 0 100 50" aria-hidden="true"><path class="fala" d="M50 3L96 25 50 47 4 25z"/><path class="romb" d="M50 3L96 25 50 47 4 25z"/><path class="strzalka" d="M35 31L50 20l15 11"/></svg>';
    b.addEventListener('click', function () { przejdz(cel.id); });
    el.appendChild(b);
    s.mz.hotspotContainer().createHotspot(el, { yaw: k.yaw * RAD, pitch: -Math.max(k.pitch, -30) * RAD });
  }

  /* ---------- Wczytywanie ---------- */
  var pamiec = {};
  function obraz(url) {
    if (!pamiec[url]) pamiec[url] = new Promise(function (ok, zle) {
      var i = new Image(); i.crossOrigin = 'anonymous'; i.onload = ok;
      i.onerror = function () { delete pamiec[url]; zle(new Error(url)); };
      i.src = url;
    });
    return pamiec[url];
  }
  function sciany1(s) {
    return sprawdzone.then(function () {
      return Promise.all([0, 1, 2, 3, 4, 5].map(function (i) {
        var url = adres(s.id, 1, i); if (!wTle) return obraz(url);
        if (!bloby[url]) { bloby[url] = pobierz(url); bloby[url].catch(function () { delete bloby[url]; }); }
        return bloby[url];
      }));
    });
  }
  function czekaj(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }

  /* Podgląd jest konieczny, ostrzejsze ściany dostają krótką szansę, żeby zdążyć przed przejściem */
  function przygotuj(s) {
    var drugi = sciany1(s).catch(function () { });
    return obraz(adres(s.id, 0)).then(function () { return Promise.race([drugi, czekaj(400)]); });
  }
  /* Ostrzejsze ściany trafiają do karty graficznej jeszcze przed przejściem, żeby nowe zdjęcie nie doostrzało się na oczach */
  function tekstury(s) {
    var w = s.mz.layer(), g = w.geometry(), kafle = g.levelTiles(g.levelList[1]), t0 = performance.now();
    if (!s.przypiete) { s.przypiete = true; w.pinLevel(1); }
    return new Promise(function (ok) {
      (function sprawdz() {
        if (kafle.every(function (k) { return w.textureStore().texture(k); }) || performance.now() - t0 > 400) ok(); else setTimeout(sprawdz, 16);
      })();
    });
  }
  function odepnij(s) {
    if (!s || !s.przypiete) return;
    s.przypiete = false;
    var w = s.mz.layer(), g = w.geometry();
    // ściana, która się nie wczytała, zgłasza błąd przy zwalnianiu; nie może to zatrzymać spaceru
    g.levelTiles(g.levelList[1]).forEach(function (k) { try { w.textureStore().unpin(k); } catch (e) { } });
  }
  function przygotujSasiadow(s) {
    var oszczednie = navigator.connection && navigator.connection.saveData;
    var ids = s.przejscia.slice(), n = D.trasa[D.trasa.indexOf(s.id) + 1];
    if (n && ids.indexOf(n) < 0) ids.push(n);
    var i = 0;
    (function nast() {
      if (i >= ids.length || aktualna !== s) return;
      var c = sceny[ids[i++]];
      obraz(adres(c.id, 0)).then(function () { if (aktualna === s) zbuduj(c); return oszczednie ? null : sciany1(c); }).catch(function () { }).then(nast);
    })();
  }

  /* ---------- Animacja kadru ---------- */
  var animacja = 0;
  function wOba(p) { return p < .5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2; }
  function rozpedz(p) { return (1 - Math.cos(Math.PI * p)) / 2; }
  function wyhamuj(p) { return 1 - Math.pow(1 - p, 3); }
  /* razem: nie przerywa trwającej animacji, bo przy przejściu poruszają się oba zdjęcia naraz */
  function plynnie(view, cel, ms, tempo, razem) {
    var nr = razem ? animacja : ++animacja; tempo = tempo || wOba;
    var a = { yaw: view.yaw() / RAD, pitch: -view.pitch() / RAD, fov: view.fov() / RAD };
    var dy = norm(cel.yaw - a.yaw);
    var ustaw = function (t) {
      view.setParameters({ yaw: norm(a.yaw + dy * t) * RAD, pitch: -(a.pitch + (cel.pitch - a.pitch) * t) * RAD, fov: (a.fov + (cel.fov - a.fov) * t) * RAD });
    };
    if (bezRuchu.matches || document.hidden || ms <= 0) { ustaw(1); return Promise.resolve(); }
    return new Promise(function (ok) {
      var t0 = performance.now(), koniec = false;
      // zabezpieczenie: karta w tle wstrzymuje requestAnimationFrame
      setTimeout(function () { if (!koniec) { koniec = true; if (nr === animacja) ustaw(1); ok(); } }, ms + 400);
      (function klatka(t) {
        if (koniec) return;
        if (nr !== animacja) { koniec = true; ok(); return; }
        var p = ogranicz((t - t0) / ms, 0, 1);
        ustaw(tempo(p));
        if (p < 1) requestAnimationFrame(klatka); else { koniec = true; ok(); }
      })(t0);
    });
  }

  /* ---------- Przechodzenie między scenami ----------
     Jeden ruch do przodu: stare zdjęcie rusza i się rozmywa, w połowie drogi przenika w nowe, a ono hamuje i ostrzeje. */
  var RUSZANIE = 250, PRZENIKANIE = 380, HAMOWANIE = 540, SKRET = 32; // milisekundy i największy obrót w stopniach
  function przenikanie(v, nowa) {
    var e = v * v * (3 - 2 * v);
    nowa.listLayers().forEach(function (w) { w.mergeEffects({ opacity: e }); }); nowa.hotspotContainer().domElement().style.opacity = e;
  }
  var aktualna = null, wRuchu = false, dokad = null, nastepna = null;

  function przejdz(id, opcje) {
    opcje = opcje || {};
    var cel = sceny[id], z = aktualna;
    if (!cel || cel === z && !opcje.trasa) return;
    if (wRuchu) { nastepna = cel === dokad ? null : [id, opcje]; return; } // dwuklik nie powtarza tego samego przejścia
    wRuchu = true; dokad = cel; korzen.classList.add('ruch'); schowajPodpowiedz();
    zbuduj(cel);
    var fov = bazowyFov(), romb = z && z.przejscia.indexOf(id) >= 0, punkt = z && !romb && punktDo(z, id), sasiad = romb || punkt;
    var nizej = $('pano').clientHeight < 520 ? 8 : 0; // w niskim oknie pasek zasłaniałby znaczniki na podłodze
    var kadr = { yaw: cel.widok[0], pitch: cel.widok[1] - nizej, fov: fov };
    var poczatek, koniec, k, odejscie, bylo = z && z !== cel && z.view && { yaw: z.view.yaw() / RAD, pitch: -z.view.pitch() / RAD, fov: z.view.fov() / RAD };
    if (bylo) odejscie = { yaw: bylo.yaw, pitch: bylo.pitch, fov: bylo.fov * .9 };

    if (opcje.poczatek) {
      poczatek = opcje.poczatek; koniec = kadr;
    } else if (sasiad) {
      k = punkt || kierunek(z, cel);
      var start = punkt ? punkt.start : k.yaw;
      // przyciskiem "Dalej" i przy wejściu do pokoju kończymy na najlepszym kadrze; w korytarzu zostaje kierunek marszu
      var wejscie = cel.pokoj !== z.pokoj && cel.pokoj !== 'korytarz' && Math.abs(norm(cel.widok[0] - start)) <= 100;
      koniec = opcje.trasa || wejscie ? kadr : { yaw: start, pitch: -6 - nizej, fov: fov };
      // cel w polu widzenia: idziemy prosto na niego; cel z boku lub z tyłu: tylko lekki skręt w stronę nowego kadru, zamiast gwałtownego obrotu
      var doCelu = norm(k.yaw - bylo.yaw), skret = norm(koniec.yaw - bylo.yaw), prosto = Math.abs(doCelu) <= SKRET + 8;
      odejscie = { yaw: bylo.yaw + (prosto ? doCelu : ogranicz(skret, -SKRET, SKRET) * .8), pitch: bylo.pitch + (-5 - bylo.pitch) * .6, fov: bylo.fov * .8 };
      var reszta = prosto ? norm(koniec.yaw - start) : skret;
      poczatek = { yaw: koniec.yaw - ogranicz(reszta, -SKRET, SKRET) * (prosto ? 1 : .6), pitch: koniec.pitch + 1, fov: Math.min(fov * 1.12, 98) };
    } else {
      poczatek = { yaw: kadr.yaw, pitch: kadr.pitch, fov: Math.min(fov * 1.08, 98) }; koniec = kadr;
    }

    var gotowe = przygotuj(cel).then(function () { return tekstury(cel); });
    var zywo = bylo && !bezRuchu.matches && !document.hidden, dlugo;
    korzen.setAttribute('aria-busy', 'true');
    function zakoncz() {
      wRuchu = false; korzen.classList.remove('ruch'); korzen.removeAttribute('aria-busy');
      if (nastepna) { var n = nastepna; nastepna = null; przejdz(n[0], n[1]); }
    }
    if (zywo) {
      korzen.classList.add('rozmycie'); plynnie(z.view, odejscie, RUSZANIE + PRZENIKANIE, rozpedz);
      dlugo = setTimeout(function () { korzen.classList.remove('rozmycie'); }, 1500); // wolne łącze: nie trzymamy rozmytego obrazu
    }

    return Promise.all([gotowe, czekaj(zywo ? RUSZANIE : 0)]).then(function () {
      clearTimeout(dlugo);
      cel.view.setParameters({ yaw: norm(poczatek.yaw) * RAD, pitch: -poczatek.pitch * RAD, fov: poczatek.fov * RAD });
      aktualna = cel; odswiez();
      var ms = zywo ? PRZENIKANIE : 0;
      if (zywo) { korzen.classList.add('rozmycie'); setTimeout(function () { korzen.classList.remove('rozmycie'); }, 110); }
      return Promise.all([
        new Promise(function (ok) { cel.mz.switchTo({ transitionDuration: ms, transitionUpdate: przenikanie }, ok); setTimeout(ok, ms + 500); }),
        plynnie(cel.view, koniec, HAMOWANIE, wyhamuj, true)
      ]);
    }).then(function () { if (z !== cel) odepnij(z); przygotujSasiadow(cel); }, function () {
      clearTimeout(dlugo); korzen.classList.remove('rozmycie');
      if (aktualna !== cel) { odepnij(cel); if (zywo) plynnie(z.view, bylo, 300); }
      podpowiedz('Nie udało się wczytać widoku. Sprawdź połączenie i spróbuj ponownie.', 6000);
    }).then(zakoncz, zakoncz);
  }

  /* ---------- Pasek trasy ---------- */
  function sasiadTrasy(o) { var i = D.trasa.indexOf(aktualna.id) + o; return sceny[D.trasa[i]] || null; }
  $('b-wstecz').addEventListener('click', function () { var s = sasiadTrasy(-1); if (s) przejdz(s.id, { trasa: true }); });
  $('b-dalej').addEventListener('click', function () { var s = sasiadTrasy(1) || sceny[D.trasa[0]]; przejdz(s.id, { trasa: true }); });

  function odswiez() {
    var p = pokoje[aktualna.pokoj], n = sasiadTrasy(1);
    $('nazwa').textContent = p.nazwa; $('opis').textContent = p.opis;
    $('b-wstecz').disabled = !sasiadTrasy(-1); $('b-wstecz').style.opacity = sasiadTrasy(-1) ? '' : '.35';
    $('dalej-tekst').textContent = !n ? 'Od początku' : n.pokoj === aktualna.pokoj ? 'Dalej' : pokoje[n.pokoj].nazwa;
    $('b-dalej').setAttribute('aria-label', !n ? 'Zacznij spacer od początku' : 'Dalej: ' + pokoje[n.pokoj].nazwa);
    document.querySelectorAll('#lista-pokoje button').forEach(function (b) {
      if (b.dataset.pokoj === p.id) b.setAttribute('aria-current', 'true'); else b.removeAttribute('aria-current');
    });
    rysujPolozenie();
    if (location.hash !== '#' + aktualna.id) try { history.replaceState(null, '', '#' + aktualna.id); } catch (e) { }
  }

  /* ---------- Lista pomieszczeń ---------- */
  D.pokoje.forEach(function (p) {
    var li = document.createElement('li'), b = document.createElement('button'), m = p.sceny[0];
    b.type = 'button'; b.dataset.pokoj = p.id;
    b.innerHTML = '<img alt="" loading="lazy" width="104" height="65" src="panoramy/' + (p.miniatura || m.id) + '/mini.webp?v=' + D.wersja + '"><span><strong>' + p.nazwa + '</strong><span>' + p.opis + '</span></span>';
    b.addEventListener('click', function () { if (window.innerWidth <= 700) lista(false); przejdz(m.id); });
    li.appendChild(b); $('lista-pokoje').appendChild(li);
  });
  function lista(otworz, bezFokusu) {
    $('lista').hidden = !otworz; klawisze(!otworz); $('b-lista').setAttribute('aria-expanded', String(otworz));
    if (bezFokusu) return;
    if (otworz) ($('lista').querySelector('[aria-current]') || $('b-zamknij')).focus({ preventScroll: false }); else $('b-lista').focus();
  }
  $('b-lista').addEventListener('click', function () { lista($('lista').hidden); });
  $('b-zamknij').addEventListener('click', function () { lista(false); });
  $('pano').addEventListener('pointerdown', function () { if (!$('lista').hidden) lista(false, true); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !$('lista').hidden && !duza) lista(false); });

  /* ---------- Płaski plan: tylko gdy mapa 3D nie może działać (północ w prawo, wschód w dół) ---------- */
  var NS = 'http://www.w3.org/2000/svg', stozek, tu, grupy = {}, mapa = null, duza = false;
  function svg(nazwa, atr, rodzic) { var e = document.createElementNS(NS, nazwa); for (var k in atr) e.setAttribute(k, atr[k]); (rodzic || $('plan-svg')).appendChild(e); return e; }
  function rysujPlan() {
    $('plan-svg').setAttribute('viewBox', '-8.1 -4.65 18.9 11.7');
    D.plan.obrysy.forEach(function (o) {
      var g = grupy[o.pokoj];
      if (!g) {
        var p = pokoje[o.pokoj];
        g = grupy[o.pokoj] = svg('g', { 'class': 'p-pokoj', tabindex: 0, role: 'button', 'aria-label': p.nazwa });
        g.addEventListener('click', function () { przejdz(p.sceny[0].id); });
        g.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); przejdz(p.sceny[0].id); } });
        g.addEventListener('pointerenter', function () { $('plan-podpis').textContent = p.nazwa; });
        g.addEventListener('focus', function () { $('plan-podpis').textContent = p.nazwa; });
        g.addEventListener('pointerleave', podpisPlanu); g.addEventListener('blur', podpisPlanu);
      }
      svg('path', { d: 'M' + o.p.map(function (q) { return q[1] + ' ' + q[0]; }).join('L') + 'z' }, g);
    });
    D.model.pozaSpacerem.forEach(function (o) { svg('path', { 'class': 'p-poza', d: 'M' + o.p.map(function (q) { return q[1] + ' ' + q[0]; }).join('L') + 'z' }); });
    D.plan.drzwi.forEach(function (d) { svg('rect', { 'class': 'p-drzwi', x: d[1] - .02, y: d[0] - .02, width: d[3] - d[1] + .04, height: d[2] - d[0] + .04 }); });
    D.trasa.forEach(function (id) { var s = sceny[id]; svg('path', { 'class': 'p-punkt', d: 'M' + s.y + ' ' + (s.x - .22) + 'l.16 .22-.16 .22-.16-.22z' }); });
    stozek = svg('path', { 'class': 'p-stozek', d: 'M0 0L2.5 -1.75A3.05 3.05 0 0 1 2.5 1.75z' });
    tu = svg('path', { 'class': 'p-tu', d: 'M0 -.5L.36 0 0 .5-.36 0z' });
  }
  function podpisPlanu() { if (aktualna) $('plan-podpis').textContent = 'Tu jesteś: ' + pokoje[aktualna.pokoj].nazwa; }
  function rysujPolozenie() {
    if (mapa) { mapa.polozenie(aktualna, aktualna.view.yaw() / RAD); zaznaczEtykiete(); podpisPlanu(); return; }
    Object.keys(grupy).forEach(function (id) { grupy[id].classList.toggle('tu', id === aktualna.pokoj); });
    tu.setAttribute('transform', 'translate(' + aktualna.y + ' ' + aktualna.x + ')'); obrocStozek(); podpisPlanu();
  }
  function obrocStozek() { if (!aktualna) return; if (mapa) mapa.kierunek(aktualna.view.yaw() / RAD); else stozek.setAttribute('transform', 'translate(' + aktualna.y + ' ' + aktualna.x + ') rotate(' + (aktualna.view.yaw() / RAD).toFixed(1) + ')'); }
  function plan(otworz) { $('plan').hidden = !otworz; $('b-plan').setAttribute('aria-expanded', String(otworz)); if (mapa) mapa.pokaz(otworz); }
  $('b-plan').addEventListener('click', function () { plan($('plan').hidden); });

  /* ---------- Mapa 3D ---------- */
  var etykiety = [];
  $('mapa3d').hidden = false;
  mapa = window.Mapa3D && window.Mapa3D($('mapa-plotno'), D, {
    wybierz: function (id) { var s = duza; powiekszMape(false); if (aktualna && aktualna.id !== id) przejdz(id); else if (s) $('b-mapa-duza').focus({ preventScroll: true }); },
    najedz: function (id) {
      if (id) $('plan-podpis').textContent = pokoje[id].nazwa; else podpisPlanu();
      etykiety.forEach(function (e) { e.el.classList.toggle('pod', e.id === id); });
    },
    klatka: ulozEtykiety,
    kolko: function () { return duza || !wIframe; }, // w iframe kółko nad małą mapą dalej przewija stronę
    margines: function () { return !duza ? [2, 2, 2, 2] : window.innerHeight <= 460 ? [14, 64, 70, 64] : window.innerWidth <= 700 ? [76, 14, 96, 14] : [76, 40, 92, 40]; }
  });
  if (mapa) {
    $('plan-svg').remove(); $('b-mapa-duza').hidden = false;
    D.pokoje.forEach(function (p) {
      var m = D.model.etykiety[p.id];
      if (!m) { var o = D.plan.obrysy.filter(function (o) { return o.pokoj === p.id; })[0].p, xs = o.map(function (q) { return q[0]; }), ys = o.map(function (q) { return q[1]; }); m = [(Math.min.apply(0, xs) + Math.max.apply(0, xs)) / 2, (Math.min.apply(0, ys) + Math.max.apply(0, ys)) / 2]; }
      var b = document.createElement('button'); b.type = 'button'; b.textContent = p.nazwa;
      b.addEventListener('click', function () { powiekszMape(false); przejdz(p.sceny[0].id); });
      b.addEventListener('focus', function () { mapa.najedz(p.id); }); b.addEventListener('blur', function () { mapa.najedz(null); });
      b.addEventListener('pointerenter', function () { mapa.najedz(p.id); });
      $('mapa-etykiety').appendChild(b); etykiety.push({ id: p.id, m: m, el: b });
    });
    window.addEventListener('resize', function () { mapa.rozmiar(); });
  } else { $('mapa3d').hidden = true; rysujPlan(); }

  function ulozEtykiety() {
    if (duza) etykiety.forEach(function (e) { var p = e.id === aktualna.pokoj ? mapa.rzut(aktualna.x, aktualna.y, 1.95 + (aktualna.z || 0) * .4) : mapa.rzut(e.m[0], e.m[1], D.model.wysokosc + .25); e.el.style.transform = 'translate(-50%, -50%) translate(' + p[0].toFixed(1) + 'px,' + p[1].toFixed(1) + 'px)'; });
  }
  function zaznaczEtykiete() { etykiety.forEach(function (e) { if (e.id === aktualna.pokoj) e.el.setAttribute('aria-current', 'location'); else e.el.removeAttribute('aria-current'); }); }

  function powiekszMape(tak) {
    if (tak === duza || !mapa) return;
    duza = tak; $('plan').classList.toggle('duzy', tak); klawisze(!tak && $('lista').hidden);
    if (tak) { $('plan').setAttribute('role', 'dialog'); $('plan').setAttribute('aria-modal', 'true'); } else { $('plan').removeAttribute('role'); $('plan').removeAttribute('aria-modal'); }
    ['.pasek', '.narzedzia', '#pano', '#lista'].forEach(function (n) { document.querySelector(n).inert = tak; });
    mapa.rozmiar(); mapa.kadr(tak ? 34 : 0);
    if (tak) $('b-mapa-zamknij').focus({ preventScroll: true });
  }
  $('b-mapa-duza').addEventListener('click', function () { powiekszMape(true); });
  $('b-mapa-zamknij').addEventListener('click', function () { powiekszMape(false); $('b-mapa-duza').focus({ preventScroll: true }); });
  var RUCHY = { lewo: function () { mapa.obroc(-30, 0); }, prawo: function () { mapa.obroc(30, 0); }, minus: function () { mapa.powieksz(1 / 1.25); }, plus: function () { mapa.powieksz(1.25); }, reset: function () { mapa.kadr(); } };
  document.querySelectorAll('[data-mapa]').forEach(function (b) { b.addEventListener('click', RUCHY[b.dataset.mapa]); });
  document.addEventListener('keydown', function (e) {
    if (!duza) return;
    if (e.key === 'Escape') { $('b-mapa-zamknij').click(); return; }
    var o = { ArrowLeft: [-6, 0], ArrowRight: [6, 0], ArrowUp: [0, 4], ArrowDown: [0, -4] }[e.key];
    if (o) { e.preventDefault(); mapa.obroc(o[0], o[1]); }
  });
  /* ---------- Zoom i pełny ekran ---------- */
  function zoom(m) { if (!aktualna || wRuchu) return; var v = aktualna.view; plynnie(v, { yaw: v.yaw() / RAD, pitch: -v.pitch() / RAD, fov: ogranicz(v.fov() / RAD * m, 28, 100) }, 260); }
  $('b-plus').addEventListener('click', function () { zoom(.8); });
  $('b-minus').addEventListener('click', function () { zoom(1.25); });

  var ekran = $('b-ekran'), dok = document, el = dok.documentElement;
  var moze = dok.fullscreenEnabled || dok.webkitFullscreenEnabled;
  if (moze) {
    ekran.hidden = false;
    ekran.addEventListener('click', function () {
      if (dok.fullscreenElement || dok.webkitFullscreenElement) (dok.exitFullscreen || dok.webkitExitFullscreen).call(dok);
      else { var r = (el.requestFullscreen || el.webkitRequestFullscreen).call(el); if (r && r.catch) r.catch(function () { }); }
    });
    ['fullscreenchange', 'webkitfullscreenchange'].forEach(function (n) {
      dok.addEventListener(n, function () {
        var jest = !!(dok.fullscreenElement || dok.webkitFullscreenElement);
        korzen.classList.toggle('pelny', jest); ekran.setAttribute('aria-label', jest ? 'Zamknij pełny ekran' : 'Pełny ekran');
      });
    });
  } else if (wIframe) { // iPhone lub iframe bez zgody na pełny ekran: otwórz w nowej karcie
    ekran.hidden = false; ekran.setAttribute('aria-label', 'Otwórz w nowej karcie');
    ekran.addEventListener('click', function () { window.open(location.href, '_blank', 'noopener'); });
  }

  /* ---------- Podpowiedź ---------- */
  var zegar;
  function podpowiedz(t, ms) { $('podpowiedz').textContent = t; $('podpowiedz').classList.add('widac'); clearTimeout(zegar); zegar = setTimeout(schowajPodpowiedz, ms); }
  function schowajPodpowiedz() { $('podpowiedz').classList.remove('widac'); }

  $('pano').addEventListener('pointerdown', function () { if (!wRuchu) animacja++; schowajPodpowiedz(); });
  $('pano').addEventListener('wheel', function () { if (!wRuchu) animacja++; }, { passive: true });

  var fov0 = bazowyFov();
  window.addEventListener('resize', function () {
    var f = bazowyFov();
    if (aktualna && !wRuchu) aktualna.view.setFov(aktualna.view.fov() * f / fov0);
    fov0 = f;
  });

  /* ---------- Start ---------- */
  function otworzInterfejs() { plan(window.innerWidth >= 1000 && window.innerHeight >= 620); }

  function zHash() { return sceny[decodeURIComponent(location.hash.slice(1))] || null; }
  window.addEventListener('hashchange', function () { var s = zHash(); if (!s) return; if (korzen.dataset.stan === 'start') bezIntra(s); else if (s !== aktualna) przejdz(s.id); });

  function bezIntra(s) { korzen.dataset.stan = 'spacer'; aktualna = null; otworzInterfejs(); przejdz(s.id); }

  var zadana = zHash();
  if (zadana) { bezIntra(zadana); return; }

  var tlo = sceny[D.intro.scena], cel = sceny[D.trasa[0]], panel = document.querySelector('.intro-tresc');
  zbuduj(tlo); aktualna = tlo;
  // najciekawszy fragment zdjęcia (intro.widok) trafia na środek pola, którego nie zasłania panel z tekstem
  function kadrIntro() {
    var W = $('pano').clientWidth, H = Math.max(1, $('pano').clientHeight), p = panel.getBoundingClientRect(), pion = p.width > W * .8;
    var f = pion ? 84 : Math.min(66, bazowyFov()), k = H / 2 / Math.tan(f / 2 * RAD);
    var dx = pion ? 0 : p.width / 2, dy = pion ? p.height / 2 : 0;
    tlo.view.setParameters({ yaw: (D.intro.widok[0] * RAD - Math.atan(dx / k)), pitch: -D.intro.widok[1] * RAD + Math.atan(dy / k), fov: f * RAD });
  }
  kadrIntro(); tlo.mz.switchTo({ transitionDuration: 0 });
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { if (korzen.dataset.stan === 'start') kadrIntro(); });
  window.addEventListener('resize', function () { if (korzen.dataset.stan === 'start') kadrIntro(); });
  obraz(adres(tlo.id, 0)).then(function () { return przygotuj(cel); }).catch(function () { });

  $('start').addEventListener('click', function () {
    if (korzen.dataset.stan !== 'start') return;
    korzen.dataset.stan = 'wchodzi';
    przejdz(cel.id, { trasa: true }).then(function () {
      korzen.dataset.stan = 'spacer'; otworzInterfejs();
      podpowiedz('Przeciągnij, aby się rozejrzeć. ' + (window.matchMedia('(pointer: coarse)').matches ? 'Dotknij rombu lub białego punktu' : 'Kliknij romb lub biały punkt') + ' na podłodze, aby tam przejść.', 8000);
      $('b-dalej').focus({ preventScroll: true });
    });
  });
})();
