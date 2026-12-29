/* Mapa 3D biura: własny, mały silnik WebGL bez dodatkowych bibliotek.
   Bryły powstają z obrysów (dane.js) i wyposażenia (model.js), cienie są policzone wcześniej (mapa-swiatlo.js). */
(function () {
  'use strict';
  var RAD = Math.PI / 180;

  function rgb(h) { return [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)]; }
  function odcien(k, m) { return k.map(function (v) { return Math.max(0, Math.min(255, Math.round(v * m))); }); }
  function wWielokacie(p, x, y) {
    var w = false;
    for (var i = 0, j = p.length - 1; i < p.length; j = i++) if ((p[i][1] > y) !== (p[j][1] > y) && x < (p[j][0] - p[i][0]) * (y - p[i][1]) / (p[j][1] - p[i][1]) + p[i][0]) w = !w;
    return w;
  }

  /* Wszystkie obrysy: pokoje ze spaceru i te, które widać tylko na mapie */
  function obrysy(D) { return D.plan.obrysy.concat(D.model.pozaSpacerem.map(function (o) { return { pokoj: o.id, p: o.p }; })); }

  /* ---------- Bryły ---------- */
  function zbudujModel(D) {
    var M = D.model, H = M.wysokosc, PAR = M.parapet, COKOL = -.14, GR = .14;
    var poz = [], kol = [], pok = [], tex = [], ind = [], nor = [], prb = [], szklo = [], przeszkody = [];
    var T = { x: 0, y: 0, c: 1, s: 0 }, ziarno = 7;
    function los() { ziarno = (ziarno * 16807) % 2147483647; return ziarno / 2147483647; }
    function ustaw(x, y, kat) { T = { x: x || 0, y: y || 0, c: Math.cos((kat || 0) * RAD), s: Math.sin((kat || 0) * RAD) }; }
    function P(p) { return [T.x + p[0] * T.c - p[1] * T.s, T.y + p[0] * T.s + p[1] * T.c, p[2]]; }
    function N(n) { return [n[0] * T.c - n[1] * T.s, n[0] * T.s + n[1] * T.c, n[2]]; }

    /* Płaski wielokąt wypukły; prb to punkty, w których liczone jest światło (odsunięte od krawędzi) */
    function sciana(pkt, n, k, pokoj, zMapy) {
      var w = pkt.map(P), m = N(n), b = poz.length / 3, sx = 0, sy = 0, sz = 0;
      w.forEach(function (p) { sx += p[0] / w.length; sy += p[1] / w.length; sz += p[2] / w.length; });
      w.forEach(function (p) {
        poz.push(p[0], p[1], p[2]); kol.push(k[0], k[1], k[2]); pok.push(pokoj === undefined ? 255 : pokoj); tex.push(zMapy ? 255 : 0); nor.push(m[0], m[1], m[2]);
        prb.push(p[0] + (sx - p[0]) * .14 + m[0] * .02, p[1] + (sy - p[1]) * .14 + m[1] * .02, p[2] + (sz - p[2]) * .14 + m[2] * .02);
      });
      for (var i = 2; i < w.length; i++) ind.push(b, b + i - 1, b + i);
    }
    function przeszkoda(x0, y0, z0, x1, y1, z1) {
      var c = P([(x0 + x1) / 2, (y0 + y1) / 2, 0]); przeszkody.push([c[0], c[1], z0, z1, Math.abs(x1 - x0) / 2, Math.abs(y1 - y0) / 2, T.c, T.s]);
    }
    function kostka(x0, y0, z0, x1, y1, z1, k, bezCienia) {
      if (typeof k === 'string') k = rgb(k);
      sciana([[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]], [0, 0, 1], k);
      sciana([[x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1]], [0, -1, 0], k);
      sciana([[x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1]], [0, 1, 0], k);
      sciana([[x0, y0, z0], [x0, y1, z0], [x0, y1, z1], [x0, y0, z1]], [-1, 0, 0], k);
      sciana([[x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [x1, y0, z1]], [1, 0, 0], k);
      if (!bezCienia) przeszkoda(x0, y0, z0, x1, y1, z1);
    }
    function walec(x, y, z0, z1, r0, r1, n, k) {
      if (typeof k === 'string') k = rgb(k);
      var gora = [];
      for (var i = 0; i < n; i++) {
        var a = 2 * Math.PI * i / n, b = 2 * Math.PI * (i + 1) / n, m = (a + b) / 2;
        sciana([[x + r0 * Math.cos(a), y + r0 * Math.sin(a), z0], [x + r0 * Math.cos(b), y + r0 * Math.sin(b), z0], [x + r1 * Math.cos(b), y + r1 * Math.sin(b), z1], [x + r1 * Math.cos(a), y + r1 * Math.sin(a), z1]], [Math.cos(m), Math.sin(m), 0], k);
        gora.push([x + r1 * Math.cos(a), y + r1 * Math.sin(a), z1]);
      }
      sciana(gora, [0, 0, 1], k);
      var r = Math.max(r0, r1) * .85; przeszkoda(x - r, y - r, z0, x + r, y + r, z1);
    }
    function kepa(x, y, z, r, k) { // kula z trójkątów, każdy w odrobinę innej zieleni
      var w = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]], t = [[0, 2, 4], [2, 1, 4], [1, 3, 4], [3, 0, 4], [2, 0, 5], [1, 2, 5], [3, 1, 5], [0, 3, 5]];
      t.forEach(function (q) {
        var a = w[q[0]], b = w[q[1]], c = w[q[2]];
        var sr = function (u, v) { var s = [u[0] + v[0], u[1] + v[1], u[2] + v[2]], d = Math.hypot(s[0], s[1], s[2]); return [s[0] / d, s[1] / d, s[2] / d]; };
        var ab = sr(a, b), bc = sr(b, c), ca = sr(c, a);
        [[a, ab, ca], [ab, b, bc], [ca, bc, c], [ab, bc, ca]].forEach(function (f) {
          var n = [0, 1, 2].map(function (i) { return (f[0][i] + f[1][i] + f[2][i]) / 3; }), d = Math.hypot(n[0], n[1], n[2]);
          sciana(f.map(function (p) { return [x + p[0] * r, y + p[1] * r, z + p[2] * r * .9]; }), [n[0] / d, n[1] / d, n[2] / d], odcien(k, .82 + los() * .36));
        });
      });
      przeszkoda(x - r * .6, y - r * .6, z - r * .6, x + r * .6, y + r * .6, z + r * .6);
    }
    function szyba(pkt, k, a) { szklo.push({ p: pkt.map(P), k: rgb(k), a: a }); }

    /* ---- Ściany i podłogi: siatka z linii obrysów, każda komórka ma wysokość ---- */
    var xs = [], ys = [], nr = {}, OBR = obrysy(D), DRZWI = D.plan.drzwi.concat(M.pozaSpacerem.map(function (o) { return o.drzwi; }));
    D.pokoje.concat(M.pozaSpacerem).forEach(function (p, i) { nr[p.id] = i; });
    function linie(x0, y0, x1, y1) { xs.push(x0, x1); ys.push(y0, y1); }
    OBR.forEach(function (o) { o.p.forEach(function (q) { linie(q[0] - GR, q[1] - GR, q[0] + GR, q[1] + GR); linie(q[0], q[1], q[0], q[1]); }); });
    DRZWI.concat(M.bryly, M.okna, M.szklane).forEach(function (q) { linie(q[0], q[1], q[2], q[3]); });
    function porzadek(t) { t.sort(function (a, b) { return a - b; }); return t.filter(function (v, i) { return !i || v - t[i - 1] > .0005; }); }
    xs = porzadek(xs); ys = porzadek(ys);
    function wProst(q, x, y) { return x > q[0] && x < q[2] && y > q[1] && y < q[3]; }
    function obrys(x, y) { for (var i = 0; i < OBR.length; i++) if (wWielokacie(OBR[i].p, x, y)) return i; return -1; }
    function rodzaj(x, y) {
      var i = obrys(x, y);
      if (i >= 0) return { h: 0, pokoj: nr[OBR[i].pokoj] };
      if (DRZWI.some(function (q) { return wProst(q, x, y); })) return { h: 0, pokoj: -1 };
      var mur = M.bryly.some(function (q) { return wProst(q, x, y); });
      for (var a = -1; a <= 1 && !mur; a++) for (var b = -1; b <= 1 && !mur; b++) mur = obrys(x + a * (GR - .001), y + b * (GR - .001)) >= 0;
      if (!mur) return { h: COKOL, pustka: true };
      if (M.okna.some(function (q) { return wProst(q, x, y); })) return { h: PAR, mur: true, okno: true };
      if (M.szklane.some(function (q) { return wProst(q, x, y); })) return { h: .07, mur: true, szklana: true };
      return { h: H, mur: true };
    }
    var kom = ys.slice(1).map(function (_, j) { return xs.slice(1).map(function (_, i) { return rodzaj((xs[i] + xs[i + 1]) / 2, (ys[j] + ys[j + 1]) / 2); }); });
    var BIEL = rgb('#eceef2'), CZAPA = rgb('#ffffff'), RAMA = rgb('#4a70bf'), PROG = rgb('#b9b2ac');
    var podlogi = {}; Object.keys(M.podlogi).forEach(function (p) { podlogi[nr[p]] = rgb(M.podlogi[p]); }); M.pozaSpacerem.forEach(function (o) { podlogi[nr[o.id]] = rgb(o.podloga); });
    function opis(k) { return k.pustka ? '' : k.mur ? 'm' + k.h : 'p' + k.pokoj; }

    kom.forEach(function (w, j) { // powierzchnie poziome, sklejone wzdłuż x
      for (var i = 0, e; i < w.length; i = e) {
        for (e = i + 1; e < w.length && opis(w[e]) === opis(w[i]); e++);
        var k = w[i]; if (k.pustka) continue;
        var q = [[xs[i], ys[j], k.h], [xs[e], ys[j], k.h], [xs[e], ys[j + 1], k.h], [xs[i], ys[j + 1], k.h]];
        if (k.mur) { sciana(q, [0, 0, 1], k.szklana ? RAMA : CZAPA); przeszkoda(xs[i], ys[j], 0, xs[e], ys[j + 1], k.h); }
        else sciana(q, [0, 0, 1], k.pokoj < 0 ? PROG : podlogi[k.pokoj], k.pokoj < 0 ? 254 : k.pokoj, true);
      }
    });
    function kolorSciany(x, y, k) {
      if (k.szklana) return RAMA;
      for (var i = 0; i < M.akcenty.length; i++) if (wProst(M.akcenty[i], x, y)) return rgb(M.akcenty[i][4]);
      return BIEL;
    }
    function pion(a0, a1, c, os, nis, wys, znak) { // pas ściany między komórkami o różnej wysokości, pocięty pod gradient cienia
      var n = Math.max(1, Math.ceil((a1 - a0) / .4)), z0 = nis.h, z1 = wys.h, sr = (a0 + a1) / 2;
      var k = nis.pustka ? BIEL : kolorSciany(os ? sr : c, os ? c : sr, wys);
      var poziomy = [z0].concat([.1, .4].filter(function (z) { return z > z0 + .02 && z < z1 - .02; }), [z1]);
      for (var i = 0; i < n; i++) for (var l = 1; l < poziomy.length; l++) {
        var u = a0 + (a1 - a0) * i / n, v = a0 + (a1 - a0) * (i + 1) / n, d = poziomy[l - 1], g = poziomy[l];
        sciana(os ? [[u, c, d], [v, c, d], [v, c, g], [u, c, g]] : [[c, u, d], [c, v, d], [c, v, g], [c, u, g]], os ? [0, znak, 0] : [znak, 0, 0], k);
      }
    }
    function krawedzie(dl, ile, komorka, wsp, stale, os) {
      for (var s = 1; s < ile; s++) for (var i = 0, e; i < dl; i = e) {
        var a = komorka(i, s - 1), b = komorka(i, s), roznica = Math.abs(a.h - b.h) > .001, klucz = opis(a) + '|' + opis(b);
        for (e = i + 1; e < dl && opis(komorka(e, s - 1)) + '|' + opis(komorka(e, s)) === klucz; e++);
        if (!roznica) continue;
        if (a.h < b.h) pion(wsp[i], wsp[e], stale[s], os, a, b, -1); else pion(wsp[i], wsp[e], stale[s], os, b, a, 1);
      }
    }
    krawedzie(xs.length - 1, ys.length - 1, function (i, j) { return kom[j][i]; }, xs, ys, true);
    krawedzie(ys.length - 1, xs.length - 1, function (j, i) { return kom[j][i]; }, ys, xs, false);

    M.okna.forEach(function (q) { // szyby w oknach: środek grubości muru
      var pionowe = q[3] - q[1] > q[2] - q[0], c = pionowe ? (q[0] < 0 ? q[2] - .1 : q[0] + .1) : q[1] + .1;
      if (pionowe) szyba([[c, q[1], PAR], [c, q[3], PAR], [c, q[3], H], [c, q[1], H]], '#cfe4ff', .42); else szyba([[q[0], c, PAR], [q[2], c, PAR], [q[2], c, H], [q[0], c, H]], '#cfe4ff', .42);
    });
    M.szklane.forEach(function (q) {
      var pionowe = q[3] - q[1] > q[2] - q[0], c = pionowe ? (q[0] + q[2]) / 2 : (q[1] + q[3]) / 2, a = pionowe ? q[1] : q[0], b = pionowe ? q[3] : q[2];
      var p = function (u, z) { return pionowe ? [c, u, z] : [u, c, z]; };
      szyba([p(a, .07), p(b, .07), p(b, H), p(a, H)], '#bfe0e6', .34);
      if (pionowe) kostka(c - .03, a, H - .04, c + .03, b, H, RAMA, true); else kostka(a, c - .03, H - .04, b, c + .03, H, RAMA, true);
    });
    M.drzwi.forEach(function (d) { ustaw(d[0], d[1], d[2]); kostka(0, -.02, .01, d[3], .02, H - .04, '#f7f8fa'); });
    ustaw();
    sciana(M.dywan.p.map(function (q) { return [q[0], q[1], .008]; }), [0, 0, 1], rgb(M.dywan.kolor), nr[M.dywan.pokoj], true);

    /* ---- Wyposażenie ---- */
    var METAL = '#8d929b', CZERN = '#2c2e34';
    var F = {
      biurko: function (x0, y0, x1, y1, k, wzdluzY) { // nogi na krótszych bokach
        kostka(x0, y0, .71, x1, y1, .75, k);
        if (wzdluzY) { kostka(x0 + .05, y0 + .04, 0, x1 - .05, y0 + .08, .71, METAL); kostka(x0 + .05, y1 - .08, 0, x1 - .05, y1 - .04, .71, METAL); return; }        kostka(x0 + .04, y0 + .05, 0, x0 + .08, y1 - .05, .71, METAL); kostka(x1 - .08, y0 + .05, 0, x1 - .04, y1 - .05, .71, METAL);
      },
      stol: function (x0, y0, x1, y1, k) {
        kostka(x0, y0, .71, x1, y1, .76, k);
        [[x0 + .06, y0 + .06], [x1 - .12, y0 + .06], [x0 + .06, y1 - .12], [x1 - .12, y1 - .12]].forEach(function (q) { kostka(q[0], q[1], 0, q[0] + .06, q[1] + .06, .71, METAL); });
      },
      fotel: function (x, y, kat, k) { // przodem w stronę kąta
        ustaw(x, y, kat); k = k || '#3a3d45';
        walec(0, 0, .02, .06, .27, .22, 5, CZERN); kostka(-.03, -.03, .06, .03, .03, .42, CZERN);
        kostka(-.23, -.23, .42, .23, .23, .50, k); kostka(-.27, -.21, .54, -.21, .21, 1.0, k); ustaw();
      },
      krzeslo: function (x, y, kat, k) {
        ustaw(x, y, kat); k = k || '#c9c9c6';
        kostka(-.2, -.21, 0, .2, -.18, .43, METAL); kostka(-.2, .18, 0, .2, .21, .43, METAL);
        kostka(-.22, -.22, .43, .22, .22, .49, k); kostka(-.26, -.21, .49, -.21, .21, .88, k); ustaw();
      },
      sofa: function (x0, y0, x1, y1, kat, k, pod) { // kat 0: siedzi się przodem na wschód, 180: na zachód
        var c = rgb(k), b = kat ? x1 : x0, z = kat ? -1 : 1, f = kat ? x0 : x1, u = function (a, m, g, e, n, h, q) { kostka(Math.min(a, e), m, g, Math.max(a, e), n, h, q); };
        u(b, y0, .08, b + z * .2, y1, .74, c); u(b + z * .2, y0, .08, f, y0 + .13, .6, c); u(b + z * .2, y1 - .13, .08, f, y1, .6, c);
        u(b + z * .2, y0 + .13, .08, f, y1 - .13, .42, odcien(c, 1.12));
        pod.forEach(function (p, i) { var s = pod.length < 2 ? (y0 + y1) / 2 : i ? y1 - .34 : y0 + .34; ustaw(b + z * .33, s, kat ? 14 : -14); kostka(-.06, -.17, .42, .06, .17, .74, p); ustaw(); });
      },
      szklanyStolik: function (x0, y0, x1, y1) {
        [[x0, y0], [x1 - .03, y0], [x0, y1 - .03], [x1 - .03, y1 - .03]].forEach(function (q) { kostka(q[0], q[1], 0, q[0] + .03, q[1] + .03, .4, '#c9ced6', true); });
        szyba([[x0, y0, .41], [x1, y0, .41], [x1, y1, .41], [x0, y1, .41]], '#dcefff', .5); przeszkoda(x0 + .05, y0 + .05, .38, x1 - .05, y1 - .05, .4);
        kostka(x0 + .12, y0 + .12, .16, x0 + .32, y0 + .38, .2, '#e8472f', true); kostka(x0 + .14, y0 + .46, .16, x0 + .34, y0 + .72, .2, '#6d63b8', true); kostka(x0 + .12, y0 + .78, .16, x0 + .32, y0 + .98, .2, '#f2f2f0', true);
      },
      doniczkaDuza: function (x, y) { walec(x, y, 0, .36, .13, .17, 12, '#fbfbf9'); walec(x, y, .345, .365, .14, .14, 10, '#4a382c'); },
      palma: function (x, y, r) {
        F.doniczkaDuza(x, y); kostka(x - .025, y - .025, .36, x + .025, y + .025, .62, '#8a6f52', true);
        for (var i = 0; i < 26; i++) {
          var a = i * 2.4 + los() * .5, e = .15 + los() * 1.05, l = r * (.75 + los() * .4), dx = Math.cos(a), dy = Math.sin(a), s = .032, z = .56 + los() * .12;
          var c = Math.cos(e), q = Math.sin(e), k = odcien(rgb('#5f9a52'), .75 + los() * .5), n = [-dx * q, -dy * q, c];
          var m = [x + dx * c * l * .55, y + dy * c * l * .55, z + q * l * .6], t = [x + dx * c * l, y + dy * c * l, z + q * l * .8];
          sciana([[x - dy * s * .4, y + dx * s * .4, z], [x + dy * s * .4, y - dx * s * .4, z], [m[0] + dy * s, m[1] - dx * s, m[2]], [t[0], t[1], t[2]], [m[0] - dy * s, m[1] + dx * s, m[2]]], n, k);
        }
        przeszkoda(x - r * .45, y - r * .45, .7, x + r * .45, y + r * .45, .8);
      },
      krzak: function (x, y, r) {
        F.doniczkaDuza(x, y); kostka(x - .02, y - .02, .36, x + .02, y + .02, .7, '#8a6f52', true); var k = rgb('#6ea35c');
        kepa(x, y, .92, r * .72, k); kepa(x + r * .5, y + r * .2, .78, r * .5, k); kepa(x - r * .45, y + r * .3, .8, r * .48, k); kepa(x, y - r * .5, .76, r * .46, k);
      },
      doniczka: function (x, y) { walec(x, y, .75, .86, .05, .06, 8, '#fbfbf9'); kepa(x, y, .93, .1, rgb('#6ea35c')); },
      zielonaSciana: function (x0, y0, x1, y1) {
        kostka(x0, y0, 0, x1, y1, H, '#3f6b3a');
        for (var i = 0; i < 46; i++) { var u = x0 + los() * (x1 - x0), z = .08 + los() * (H - .12), s = .035 + los() * .045, na = y1 > 3 ? y0 : y1, w = y1 > 3 ? -1 : 1; sciana([[u - s, na + w * .01, z], [u, na + w * .07, z - s], [u + s, na + w * .01, z], [u, na + w * .05, z + s]], [0, w * .8, .6], odcien(rgb('#5f9a4c'), .7 + los() * .7)); }
      },
      rollup: function (x0, y, x1) { kostka(x0, y - .02, .03, x1, y + .02, 1.24, '#24262b'); kostka(x0 - .02, y - .1, 0, x1 + .02, y + .1, .05, '#c9ced6'); kostka(x0 + .22, y - .024, .86, x1 - .22, y - .021, .96, '#ffffff', true); kostka(x0 + .22, y - .024, .62, x1 - .42, y - .021, .66, '#ffffff', true); },
      regal: function (x, y, kat, sz) { // otwarty regał z segregatorami
        ustaw(x, y, kat); var s = sz / 2, g = .38, B = '#f1f2f4', p = [.04, .36, .68, .99], kolumn = Math.round(sz / .78), kol = ['#426ac0', '#2f3f75', '#2c2e34', '#5aa7d6', '#e9e6de', '#e8472f'];
        kostka(0, -s, 0, .03, s, 1.02, B);
        for (var i = 0; i <= kolumn; i++) { var u = -s + (sz - .03) * i / kolumn; kostka(.03, u, 0, g, u + .03, 1.02, B); }
        p.forEach(function (z) { kostka(.03, -s, z, g, s, z + .03, B); });
        for (i = 0; i < kolumn; i++) for (var r = 0; r < 3; r++) {
          var a = -s + (sz - .03) * i / kolumn + .05, kon = -s + (sz - .03) * (i + 1) / kolumn - .03;
          var c = kol[Math.floor(los() * 5.4)]; // segregatory stoją seriami w jednym kolorze, czasem z przerwą
          while (a < kon - .07) { if (los() > .72) c = kol[Math.floor(los() * 5.4)]; if (los() > .1) kostka(.07, a, p[r] + .03, g - .05, a + .068, p[r] + .25 + los() * .03, odcien(rgb(c), .88 + los() * .24), true); a += .08; }
        }
        ustaw();
      },
      szafka: function (x0, y0, x1, y1, h, k) { kostka(x0, y0, 0, x1, y1, h, k); },
      drukarka: function (x0, y0, x1, y1) { kostka(x0, y0, .55, x1, y1, .82, '#e9e6de'); kostka(x0 + .05, y0 + .05, .82, x1 - .05, y1 - .12, .85, '#5b5f68'); },
      dystrybutor: function (x, y) { kostka(x, y, 0, x + .32, y + .32, 1.0, CZERN); kostka(x - .005, y + .06, .55, x, y + .26, .85, '#8d929b', true); },
      odkurzacz: function (x, y) { walec(x, y, .02, .1, .17, .17, 14, CZERN); walec(x, y, .1, .115, .06, .06, 8, '#6b6f78'); },
      wieszak: function (x, y) { walec(x, y, .02, .05, .2, .16, 6, CZERN); kostka(x - .018, y - .018, 0, x + .018, y + .018, 1.35, CZERN); [0, 45, 90, 135].forEach(function (a) { ustaw(x, y, a); kostka(-.16, -.012, 1.24, .16, .012, 1.27, CZERN, true); ustaw(); }); },
      gasnica: function (x, y) { walec(x, y, .12, .52, .06, .05, 8, '#d8312a'); kostka(x - .02, y - .02, .52, x + .02, y + .02, .6, CZERN, true); },
      romb: function (x, y, z, r) { sciana([[x + .012, y - r * .62, z], [x + .012, y, z - r], [x + .012, y + r * .62, z], [x + .012, y, z + r]], [1, 0, 0], rgb('#426ac0')); },
      blat: function (x0, y0, x1, y1) { kostka(x0, y0, 0, x1, y1 - .04, .84, '#f4f5f6'); kostka(x0, y0, .84, x1, y1, .88, '#4d5058'); },
      kuchnia: function (x, y) {
        kostka(x + 1.05, y + .1, .872, x + 1.45, y + .42, .886, '#c3c8ce', true); kostka(x + 1.1, y + .14, .884, x + 1.38, y + .38, .89, '#8d929b', true); kostka(x + 1.23, y + .05, .88, x + 1.26, y + .08, 1.12, '#dfe3e8', true);
        kostka(x + .05, y + .06, .88, x + .33, y + .46, 1.26, CZERN); kostka(x + .4, y + .08, .88, x + .66, y + .4, 1.16, '#3c3f47'); kostka(x + .74, y + .08, .88, x + .98, y + .36, 1.1, CZERN); kostka(x + 1.52, y + .1, .88, x + 1.9, y + .42, .96, '#5b5f68');
      },
      taboret: function (x, y) { kostka(x - .15, y - .15, .44, x + .15, y + .15, .48, '#c99b62'); [[-.14, -.14], [.11, -.14], [-.14, .11], [.11, .11]].forEach(function (q) { kostka(x + q[0], y + q[1], 0, x + q[0] + .03, y + q[1] + .03, .44, '#f4f5f6', true); }); },
      kosz: function (x, y, r, h, k) { walec(x, y, 0, h, r, r, 12, k); walec(x, y, h, h + .03, r, r * .8, 12, CZERN); },
      lampa: function (x, y) { walec(x, y, 0, .04, .14, .13, 12, '#b89a5e'); kostka(x - .012, y - .012, .04, x + .012, y + .012, 1.36, '#b89a5e', true); walec(x - .1, y - .06, 1.26, 1.4, .1, .05, 10, '#fff6df'); },
      laptop: function (x, y, kat, k) { ustaw(x, y, kat); kostka(-.11, -.16, .75, .11, .16, .768, k || '#33363d', true); ustaw(); },
      klawiatura: function (x, y, kat) { ustaw(x, y, kat); kostka(-.07, -.21, .75, .07, .21, .766, CZERN, true); ustaw(); },
      monitor: function (x, y, kat) { ustaw(x, y, kat); kostka(-.08, -.1, .75, .08, .1, .762, CZERN, true); kostka(-.015, -.02, .76, .015, .02, .9, CZERN, true); kostka(-.02, -.29, .87, .02, .29, 1.2, '#25272c'); sciana([[-.022, -.27, .89], [-.022, .27, .89], [-.022, .27, 1.18], [-.022, -.27, 1.18]], [-1, 0, 0], rgb('#5d86d6')); ustaw(); },
      papiery: function (x, y) { ustaw(x, y, 6); kostka(-.12, -.16, .75, .12, .16, .92, '#f6f6f3'); kostka(-.1, -.14, .92, .11, .13, .935, '#5aa7d6', true); ustaw(); },
      kubek: function (x, y) { walec(x, y, .76, .86, .05, .06, 10, '#fbfbf9'); },
      flipchart: function (x, y, kat) { ustaw(x, y, kat); kostka(-.02, -.32, .42, .02, .32, 1.3, '#fdfdfb'); kostka(-.03, -.3, 0, 0, -.27, .42, METAL, true); kostka(-.03, .27, 0, 0, .3, .42, METAL, true); kostka(-.36, -.015, 0, -.33, .015, .05, METAL, true); ustaw(); },
      scianka: function (x0, y0, x1, y1) {
        kostka(x0, y0, .02, x1, y1, 1.12, '#d9a566'); var os = x1 - x0 > y1 - y0;
        if (os) kostka(x0 + .06, y1, .55, x1 - .06, y1 + .012, 1.06, '#426ac0', true); else kostka(x0 - .012, y0 + .06, .6, x0, y1 - .06, 1.06, '#426ac0', true);
      },
      tablica: function (x0, y0, x1, y1) { kostka(x0, y0, .1, x1, y1, 1.16, '#2f3f75'); ['#ffc928', '#e8472f', '#ffffff', '#5aa7d6', '#7ac07a'].forEach(function (k, i) { kostka(x0 + .06 + i * .13, y0 - .006, .55 + (i % 2) * .22, x0 + .15 + i * .13, y0, .72 + (i % 2) * .22, k, true); }); },
      stolikBudka: function (x, y) { kostka(x - .3, y - .3, .92, x + .3, y + .3, .96, '#33363d'); kostka(x - .27, y - .27, 0, x - .24, y - .24, .92, CZERN, true); kostka(x + .24, y - .27, 0, x + .27, y - .24, .92, CZERN, true); kostka(x - .27, y + .24, 0, x - .24, y + .27, .92, CZERN, true); kostka(x + .24, y + .24, 0, x + .27, y + .27, .92, CZERN, true); },
      szyba: function (x0, y0, x1, y1) { szyba([[x0, y0, .02], [x1, y1, .02], [x1, y1, H], [x0, y0, H]], '#cfe4ff', .28); }
    };
    M.meble.forEach(function (m) { F[m[0]].apply(null, m.slice(1)); });

    return { poz: poz, kol: kol, pok: pok, tex: tex, ind: ind, nor: nor, prb: prb, szklo: szklo, przeszkody: przeszkody, nr: nr };
  }

  /* Prostokąt świata pokryty mapą światła: x0, y0, x1, y1 */
  var ZAKRES = [-4.8, -8.3, 7.2, 11.0], SRODEK = [1.2, 1.35];

  /* ---------- Macierze ---------- */
  function mnoz(a, b) { var o = new Float32Array(16); for (var i = 0; i < 4; i++) for (var j = 0; j < 4; j++) { var s = 0; for (var k = 0; k < 4; k++) s += a[k * 4 + j] * b[i * 4 + k]; o[i * 4 + j] = s; } return o; }
  function punkt(m, x, y, z) { var w = m[3] * x + m[7] * y + m[11] * z + m[15]; return [(m[0] * x + m[4] * y + m[8] * z + m[12]) / w, (m[1] * x + m[5] * y + m[9] * z + m[13]) / w, w]; }

  /* ---------- Rysowanie ---------- */
  var VS = 'attribute vec3 a_p;attribute vec4 a_k;attribute vec4 a_s;uniform mat4 u_m;uniform vec4 u_akt;uniform vec2 u_naj;uniform vec4 u_z;varying vec3 v_k;varying vec2 v_s;varying vec2 v_uv;varying float v_t;varying float v_a;' +
    'void main(){gl_Position=u_m*vec4(a_p,1.);v_k=a_k.rgb;v_s=a_s.xy;v_t=a_s.z;v_uv=vec2((a_p.x-u_z.x)*u_z.z,(a_p.y-u_z.y)*u_z.w);float r=floor(a_k.a*255.+.5);' +
    'float a=0.;if(a_s.z>.5){if(abs(r-u_akt.x)<.5)a=u_akt.y;if(abs(r-u_akt.z)<.5)a=max(a,u_akt.w);if(abs(r-u_naj.x)<.5)a=max(a,u_naj.y);}v_a=a;}';
  var FS = 'precision mediump float;uniform sampler2D u_l;varying vec3 v_k;varying vec2 v_s;varying vec2 v_uv;varying float v_t;varying float v_a;' +
    'void main(){vec2 s=v_s;if(v_t>.5){vec2 u=clamp(v_uv,.002,.998);s=vec2(texture2D(u_l,vec2(u.x*.5,u.y)).r,texture2D(u_l,vec2(u.x*.5+.5,u.y)).r);}' +
    'vec3 k=mix(v_k,vec3(.27,.46,.90),v_a);vec3 c=k*(vec3(.60,.64,.73)*s.x+vec3(.56,.51,.43)*s.y);c=mix(c,c*1.12+vec3(.0,.015,.05),v_a);gl_FragColor=vec4(c,1.);}';
  var VS2 = 'attribute vec3 a_p;attribute vec4 a_k;uniform mat4 u_m;uniform vec4 u_t;uniform float u_s;varying vec4 v_k;void main(){float c=cos(u_t.w),s=sin(u_t.w);vec2 q=vec2(a_p.x*c+a_p.y*s,-a_p.x*s+a_p.y*c)*u_s;gl_Position=u_m*vec4(q+u_t.xy,a_p.z*u_s+u_t.z,1.);v_k=a_k;}';
  var FS2 = 'precision mediump float;varying vec4 v_k;void main(){gl_FragColor=vec4(v_k.rgb*v_k.a,v_k.a);}';

  function Mapa3D(plotno, D, zd) {
    var gl = null;
    try { gl = plotno.getContext('webgl', { antialias: true, alpha: true, powerPreference: 'low-power' }); } catch (e) { }
    if (!gl) return null;
    var mod = zbudujModel(D), P1, P2, B = {}, swiatlo = null, m = new Float32Array(16);
    var kam = { obrot: null, pochyl: 54, blisko: 1, px: 0, py: 0 }, akt = { p: -9, s: 0, bp: -9, bs: 0 }, naj = { p: -9, s: 0, cel: 0 };
    var poz = null, cel = null, yaw = 0, szer = 0, wys = 0, zaplanowane = false, ostatnio = 0, animacja = null, widac = false;
    var bezRuchu = window.matchMedia('(prefers-reduced-motion: reduce)');
    var brzeg = []; // narożniki murów: z nich wynika, ile miejsca zajmuje model w kadrze
    obrysy(D).forEach(function (o) { o.p.forEach(function (q) { [-.14, .14].forEach(function (a) { [-.14, .14].forEach(function (b) { brzeg.push([q[0] + a, q[1] + b, -.14], [q[0] + a, q[1] + b, D.model.wysokosc]); }); }); }); });

    function program(v, f) {
      var p = gl.createProgram();
      [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]].forEach(function (q) { var s = gl.createShader(q[0]); gl.shaderSource(s, q[1]); gl.compileShader(s); gl.attachShader(p, s); });
      ['a_p', 'a_k', 'a_s'].forEach(function (n, i) { gl.bindAttribLocation(p, i, n); }); gl.linkProgram(p);
      if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error('shader');
      var u = {}; ['u_m', 'u_akt', 'u_naj', 'u_z', 'u_l', 'u_t', 'u_s'].forEach(function (n) { u[n] = gl.getUniformLocation(p, n); }); return { p: p, u: u };
    }
    function bufor(dane, cel) { var b = gl.createBuffer(); gl.bindBuffer(cel || gl.ARRAY_BUFFER, b); gl.bufferData(cel || gl.ARRAY_BUFFER, dane, gl.STATIC_DRAW); return b; }

    function proste(lista) { // [x, y, z, r, g, b, a] po trójkątach
      var n = lista.length, b = new ArrayBuffer(n * 16), f = new Float32Array(b), u = new Uint8Array(b);
      lista.forEach(function (w, i) { f[i * 4] = w[0]; f[i * 4 + 1] = w[1]; f[i * 4 + 2] = w[2]; u[i * 16 + 12] = w[3]; u[i * 16 + 13] = w[4]; u[i * 16 + 14] = w[5]; u[i * 16 + 15] = w[6]; });
      return { b: bufor(b), n: n };
    }
    function przygotuj() {
      P1 = program(VS, FS); P2 = program(VS2, FS2);
      var n = mod.pok.length, b = new ArrayBuffer(n * 20), f = new Float32Array(b), u = new Uint8Array(b), i;
      for (i = 0; i < n; i++) {
        f[i * 5] = mod.poz[i * 3]; f[i * 5 + 1] = mod.poz[i * 3 + 1]; f[i * 5 + 2] = mod.poz[i * 3 + 2];
        u[i * 20 + 12] = mod.kol[i * 3]; u[i * 20 + 13] = mod.kol[i * 3 + 1]; u[i * 20 + 14] = mod.kol[i * 3 + 2]; u[i * 20 + 15] = mod.pok[i];
        u[i * 20 + 16] = swiatlo ? swiatlo.w[i * 2] : 215; u[i * 20 + 17] = swiatlo ? swiatlo.w[i * 2 + 1] : Math.max(0, Math.round(150 * mod.nor[i * 3 + 2] + 60)); u[i * 20 + 18] = mod.tex[i];
      }
      B.model = bufor(b); B.ind = bufor(new Uint16Array(mod.ind), gl.ELEMENT_ARRAY_BUFFER); B.n = mod.ind.length;
      var t = []; mod.szklo.forEach(function (s) { for (var i = 2; i < s.p.length; i++) [0, i - 1, i].forEach(function (j) { t.push(s.p[j].concat(s.k, Math.round(s.a * 255))); }); });
      B.szklo = proste(t);
      // punkty postoju: małe romby; w sali jeden stoi na stole
      t = []; D.sceny.forEach(function (s) { var z = (s.z || 0) + .035; [[.21, [21, 23, 27, 120]], [.155, [255, 255, 255, 255]]].forEach(function (q) { var r = q[0], w = [[s.x, s.y - r], [s.x + r * .8, s.y], [s.x, s.y + r], [s.x - r * .8, s.y]].map(function (v) { return [v[0], v[1], z].concat(q[1]); }); t.push(w[0], w[1], w[2], w[0], w[2], w[3]); }); });
      B.postoje = proste(t);
      // stożek widzenia: jasny przy kamerze, zanika
      t = []; for (i = 0; i < 16; i++) { var a = (-32 + i * 4) * RAD, c = (-28 + i * 4) * RAD, R = 3.1; t.push([0, 0, 0, 255, 201, 40, 205], [Math.sin(a) * R, Math.cos(a) * R, 0, 255, 201, 40, 0], [Math.sin(c) * R, Math.cos(c) * R, 0, 255, 201, 40, 0]); }
      B.stozek = proste(t);
      // znacznik "tu jesteś": bryła rombu nad podłogą i cień pod nią
      t = []; var r = .34, h = .52, w = [[r, 0], [0, r], [-r, 0], [0, -r]], jas = [1, .86, .7, .94];
      for (i = 0; i < 4; i++) { var p = w[i], q = w[(i + 1) % 4], g = jas[i]; t.push([0, 0, h, 255 * g, 214 * g, 70 * g, 255], [p[0], p[1], 0, 255 * g, 201 * g, 40 * g, 255], [q[0], q[1], 0, 255 * g, 201 * g, 40 * g, 255], [0, 0, -h, 200 * g, 140 * g, 10 * g, 255], [p[0], p[1], 0, 235 * g, 176 * g, 24 * g, 255], [q[0], q[1], 0, 235 * g, 176 * g, 24 * g, 255]); }
      B.znacznik = proste(t);
      t = []; for (i = 0; i < 20; i++) { var e = i * 18 * RAD, d = (i + 1) * 18 * RAD; t.push([0, 0, 0, 21, 23, 27, 150], [Math.cos(e) * .42, Math.sin(e) * .42, 0, 21, 23, 27, 0], [Math.cos(d) * .42, Math.sin(d) * .42, 0, 21, 23, 27, 0]); }
      B.cien = proste(t);
      B.tek = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, B.tek);
      if (swiatlo) { gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, swiatlo.o); }
      else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, 1, 1, 0, gl.RGB, gl.UNSIGNED_BYTE, new Uint8Array([215, 215, 215]));
      [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]].forEach(function (q) { gl.texParameteri(gl.TEXTURE_2D, q[0], q[1]); });
    }
    try { przygotuj(); } catch (e) { return null; }
    plotno.addEventListener('webglcontextlost', function (e) { e.preventDefault(); });
    plotno.addEventListener('webglcontextrestored', function () { przygotuj(); odswiez(); });

    /* Cienie doczytujemy, gdy mapa pierwszy raz się pokaże */
    function wczytajSwiatlo() {
      if (wczytajSwiatlo.juz) return; wczytajSwiatlo.juz = true;
      var s = document.createElement('script'); s.src = 'js/mapa-swiatlo.js?v=' + D.model.wersja;
      s.onload = function () {
        var d = window.MAPA_SWIATLO, w = d && atob(d.wierzcholki); if (!d || w.length !== mod.pok.length * 2) return; // model zmieniony bez ponownego wypalenia: zostaje proste światło
        var t = new Uint8Array(w.length); for (var i = 0; i < t.length; i++) t[i] = w.charCodeAt(i);
        var o = new Image(); o.onload = function () { swiatlo = { w: t, o: o }; przygotuj(); odswiez(); }; o.src = d.podloga;
      };
      document.head.appendChild(s);
    }

    /* Kamera krąży wokół środka biura i sama dobiera odległość, żeby cały model mieścił się w kadrze */
    function macierz() {
      var a = szer / wys, f = 1 / Math.tan(13 * RAD), th = kam.obrot * RAD, el = kam.pochyl * RAD, sx = 0, sy = 0, d = 60, wyn, i;
      var cx = SRODEK[0], cy = SRODEK[1], ce = Math.cos(el), se = Math.sin(el), ct = Math.cos(th), st = Math.sin(th);
      var margX = zd.margines ? zd.margines() : [0, 0, 0, 0], px = 1 - (margX[1] + margX[3]) / szer, py = 1 - (margX[0] + margX[2]) / wys;
      for (i = 0; i < 7; i++) {
        var r = [-st, ct, 0], g = [-ct * se, -st * se, ce], v = [ct * ce, st * ce, se], e = [cx + v[0] * d, cy + v[1] * d, v[2] * d + .4];
        var widok = new Float32Array([r[0], g[0], v[0], 0, r[1], g[1], v[1], 0, r[2], g[2], v[2], 0, -(r[0] * e[0] + r[1] * e[1] + r[2] * e[2]), -(g[0] * e[0] + g[1] * e[1] + g[2] * e[2]), -(v[0] * e[0] + v[1] * e[1] + v[2] * e[2]), 1]);
        var n = 1, dal = 200, rz = new Float32Array([f / a, 0, 0, 0, 0, f, 0, 0, sx, sy, (dal + n) / (n - dal), -1, 0, 0, 2 * dal * n / (n - dal), 0]);
        wyn = mnoz(rz, widok); if (i === 6) break;
        var x0 = 9, x1 = -9, y0 = 9, y1 = -9;
        brzeg.forEach(function (q) { var t = punkt(wyn, q[0], q[1], q[2]); x0 = Math.min(x0, t[0]); x1 = Math.max(x1, t[0]); y0 = Math.min(y0, t[1]); y1 = Math.max(y1, t[1]); });
        // przesunięcie kadru: środek modelu w środku wolnego pola (marginesy: góra, prawo, dół, lewo)
        sx += (x0 + x1) / 2 - (margX[3] - margX[1]) / szer; sy += (y0 + y1) / 2 - (margX[2] - margX[0]) / wys;
        d *= Math.max((x1 - x0) / 2 / px, (y1 - y0) / 2 / py) * 1.02; if (i === 5) d /= kam.blisko;
      }
      for (i = 0; i < 4; i++) { wyn[i * 4] += kam.px * wyn[i * 4 + 3]; wyn[i * 4 + 1] += kam.py * wyn[i * 4 + 3]; }
      return wyn;
    }
    function domyslny() { return szer / wys < .85 ? [-76, 64, 1] : [-20, 54, 1]; } // obrót, pochylenie, zbliżenie; w pionowym oknie dłuższy bok biura idzie w głąb

    function atrybuty(b, krok, trzeci) {
      gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, krok, 0); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 4, gl.UNSIGNED_BYTE, true, krok, 12);
      if (trzeci) { gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 4, gl.UNSIGNED_BYTE, true, krok, 16); } else gl.disableVertexAttribArray(2);
    }
    function prosty(b, x, y, z, kat, skala) { atrybuty(b.b, 16); gl.uniform1f(P2.u.u_s, skala || 1); gl.uniform4f(P2.u.u_t, x, y, z, kat || 0); gl.drawArrays(gl.TRIANGLES, 0, b.n); }

    function klatka(t) {
      zaplanowane = false; if (!widac) return;
      var dt = Math.min(60, t - ostatnio || 16), dalej = false, k = bezRuchu.matches ? 1 : 1 - Math.pow(.992, dt); ostatnio = t;
      function zbliz(o, n, c, m) { if (Math.abs(o[n] - c) < m) o[n] = c; else { o[n] += (c - o[n]) * k; dalej = true; } }
      zbliz(akt, 's', 1, .01); zbliz(akt, 'bs', 0, .01); zbliz(naj, 's', naj.cel, .01);
      if (poz && cel) { zbliz(poz, 'x', cel.x, .01); zbliz(poz, 'y', cel.y, .01); zbliz(poz, 'z', cel.z, .01); }
      if (animacja) { var p = Math.min(1, (t - animacja.t0) / animacja.ms), q = 1 - Math.pow(1 - p, 3); kam.obrot = animacja.a[0] + (animacja.b[0] - animacja.a[0]) * q; kam.pochyl = animacja.a[1] + (animacja.b[1] - animacja.a[1]) * q; kam.blisko = animacja.a[2] + (animacja.b[2] - animacja.a[2]) * q; kam.px = animacja.a[3] * (1 - q); kam.py = animacja.a[4] * (1 - q); if (p >= 1) animacja = null; else dalej = true; }

      var dpr = Math.min(2, window.devicePixelRatio || 1), W = Math.round(szer * dpr), He = Math.round(wys * dpr);
      if (plotno.width !== W || plotno.height !== He) { plotno.width = W; plotno.height = He; }
      gl.viewport(0, 0, W, He); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); m = macierz();

      gl.useProgram(P1.p); gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.disable(gl.BLEND); atrybuty(B.model, 20, true); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, B.ind);
      gl.uniformMatrix4fv(P1.u.u_m, false, m); gl.uniform4f(P1.u.u_akt, akt.p, akt.s * .62, akt.bp, akt.bs * .62); gl.uniform2f(P1.u.u_naj, naj.p, naj.s * .45);
      gl.uniform4f(P1.u.u_z, ZAKRES[0], ZAKRES[1], 1 / (ZAKRES[2] - ZAKRES[0]), 1 / (ZAKRES[3] - ZAKRES[1])); gl.bindTexture(gl.TEXTURE_2D, B.tek); gl.uniform1i(P1.u.u_l, 0);
      gl.drawElements(gl.TRIANGLES, B.n, gl.UNSIGNED_SHORT, 0);

      gl.useProgram(P2.p); gl.uniformMatrix4fv(P2.u.u_m, false, m); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false);
      var sk = szer < 500 ? 1.7 : 1; // na małej mapie znacznik musi być większy, żeby go było widać
      if (poz) { gl.blendFunc(gl.DST_ALPHA, gl.ONE_MINUS_SRC_ALPHA); prosty(B.stozek, poz.x, poz.y, .03, yaw * RAD, szer < 500 ? 1.25 : 1); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); } // tylko na modelu, nie w pustce za ścianą
      prosty(B.postoje, 0, 0, 0); prosty(B.szklo, 0, 0, 0);
      if (poz) { gl.disable(gl.DEPTH_TEST); prosty(B.cien, poz.x, poz.y, .04 + poz.z, 0, sk); gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.clear(gl.DEPTH_BUFFER_BIT); prosty(B.znacznik, poz.x, poz.y, .62 + .53 * sk + poz.z * .4, yaw * RAD, sk); }
      if (zd.klatka) zd.klatka();
      if (dalej) odswiez();
    }
    function odswiez() { if (!zaplanowane && widac) { zaplanowane = true; requestAnimationFrame(klatka); } }

    /* ---------- Wskazywanie i obracanie ---------- */
    function naPodloge(px, py) { // punkt podłogi pod kursorem
      var x = px / szer * 2 - 1, y = 1 - py / wys * 2;
      // rozwiązanie układu dla z = 0: (m0-x*m3)X + (m4-x*m7)Y = x*m15-m12 itd.
      var a = m[0] - x * m[3], b = m[4] - x * m[7], c = x * m[15] - m[12], d = m[1] - y * m[3], e = m[5] - y * m[7], f = y * m[15] - m[13], w = a * e - b * d;
      return Math.abs(w) < 1e-9 ? null : [(c * e - b * f) / w, (a * f - c * d) / w];
    }
    function rzut(x, y, z) { var p = punkt(m, x, y, z); return [(p[0] + 1) / 2 * szer, (1 - p[1]) / 2 * wys]; }
    function pod(px, py) {
      var blisko = null, r = 15;
      D.sceny.forEach(function (s) { var p = rzut(s.x, s.y, s.z || 0), d = Math.hypot(p[0] - px, p[1] - py); if (d < r) { r = d; blisko = s; } });
      if (blisko) return { pokoj: blisko.pokoj, scena: blisko };
      var q = naPodloge(px, py); if (!q) return null;
      var o = D.plan.obrysy.filter(function (o) { return wWielokacie(o.p, q[0], q[1]); })[0]; if (!o) return null;
      var naj = null; r = 99; D.sceny.forEach(function (s) { if (s.pokoj !== o.pokoj) return; var d = Math.hypot(s.x - q[0], s.y - q[1]); if (d < r) { r = d; naj = s; } });
      return { pokoj: o.pokoj, scena: naj };
    }
    function najedz(id) { var n = id == null ? -9 : mod.nr[id]; if (n !== -9) naj.p = n; naj.cel = n === -9 ? 0 : 1; odswiez(); if (zd.najedz) zd.najedz(id); }

    var wsk = {}, ile = 0, ruch = 0, rozstaw = 0;
    function gdzie(e) { var r = plotno.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; }
    plotno.addEventListener('pointerdown', function (e) { try { plotno.setPointerCapture(e.pointerId); } catch (x) { } if (!wsk[e.pointerId]) ile++; wsk[e.pointerId] = gdzie(e); ruch = ile > 1 ? 99 : 0; rozstaw = 0; animacja = null; });
    plotno.addEventListener('pointermove', function (e) {
      var p = gdzie(e), s = wsk[e.pointerId];
      if (!s) { if (e.pointerType === 'mouse') { var c = pod(p[0], p[1]); plotno.style.cursor = c ? 'pointer' : 'grab'; najedz(c ? c.pokoj : null); } return; }
      var dx = p[0] - s[0], dy = p[1] - s[1]; wsk[e.pointerId] = p; ruch += Math.abs(dx) + Math.abs(dy);
      if (ile === 2) { var w = Object.keys(wsk).map(function (k) { return wsk[k]; }), r = Math.hypot(w[0][0] - w[1][0], w[0][1] - w[1][1]); if (rozstaw) { powieksz(r / rozstaw, (w[0][0] + w[1][0]) / 2, (w[0][1] + w[1][1]) / 2); przesun(dx / 2, dy / 2); } rozstaw = r; return; }
      if (ruch < 6) return;
      plotno.style.cursor = 'grabbing'; if (e.shiftKey) { przesun(dx, dy); return; }
      kam.obrot -= dx * 220 / Math.max(320, szer); kam.pochyl = Math.max(28, Math.min(86, kam.pochyl + dy * 150 / Math.max(260, wys))); odswiez();
    });
    function puszczone(e) { if (!wsk[e.pointerId]) return; var p = gdzie(e), klik = e.type === 'pointerup' && ruch < 6; delete wsk[e.pointerId]; ile--; rozstaw = 0; plotno.style.cursor = ''; if (klik) { var c = pod(p[0], p[1]); if (c) zd.wybierz(c.scena.id); } }
    plotno.addEventListener('pointerup', puszczone); plotno.addEventListener('pointercancel', puszczone);
    plotno.addEventListener('pointerleave', function () { najedz(null); });
    /* Przybliżanie w stronę kursora (albo środka dwóch palców); przesunąć można tylko tyle, żeby model nie uciekł z kadru */
    function przesun(dx, dy) {
      var g = Math.max(0, kam.blisko - 1) * .95;
      kam.px = Math.max(-g, Math.min(g, kam.px + dx * 2 / szer)); kam.py = Math.max(-g, Math.min(g, kam.py - dy * 2 / wys)); odswiez();
    }
    function powieksz(r, x, y) {
      var b = Math.max(.8, Math.min(3.5, kam.blisko * r)), q = b / kam.blisko; animacja = null; kam.blisko = b;
      var dx = x === undefined ? 0 : x - szer / 2, dy = y === undefined ? 0 : y - wys / 2, sx = kam.px * szer / 2, sy = -kam.py * wys / 2;
      przesun((sx - dx) * (q - 1), (sy - dy) * (q - 1));
    }
    plotno.addEventListener('wheel', function (e) { if (!zd.kolko || !zd.kolko()) return; e.preventDefault(); var p = gdzie(e); powieksz(Math.exp(-e.deltaY * .0012), p[0], p[1]); }, { passive: false });

    return {
      pokaz: function (tak) { widac = tak; if (tak) { wczytajSwiatlo(); this.rozmiar(); } },
      rozmiar: function () { szer = plotno.clientWidth; wys = plotno.clientHeight; if (!szer || !wys) return; if (kam.obrot === null) { kam.obrot = domyslny()[0]; kam.pochyl = domyslny()[1]; } odswiez(); },
      polozenie: function (s, nowyYaw) {
        var n = mod.nr[s.pokoj]; if (n !== akt.p) { akt.bp = akt.p; akt.bs = akt.s; akt.p = n; akt.s = 0; }
        cel = { x: s.x, y: s.y, z: s.z || 0 }; if (!poz || !widac) poz = { x: s.x, y: s.y, z: s.z || 0 }; yaw = nowyYaw; odswiez();
      },
      kierunek: function (y) { yaw = y; odswiez(); },
      /* Płynny powrót do kadru domyślnego; "zamach" zaczyna z innej strony, dla efektu przy otwieraniu dużego widoku */
      kadr: function (zamach) {
        var c = domyslny(), a = zamach ? [c[0] - zamach, 70, .82, 0, 0] : [kam.obrot, kam.pochyl, kam.blisko, kam.px, kam.py];
        a[0] = c[0] + ((a[0] - c[0] + 540) % 360 + 360) % 360 - 180; if (bezRuchu.matches) { kam.obrot = c[0]; kam.pochyl = c[1]; kam.blisko = 1; kam.px = kam.py = 0; } else animacja = { a: a, b: c, t0: performance.now(), ms: zamach ? 1100 : 450 }; odswiez();
      },
      obroc: function (o, p) { animacja = null; kam.obrot += o; kam.pochyl = Math.max(28, Math.min(86, kam.pochyl + p)); odswiez(); },
      powieksz: function (r) { powieksz(r); }, najedz: najedz, rzut: rzut
    };
  }
  Mapa3D.model = zbudujModel; Mapa3D.zakres = ZAKRES;
  window.Mapa3D = Mapa3D;
})();
