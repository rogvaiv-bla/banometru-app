"use strict";
// Culorile magazinelor: cele cunoscute o au pe a siglei, celelalte primesc una automat, iar oricare se poate schimba.
const PALETA = { turcoaz: "Turcoaz", maro: "Maro", roz: "Roz", mov: "Mov", visiniu: "Vișiniu", lime: "Verde deschis", bleumarin: "Bleumarin",
  albastru: "Albastru", verde: "Verde", rosu: "Roșu", portocaliu: "Portocaliu", galben: "Galben", gri: "Gri" };
const GRI = "var(--text2)", dinPaleta = c => c === "gri" ? GRI : `var(--c-${c})`;
const CULORI = Object.keys(PALETA).filter(c => c !== "gri").map(dinPaleta);
const nuante = cu => CULORI.map(c => `color-mix(in oklab, ${c} 62%, ${cu})`);
// Pe rând: cele care nu seamănă cu siglele, apoi toate culorile mai deschise, apoi mai închise.
const AUTOMATE = [CULORI.slice(0, 6), nuante("white"), nuante("black")];
const CATE_MARI = 7;  // câte magazine au bara lor în grafic; restul sunt „Alte magazine”

/** Magazinele, de la cel cu cei mai mulți bani. */
const dupaSuma = produse => [...dupa(produse, p => p.magazin)].map(([m, r]) => [m, r, suma(r)]).sort((a, b) => b[2] - a[2]);

/** Culoarea pornește de la nume, ca să rămână aceeași când apar magazine noi. Dacă e luată, cel cu mai mulți bani o păstrează. */
function culoriAutomate(magazine, alese) {
  const luate = new Set(Object.values(alese)), ale = {};
  for (const m of magazine) {
    if (Object.hasOwn(alese, m)) continue;
    const start = [...m].reduce((h, c) => (h * 31 + c.codePointAt(0)) % 9973, 7);
    const libera = AUTOMATE.flatMap(t => t.map((_, i) => t[(start + i) % t.length])).find(c => !luate.has(c));
    luate.add(ale[m] = libera ?? AUTOMATE.flat()[start % AUTOMATE.flat().length]);  // peste 30 de magazine noi, nuanțele se repetă
  }
  return ale;
}
let culorile = {};  // magazin -> culoarea CSS, aleasă sau automată; refăcut la fiecare încărcare
function asazaCulorile() {
  const alese = Object.fromEntries(Object.entries(date.culori ?? {}).filter(([, c]) => Object.hasOwn(PALETA, c)).map(([m, c]) => [m, dinPaleta(c)]));
  culorile = { ...culoriAutomate(dupaSuma(date.produse).map(([m]) => m).filter(m => !MAGAZINE.includes(m)), alese), ...alese };
}
const culoare = m => Object.hasOwn(culorile, m) ? culorile[m] : MAGAZINE.includes(m) ? `var(--${m})` : GRI;
/** Cele care au bara lor în grafic. Cele puse pe gri intră la „Alte magazine”; unul singur rămas nu se mai grupează. */
function magazineMari(produse) {
  const toate = dupaSuma(produse), mari = toate.filter(([m]) => culoare(m) !== GRI).slice(0, CATE_MARI);
  return toate.length - mari.length > 1 ? mari.map(([m]) => m) : toate.map(([m]) => m);
}

function culoriMagazine() {
  const fereastra = $("fixa"), inchide = () => fereastra.close();
  const numele = m => date.culori[m] ? PALETA[date.culori[m]] : "Automată";
  const lista = () => fereastra.replaceChildren(antet(titluFereastra("fixa-titlu", "Culorile magazinelor"), inchide),
    el("p", { class: "nota" }, "Apasă pe un magazin ca să îi schimbi culoarea. Cele puse pe gri apar în grafic la „Alte magazine”."),
    listaDe(dupaSuma(date.produse).map(([m]) => ({ titlu: m, culoare: culoare(m), val: el("span", { class: "nota" }, numele(m)), apasa: () => alege(m) }))));
  function alege(m) {
    const mesaj = el("p", { role: "alert" });
    const buton = (cheie, text, fond) => leg([el("i", { style: `background:${fond}` }), text], async () => {
      grila.inert = true;
      try {
        await sursa.puneCuloare(m, cheie);
        date.culori[m] = cheie;
        asazaCulorile();
        deseneaza();
        lista();
      } catch (e) {
        noteaza("eroare", `culoare: ${e.message}`);
        mesaj.textContent = e.message;
        grila.inert = false;
      }
    }, { "aria-pressed": String((date.culori[m] ?? null) === cheie) });
    const grila = el("div", { class: "paleta" }, buton(null, "Automată", "conic-gradient(var(--c-turcoaz), var(--c-mov), var(--c-roz), var(--c-turcoaz))"),
      ...Object.entries(PALETA).map(([c, text]) => buton(c, text, dinPaleta(c))));
    fereastra.replaceChildren(antet(titluFereastra("fixa-titlu", m), inchide, lista), grila, mesaj);
  }
  lista();
  fereastra.showModal();
}
