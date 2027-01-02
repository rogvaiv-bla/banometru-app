"use strict";
const $ = id => document.getElementById(id);
const MAGAZINE = ["Lidl", "Leclerc", "Auchan", "IKEA", "Truffaut", "Decathlon", "Amazon"];  // au culoarea siglei lor; magazinele noi apar singure, din bonuri
const FILTRE = ["de", "pana", "magazin", "categorie"];
// Butonul „Adaugă” face ce trebuie paginii deschise; scan.js, fixe.js și masina.js își pun aici acțiunea.
const laAdaugare = {}, paginaDeschisa = () => document.body.dataset.pagina ?? "raport";
const noteaza = (fel, mesaj) => sursa.noteaza?.(fel, mesaj);  // doar online; pe Mac există bonuri.log
const eroare = e => { noteaza("eroare", `${e.stack ?? e} [${navigator.userAgent}]`); $("mesaje").textContent = `Eroare în pagină, trimite-o la verificat: ${e}`; };
// Extensiile din browser își aruncă erorile tot aici. Ale noastre au mereu fișierul (la „error”) sau sunt Error (la promisiuni).
const alNostru = urma => ["/tema.js", "/config.js", "/culori.js", "/raport.js", "/date.js", "/scan.js", "/categorii.js", "/preturi.js", "/fixe.js", "/masina.js", "/calendar.js"].some(f => urma.includes(location.origin + f));
addEventListener("error", e => { if (alNostru(e.filename ?? "")) eroare(`${e.message} (linia ${e.lineno})`); });
addEventListener("unhandledrejection", e => {
  if (e.reason instanceof Error && (!e.reason.stack || alNostru(e.reason.stack))) eroare(e.reason);
});
let date = { produse: [], de_verificat: [], mesaje: [], necitite: [] }, incarcat = false;

// Numele vin de pe bonuri: intră în pagină doar ca text, niciodată ca HTML.
function el(tag, atribute = {}, ...copii) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(atribute)) k === "style" ? e.style.cssText = v : e.setAttribute(k, v);
  e.append(...copii);
  return e;
}
function icon(nume) {
  const [svg, use] = ["svg", "use"].map(n => document.createElementNS("http://www.w3.org/2000/svg", n));
  svg.setAttribute("class", "ic");
  svg.setAttribute("aria-hidden", "true");
  use.setAttribute("href", `#i-${nume}`);
  svg.append(use);
  return svg;
}
const euro = c => (c / 100).toLocaleString("ro-RO", { style: "currency", currency: "EUR", currencyDisplay: "narrowSymbol" });
const procent = x => x.toLocaleString("ro-RO", { style: "percent", maximumFractionDigits: 1 });
const luna = l => new Date(l + "-15").toLocaleDateString("ro-RO", { month: "long", year: "numeric" });
const suma = randuri => randuri.reduce((s, p) => s + p.final, 0);
const dupa = (randuri, cheie) => Map.groupBy(randuri, cheie);

const magazineNoi = () => [...new Set(date.produse.map(p => p.magazin))].filter(m => !MAGAZINE.includes(m));

function tabel(antet, randuri, numerice) {
  const clasa = i => numerice.includes(i) ? { class: "n" } : {};
  return el("div", { class: "derulare" }, el("table", {},
    el("thead", {}, el("tr", {}, ...antet.map((t, i) => el("th", { scope: "col", ...clasa(i) }, t)))),
    el("tbody", {}, ...randuri.map(r => el("tr", {}, ...r.map((c, i) =>
      c instanceof Element && c.tagName === "TD" ? c : el("td", clasa(i), c)))))));
}
function leg(continut, actiune, atribute = { class: "leg" }) {
  const b = el("button", { type: "button", ...atribute }, ...[continut].flat());
  b.addEventListener("click", actiune);
  return b;
}
/** Câmpul de text, cu un X la capăt care îl golește. */
function cuX(input) {
  input.placeholder ||= " ";  // X-ul se ascunde din CSS cât timp se vede textul ajutător, deci câmpul e gol
  return el("span", { class: "scris" }, input, leg(icon("inchide"), () => {
    input.value = "";
    input.dispatchEvent(new Event("input", { bubbles: true }));
    input.focus();
  }, { "aria-label": "Golește câmpul", tabindex: "-1" }));
}
const ziua = d => new Date(d + "T12:00").toLocaleDateString("ro-RO", { day: "numeric", month: "long", year: "numeric" });
const redus = randuri => randuri.reduce((s, p) => s + p.reducere, 0);
/** „1 bon”, „5 bonuri”, „30 de bonuri” */
const nr = (n, unul, multe) => n === 1 ? `1 ${unul}` : `${n} ${n === 0 || (n % 100 > 0 && n % 100 < 20) ? "" : "de "}${multe}`;
/** Fără an, dacă e anul acesta. */
const zi = d => d.startsWith(`${new Date().getFullYear()}-`) ? ziua(d).replace(/\s\d{4}$/, "") : ziua(d);
const acteNr = randuri => [[randuri.filter(p => !p.factura && !p.fara_bon), "bon", "bonuri"], [randuri.filter(p => p.factura), "factură", "facturi"], [randuri.filter(p => p.fara_bon), "plată fără bon", "plăți fără bon"]]
  .map(([r, unul, multe]) => [nrBonuri(r), unul, multe]).filter(([n]) => n).map(x => nr(...x)).join(", ") || "retur";

/** Un rând de listă: titlu și detalii la stânga, sumă la dreapta. parte: cât din lățime are bara, de la 0 la 1. */
function randLista({ titlu, sub, val, subVal, culoare, parte, apasa }) {
  const mic = x => x ? [el("small", {}, ...[x].flat())] : [];
  const copii = [...(culoare ? [el("i", { style: `background:${culoare}` })] : []), el("span", {}, titlu, ...mic(sub)), el("b", {}, val, ...mic(subVal)),
    ...(parte === undefined ? [] : [el("i", { class: "parte neutru", style: `width:${Math.max(0, parte) * 100}%` })])];
  return apasa ? leg(copii, apasa, { class: "rand" }) : el("div", { class: "rand" }, ...copii);
}
/** Primele rânduri, apoi „Arată toate”. */
function listaDe(randuri, cate = Infinity) {
  const ul = el("ul", { class: "lista" }, ...randuri.map(r => el("li", {}, randLista(r))));
  if (randuri.length <= cate + 2) return ul;
  [...ul.children].slice(cate).forEach(l => { l.hidden = true; });
  const toate = leg(`Arată toate (${randuri.length})`, () => { [...ul.children].forEach(l => { l.hidden = false; }); toate.remove(); }, { class: "mai-mult" });
  return el("div", {}, ul, toate);
}
/** Butoane pe un rând, fiecare cu suma lui; aleg ce arată pagina. Rândul se reface la fiecare apăsare, dar rămâne derulat unde era. */
function felii(lista, nr = 0) {  // nr: al câtelea rând de felii din pagină
  const rand = el("div", { class: "felii" }, ...lista.map(f => leg([el("span", {}, ...(f.culoare ? [el("i", { style: `background:${f.culoare}` })] : []), f.text), el("b", {}, euro(f.suma))], f.apasa, { "aria-pressed": String(f.ales) })));
  const vechi = document.querySelectorAll(`#${paginaDeschisa()} .felii`)[nr], derulat = vechi?.scrollLeft ?? 0, focus = vechi?.contains(document.activeElement);
  requestAnimationFrame(() => {
    rand.scrollLeft = derulat;
    if (focus) rand.querySelector("[aria-pressed=true]")?.focus();
  });
  return rand;
}
// Titlul ia focusul la deschidere, altfel îl primește butonul de închidere.
const titluFereastra = (id, text) => el("h2", { id, tabindex: "-1", autofocus: "" }, text);
const antet = (h2, inchide, inapoi) => el("header", {}, ...(inapoi ? [leg(icon("inapoi"), inapoi, { class: "rotund", "aria-label": "Înapoi" })] : []), h2,
  leg(icon("inchide"), inchide, { class: "rotund", "aria-label": "Închide" }));
const nrBonuri = randuri => new Set(randuri.filter(p => p.tip_bon === "vanzare").map(p => p.bon_id)).size;
const acte = randuri => randuri.some(p => p.fara_bon) ? "Bonuri, facturi și plăți" : randuri.some(p => p.factura) ? "Bonuri și facturi" : "Bonuri";
const cantitate = randuri => ["buc", "kg"].map(u => [u, randuri.filter(p => p.unitate === u).reduce((s, p) => s + Number(p.cantitate), 0)])
  .filter(([, c]) => c).map(([u, c]) => `${c.toLocaleString("ro-RO", { maximumFractionDigits: 3 })} ${u}`).join(" + ") || "0";

// Fereastra de detalii: aceeași vedere pentru categorie, lună, magazin, produs sau bon.
// Istoricul ține funcții, nu rezultate, ca „Înapoi” să arate numele schimbate între timp.
const istoric = [];
function deschide(vedere) {
  if (!$("detalii").open) istoric.length = 0;
  istoric.push(vedere);
  arataDetalii();
}
const detalii = (titlu, randuri) => deschide(() => ({ titlu, randuri }));
/** toate: ajuns din căutare, care nu ține cont de filtre */
function detaliiProdus(nume, toate) {
  const bon = date.produse.find(p => p.nume_clar === nume).nume_bon;
  deschide(() => {
    const produs = date.produse.find(p => p.nume_bon === bon).nume_clar;
    const ale = date.produse.filter(p => p.nume_clar === produs), vizibile = toate || ale.every(scos) ? ale : filtrate(false).filter(p => p.nume_clar === produs);
    return { titlu: produs, produs, toate, randuri: vizibile };
  });
}
const detaliiBon = (p, toate) => deschide(() => ({ toate, titlu: `${p.fara_bon ? "Plată" : p.factura ? "Factură" : "Bon"} ${p.magazin}, ${ziua(p.data)}${p.ora ? ", " + p.ora.slice(0, 5) : ""}`, scurt: p.fara_bon ? "Plată fără bon" : p.tip_bon === "retur" ? "Retur" : p.factura ? "Factură" : "Bon", bon: p.bon_id, scanat: p.scanat,
  randuri: date.produse.filter(x => x.bon_id === p.bon_id) }));
function modificare(bon, scanat, ce) {
  // cele de pe Mac s-ar rescrie la următoarea trimitere
  if (!scanat) return [el("p", { class: "nota" }, "Bon trimis de pe Mac: sumele lui nu se modifică aici. Numele și categoria se schimbă din produs.")];
  const stare = el("p", { role: "alert" }), buton = leg(`Modifică ${ce}`, async () => {
    buton.disabled = true;
    try { await modificaBon(bon); } catch (e) {
      noteaza("eroare", `modificare: ${e.message}`);
      stare.textContent = e.message;
    }
    buton.disabled = false;
  }, {});
  return [buton, stare];
}
const stergere = (bon, titlu, total, ce) => cuIntrebare(`Șterge ${ce}`, `Ștergi „${titlu}”, ${euro(total)}? Dispare din toate sumele.`,
  () => sursa.sterge(bon), "șters", `${titlu}, ${euro(total)}`);
const scos = p => p.categorie === SCOS;
function scoatere(produs) {
  const ale = date.produse.filter(p => p.nume_clar === produs), cat = euro(suma(ale));
  if (ale.every(scos)) return [el("p", { class: "nota" }, "Nu se numără în statistică. Ca să-l pui la loc, alege altă categorie la „Schimbă numele sau categoria”.")];
  return cuIntrebare("Scoate produsul din statistică", `Scoți „${produs}” din statistică? Se scad toate cumpărările lui (${ale.length}, în total ${cat}) și nu se va număra nici pe bonurile viitoare. Dacă doar un bon nu e al tău, șterge bonul, nu produsul.`,
    () => sursa.corecteaza(Object.fromEntries(ale.map(p => [p.nume_bon, { nume_clar: produs, categorie: SCOS }]))), "scos", `${produs}, ${cat}`);
}
function cuIntrebare(text, intrebare, face, fel, ce) {
  const stare = el("p", { role: "alert" }), buton = leg(text, async () => {
    if (!confirm(intrebare)) return;
    buton.disabled = true;
    try {
      await face();
      noteaza(fel, ce);
      $("detalii").close();
      await incarca(`${fel[0].toUpperCase()}${fel.slice(1)}: ${ce}.`);
    } catch (e) {
      noteaza("eroare", `${text}: ${e.message}`);
      stare.textContent = e.message;
    }
    buton.disabled = false;
  }, { class: "pericol" });
  return [buton, stare];
}

function corectare(produs) {
  const campuri = [...dupa(date.produse.filter(p => p.nume_clar === produs), p => p.nume_bon)].map(([bon, [p]]) => {
    const alege = alegeCategoria(p.categorie), categorie = alege.querySelector("select");
    return { bon, alege, veche: p.categorie, nume: el("input", { value: produs, maxlength: "120", autocomplete: "off" }), categorie };
  });
  const eroareNume = el("p", { role: "alert" }), salveaza = el("button", {}, "Salvează");
  const formular = el("form", {}, ...campuri.flatMap(c => [el("label", {}, `Pe bon: ${c.bon}`, cuX(c.nume)), c.alege]),
    el("p", { class: "nota" }, "Se aplică și bonurilor viitoare. Lasă numele gol ca să revii la cel de pe bon. Produsele cu același nume se adună împreună."),
    salveaza, eroareNume);
  formular.addEventListener("submit", async e => {
    e.preventDefault();
    if (!categoriiGata(formular)) return;
    const noi = Object.fromEntries(campuri.filter(c => c.nume.value.trim() !== produs || c.categorie.value !== c.veche)
      .map(c => [c.bon, { nume_clar: c.nume.value, categorie: c.categorie.value }]));
    if (!Object.keys(noi).length) return arataDetalii();
    salveaza.disabled = true;
    try {
      const corectate = await sursa.corecteaza(noi);
      date.produse.forEach(p => {
        const c = corectate[p.nume_bon];
        if (c) [p.nume_clar, p.categorie] = [cuMajuscula(c.nume_clar), c.categorie];
      });
      filtreCategorii();
      deseneaza();
      if ($("detalii").open) arataDetalii();
    } catch (e) {
      noteaza("eroare", `corectare: ${e.message}`);
      eroareNume.textContent = e.message;
    }
    salveaza.disabled = false;
  });
  return el("details", {}, el("summary", {}, "Schimbă numele sau categoria"), formular);
}

/** Bonul, ca pe hârtie. semn: rândul lui din „De verificat”, cu totalul tipărit. */
const hartie = (randuri, total, toate, semn) => el("div", { class: "hartie" },
  el("div", { class: "h-cap" }, el("strong", {}, randuri[0].magazin), el("span", { class: "nota" }, ziua(randuri[0].data) + (randuri[0].ora ? `, ${randuri[0].ora.slice(0, 5)}` : ""))),
  el("div", { class: "h-lista" }, ...randuri.map(p => leg([el("span", {}, p.nume_clar + (scos(p) ? " (nu se numără)" : "")), el("span", {}, p.tip === "cupon" ? euro(p.final) : euro(p.brut)),
    ...(Number(p.cantitate) === 1 && p.unitate === "buc" ? [] : [el("small", { class: "lat" }, `${cantitate([p])} × ${euro(p.pret_unitar)}`)]),
    ...(p.reducere && p.tip !== "cupon" ? [el("small", {}, "reducere"), el("small", {}, euro(-p.reducere))] : [])], () => detaliiProdus(p.nume_clar, toate), { class: "h-rand" }))),
  el("div", { class: "h-total" }, el("span", {}, "Total"), el("span", {}, euro(semn?.total ?? total))),
  ...(semn ? [el("p", { class: "nota", style: "margin-top:8px" }, `De verificat: ${semn.de_verificat}.${semn.total === total ? "" : ` În raport se numără suma produselor, ${euro(total)}.`}`)] : []));

function arataDetalii() {
  const vedere = istoric.at(-1), { titlu, scurt, randuri, produs, bon, scanat, toate, reduceri } = vedere(), fereastra = $("detalii");
  const valoare = reduceri ? redus : suma, total = valoare(randuri);
  const grupe = cheie => [...dupa(randuri, cheie)].sort((a, b) => valoare(b[1]) - valoare(a[1]));
  const magazine = grupe(p => p.magazin), produse = grupe(p => p.nume_clar), unde = r => [...new Set(r.map(p => p.magazin))].join(", ");
  const bonuri = [...dupa(randuri, p => p.bon_id).values()].reverse();
  const h2 = titluFereastra("detalii-titlu", scurt ?? titlu);
  const parti = [];
  if (magazine.length > 1) {
    parti.push(el("h3", {}, "Pe magazine"), listaDe(magazine.map(([m, r]) => ({ titlu: m, culoare: culoare(m), sub: acteNr(r), val: euro(valoare(r)), subVal: total > 0 ? procent(valoare(r) / total) : "",
      apasa: () => deschide(() => {
        const v = vedere();
        return { ...v, titlu: `${v.titlu} · ${m}`, randuri: v.randuri.filter(p => p.magazin === m) };
      }) })), CATE_MARI));
  }
  if (bon) parti.push(hartie(randuri, total, toate, date.de_verificat.find(b => b.id === bon)));
  else if (reduceri) {
    parti.push(el("h3", {}, `Produse și cupoane (${produse.length})`), listaDe(produse.map(([n, r]) => ({ titlu: n + (r.every(p => p.tip === "cupon") ? " (cupon)" : ""),
      sub: unde(r) + (b => b ? ` · preț întreg ${euro(b)}` : "")(r.reduce((s, p) => s + p.brut, 0)), val: euro(redus(r)), apasa: () => detaliiProdus(n) })), 10));
  } else if (!produs) {
    parti.push(el("h3", {}, `Produse (${produse.length})`), listaDe(produse.map(([n, r]) => ({ titlu: n, sub: `${magazine.length > 1 ? `${unde(r)} · ` : ""}${cantitate(r)}${r.every(scos) ? " · nu se numără" : ""}`,
      val: euro(suma(r)), subVal: redus(r) ? `reducere ${euro(redus(r))}` : "", apasa: () => detaliiProdus(n, toate) })), 10));
  } else {
    parti.push(el("h3", {}, "Cumpărături"), listaDe(randuri.toReversed().map(p => ({ titlu: `${p.magazin}, ${zi(p.data)}`, sub: `${cantitate([p])} × ${euro(p.pret_unitar)} · pe bon: ${p.nume_bon}`,
      val: euro(p.final), subVal: p.reducere ? `reducere ${euro(p.reducere)}` : "", apasa: () => detaliiBon(p, toate) })), 15));
  }
  if (!produs && !bon && (reduceri || bonuri.length > 1)) {
    parti.push(el("h3", {}, `${acte(randuri)} (${bonuri.length})`), listaDe(bonuri.map(r => ({ titlu: magazine.length > 1 ? `${r[0].magazin}, ${zi(r[0].data)}` : zi(r[0].data),
      sub: [r[0].tip_bon === "retur" ? "retur" : "", r[0].factura ? "factură" : "", r[0].fara_bon ? "fără bon" : nr(new Set(r.map(p => p.nume_clar)).size, "produs", "produse")].filter(Boolean).join(" · "),
      val: euro(valoare(r)), apasa: () => detaliiBon(r[0], toate) })), 10));
  }
  fereastra.replaceChildren(antet(h2, () => fereastra.close(), istoric.length > 1 ? () => { istoric.pop(); arataDetalii(); } : null),
    ...(bon ? [] : [el("strong", { class: "suma" }, euro(total))]), ...(randuri.some(p => p.reducere < 0) && reduceri ? [el("p", { class: "nota" }, "Reducerea unui produs returnat se scade.")] : []),
    ...(produs ? [corectare(produs)] : []), ...parti,
    ...(produs ? [el("div", { class: "actiuni" }, ...scoatere(produs))] : []), ...(bon && sursa.modifica ? [el("div", { class: "actiuni" }, ...modificare(bon, scanat, randuri[0].fara_bon ? "plata" : "bonul"), ...stergere(bon, titlu, total, randuri[0].fara_bon ? "plata" : "bonul"))] : []));
  if (!fereastra.open) fereastra.showModal();
  fereastra.scrollTop = 0;
  h2.focus();
}

const cifra = (nume, v, mare) => el("div", mare ? { class: "mare" } : {}, el("span", {}, nume), el("strong", {}, v));
const lat = s => { s.classList.add("lat"); return s; };  // pe toată lățimea, pe ecran mare
const sectiune = (titlu, nota, ...copii) =>
  el("section", {}, el("h2", {}, titlu), ...(nota ? [el("p", { class: "nota" }, nota)] : []), ...copii);

function filtrate(cuCategorie = true, cuData = true) {
  const [de, pana, magazin, categorie] = FILTRE.map(f => $(f).value);
  return date.produse.filter(p => (!cuData || ((!de || p.data >= de) && (!pana || p.data <= pana)))
    && (!magazin || p.magazin === magazin) && (categorie === SCOS || !scos(p)) && (!cuCategorie || !categorie || p.categorie === categorie));
}

function luniIntre(produse) {
  const luni = [];
  let [an, l] = produse[0].data.split("-").map(Number);
  const ultima = produse.at(-1).data.slice(0, 7);
  for (let k = ""; k < ultima; l === 12 ? (an++, l = 1) : l++) luni.push(k = `${an}-${String(l).padStart(2, "0")}`);
  return luni;
}

function peLuni(produse, luni) {
  const toate = dupaSuma(produse), mari = magazineMari(produse), cate = toate.length - mari.length, ALTE = `Alte ${nr(cate, "magazin", "magazine")}`;
  const magazine = [...mari, ...(cate ? [ALTE] : [])], bara = m => mari.includes(m) ? m : ALTE;
  const peLuna = dupa(produse, p => p.data.slice(0, 7));
  const valori = luni.map(l => { const r = dupa(peLuna.get(l) ?? [], p => bara(p.magazin)); return magazine.map(m => suma(r.get(m) ?? [])); });
  const totaluri = valori.map(v => v.reduce((a, b) => a + b, 0));
  const maxim = Math.max(...valori.map(v => v.reduce((s, x) => s + Math.max(0, x), 0)), 1);  // cât se desenează: retururile nu au bară
  const balon = el("div", { class: "balon", "aria-hidden": "true", hidden: "" });
  const coloane = luni.map((l, i) => {
    const parti = magazine.map((m, j) => ({ m, suma: valori[i][j], bara: el("i", { style: `height:calc((100% - 82px) * ${Math.max(0, valori[i][j]) / maxim});background:${culoare(m)}` }) })).filter(x => x.suma);
    const coloana = leg([euro(totaluri[i]), ...parti.filter(x => x.suma > 0).map(x => x.bara), el("span", {}, luna(l).replace(" ", "\n"))],
      () => { ascunde(); detalii(luna(l), peLuna.get(l) ?? []); },
      { class: "coloana", "aria-label": [`${luna(l)}: ${euro(totaluri[i])}`, ...parti.map(x => `${x.m} ${euro(x.suma)}`)].join(", ") });
    const ascunde = () => { balon.hidden = true; coloana.classList.remove("peste"); };
    coloana.addEventListener("pointermove", e => {
      if (e.pointerType === "touch" || !parti.length) return;  // pe telefon, apăsarea deschide luna, cu aceleași sume
      // după înălțime, pe toată lățimea coloanei: și o bară de 2 px se poate nimeri
      const activ = parti.find(({ bara }) => { const r = bara.getBoundingClientRect(); return r.height && e.clientY >= r.top - 1 && e.clientY <= r.bottom + 1; });
      parti.forEach(x => x.bara.classList.toggle("activ", x === activ));
      coloana.classList.toggle("peste", Boolean(activ));
      balon.replaceChildren(el("strong", {}, `${luna(l)}: ${euro(totaluri[i])}`), ...parti.map(x => el("div", x === activ ? { class: "activ" } : {},
        el("i", { style: `background:${culoare(x.m)}` }), el("span", {}, x.m), el("span", {}, euro(x.suma)), el("span", {}, totaluri[i] > 0 ? procent(x.suma / totaluri[i]) : ""))));
      balon.hidden = false;
      const c = coloana.getBoundingClientRect(), b = balon.getBoundingClientRect();
      balon.style.left = `${Math.max(8, c.right + 8 + b.width > innerWidth ? c.left - 8 - b.width : c.right + 8)}px`;
      balon.style.top = `${Math.max(8, Math.min(e.clientY - b.height / 2, innerHeight - b.height - 8))}px`;
    });
    coloana.addEventListener("pointerleave", ascunde);
    return coloana;
  });
  const total = suma(produse), rand = (titlu, s, sub, apasa) => ({ titlu, culoare: culoare(titlu), sub, val: euro(s), subVal: total > 0 ? procent(s / total) : "", apasa });
  const randuri = lista => lista.map(([m, r, s]) => rand(m, s, acteNr(r), () => deschide(() => ({ titlu: m, randuri: filtrate().filter(p => p.magazin === m) }))));
  const alMari = toate.filter(([m]) => mari.includes(m)), altele = toate.filter(([m]) => !mari.includes(m));
  const scurta = listaDe([...randuri(alMari), ...(cate ? [rand(ALTE, altele.reduce((s, x) => s + x[2], 0), "Apasă ca să le vezi", () => {
    const intreaga = listaDe(randuri([...alMari, ...altele]));
    scurta.replaceWith(intreaga);
    intreaga.children[alMari.length].firstChild.focus();
  })] : [])]);
  const peMagazin = sectiune("Pe magazine", "", scurta, ...(sursa.puneCuloare ? [leg("Schimbă culorile", culoriMagazine, { class: "mai-mult" })] : []));
  if (luni.length === 1) return [lat(peMagazin)];
  return [sectiune("Pe luni", "Apasă pe o lună pentru detalii. Retururile sunt scăzute în luna lor.", el("div", { class: "coloane" }, ...coloane), balon,
    el("details", {}, el("summary", {}, "Vezi ca tabel"),
      tabel(["Magazin", ...luni.map(luna), "Total"], [...toate.map(([m, r, s]) => { const ale = dupa(r, p => p.data.slice(0, 7)); return [m, ...luni.map(l => ale.has(l) ? euro(suma(ale.get(l))) : "–"), euro(s)]; }),
        ["Total", ...totaluri.map(euro), euro(total)]], luni.map((_, i) => i + 1).concat(luni.length + 1)))), peMagazin];
}

function peCategorii(produse, luni) {
  const total = suma(produse);
  const categorii = [...dupa(produse, p => p.categorie)].map(([c, r]) => [c, r, suma(r)]).sort((a, b) => b[2] - a[2]);
  const maxim = Math.max(categorii[0][2], 1);
  // recalculat la fiecare afișare: un produs poate fi mutat între timp în altă categorie
  const deschideCategoria = (c, l) => deschide(() => ({ titlu: l ? `${c}, ${luna(l)}` : c,
    randuri: filtrate().filter(p => p.categorie === c && (!l || p.data.startsWith(l))) }));
  const peLuna = categorii.map(([, r]) => luni.map(l => suma(r.filter(p => p.data.startsWith(l)))));
  const varf = Math.max(...peLuna.flat(), 1);
  const evolutie = categorii.map(([c], i) => [leg(c, () => deschideCategoria(c)), ...peLuna[i].map((v, j) =>
    el("td", { class: "n", style: `background:color-mix(in srgb, var(--text) ${Math.max(0, v) / varf * 28}%, transparent)` }, v ? leg(euro(v), () => deschideCategoria(c, luni[j])) : "–"))]);
  return sectiune("Pe categorii", "", listaDe(categorii.map(([c, , s]) => ({ titlu: c, val: euro(s), subVal: total > 0 ? procent(s / total) : "", parte: s / maxim, apasa: () => deschideCategoria(c) })), 6),
    ...(luni.length > 1 ? [el("details", {}, el("summary", {}, "Compară lunile"), el("p", { class: "nota" }, "Cu cât fondul e mai închis, cu atât suma e mai mare. Și sumele se pot apăsa."),
      tabel(["Categorie", ...luni.map(luna)], evolutie, luni.map((_, i) => i + 1)))] : []));
}

let ordine = 1;  // topul produselor: 1 după sumă, 2 după câte ori
function top20(produse) {
  const grupe = [...dupa(produse.filter(p => p.tip === "produs" && !p.fara_bon), p => p.nume_clar)].map(([nume, r]) => [nume, suma(r), nrBonuri(r)]);
  const s = sectiune("Top 20 de produse", ""), arata = () => {
    const buton = (i, text) => leg(text, () => { ordine = i; arata(); }, { "aria-pressed": String(i === ordine) });
    s.replaceChildren(s.firstChild, el("div", { class: "comuta" }, buton(1, "Cei mai mulți bani"), buton(2, "Cel mai des")),
      listaDe([...grupe].sort((a, b) => b[ordine] - a[ordine] || b[1] - a[1]).slice(0, 20).map(([n, x, c]) =>
        ({ titlu: n, sub: nr(c, "cumpărare", "cumpărări"), val: euro(x), apasa: () => detaliiProdus(n) })), 6));
  };
  arata();
  return s;
}

function schimbari(produse) {
  const { randuri, neschimbate } = schimbariDePret(produse), cu = p => `${euro(p.pret_unitar)}${p.unitate === "kg" ? "/kg" : ""} (${zi(p.data)})`;
  const sigure = randuri.filter(r => !r.nesigur), scumpite = sigure.filter(r => r.diferenta > 0).length;
  return sectiune("Ce s-a scumpit și ce s-a ieftinit", `Mai scumpe: ${scumpite}. Mai ieftine: ${sigure.length - scumpite}. Același preț: ${neschimbate}.`,
    ...(randuri.length ? [listaDe([...sigure, ...randuri.filter(r => r.nesigur)].map(r => ({ titlu: r.ultima.nume_clar, sub: [`${r.ultima.magazin} · ${cu(r.prima)} → ${cu(r.ultima)}`, ...(r.nesigur ? [" · poate e alt produs"] : [])],
      val: el("span", { class: r.nesigur ? "" : r.diferenta > 0 ? "scump" : "ieftin" }, `${r.diferenta > 0 ? "▲ +" : "▼ −"}${euro(Math.abs(r.diferenta))}`), subVal: `${r.diferenta > 0 ? "+" : "−"}${procent(Math.abs(r.procente))}`,
      apasa: () => detaliiProdus(r.ultima.nume_clar) })), 6)] : []),
    el("p", { class: "nota", style: "margin-top:12px" }, "Prețul întreg la prima și la ultima cumpărare, în același magazin. Fructele, legumele și carnea fără greutate pe bon nu se compară."));
}

function comparatie(produse) {
  const grupe = comparaMagazine(produse);
  const noi = deGrupat(date.produse).filter(p => p.grup === null || p.grup === undefined).length, stare = el("p", { role: "status" });
  const cauta = leg("Caută produse la fel", async () => {
    cauta.disabled = true;
    try { await cautaLaFel(text => { stare.textContent = text; }); } catch (e) {
      noteaza("eroare", `perechi: ${e.message}`);
      stare.textContent = e.message;
    }
    cauta.disabled = false;
  }, {});
  return sectiune("Același produs în mai multe magazine", "Ultimul preț întreg din fiecare magazin, la kg, litru sau bucată.",
    grupe.length ? listaDe(grupe.map(g => ({ titlu: g.grup, sub: g.preturi.slice(1).map(p => el("span", { style: "display:block" }, `${p.magazin} ${euro(p.pret)}/${g.um} `, el("span", { class: "scump" }, `+${procent(p.pret / g.preturi[0].pret - 1)}`))),
      val: el("span", { class: "ieftin" }, `${euro(g.preturi[0].pret)}/${g.um}`), subVal: `${g.preturi[0].magazin}, cel mai ieftin`, apasa: () => detalii(g.grup, g.randuri) })), 6)
      : el("p", {}, comparaMagazine(date.produse.filter(p => !scos(p))).length ? "Niciunul pentru filtrele alese." : "Încă nu am găsit același produs în două magazine."),
    ...(sursa.salveaza ? [el("p", { class: "nota", style: "margin-top:12px" }, `Gemini caută perechile după nume. Produse încă neverificate: ${noi}.`), el("div", { class: "actiuni", style: "margin-top:12px" }, cauta, stare)] : []));
}

/** null dacă toate bonurile sunt în regulă. */
function deVerificat() {
  const lista = date.de_verificat, dubluri = posibileDubluri(date.produse);
  if (!lista.length && !dubluri.length) return null;
  return lat(sectiune("De verificat", "Lista nu ține cont de filtre.", listaDe([
    ...lista.map(b => ({ titlu: `${b.magazin}, ${zi(b.data)}`, sub: [b.de_verificat, b.fisier].filter(Boolean).join(" · "), val: euro(b.total), p: date.produse.find(p => p.bon_id === b.id) })).map(({ p, ...r }) => ({ ...r, ...(p && { apasa: () => detaliiBon(p) }) })),
    ...dubluri.map(([a, b]) => ({ titlu: `${a.magazin}, ${zi(a.data)}: poate același bon de două ori`,
      sub: [a, b].flatMap((x, i) => [...(i ? [" și "] : []), leg(`${euro(x.total)}, ${x.ora ?? "fără oră"}`, () => detaliiBon(x.produse[0]))]), val: "" }))])));
}

const sfarsitLuna = l => new Date(Date.UTC(Number(l.slice(0, 4)), Number(l.slice(5)), 0)).toISOString().slice(0, 10);
/** Lunile, fiecare cu suma ei; aleg perioada fără să mai umbli la date. */
function perioade() {
  const toate = filtrate(true, false), alege = (de, pana) => () => { $("de").value = de; $("pana").value = pana; deseneaza(); };
  const ales = (de, pana) => $("de").value === de && $("pana").value === pana;
  return felii([["Tot", "", "", toate], ...[...dupa(toate, p => p.data.slice(0, 7))].reverse().map(([l, r]) => [luna(l), `${l}-01`, sfarsitLuna(l), r])]
    .map(([text, de, pana, r]) => ({ text, suma: suma(r), ales: ales(de, pana), apasa: alege(de, pana) })));
}

function deseneaza() {
  const produse = filtrate(), raport = $("raport"), rezumat = perioade(), verificat = deVerificat();
  const active = [$("magazin").value, $("categorie").value, ($("de").value || $("pana").value) && !rezumat.querySelector("[aria-pressed=true]")].filter(Boolean).length;
  $("arata-filtre").classList.toggle("active", active > 0);
  $("arata-filtre").querySelector("span").textContent = active ? `Filtre: ${active}` : "Filtre";
  $("csv").disabled = !produse.length;
  if (!produse.length) {
    return raport.replaceChildren(...(date.produse.length ? [rezumat] : []), el("p", {},
      date.produse.length ? "Niciun produs pentru filtrele alese." : `Încă nu ai bonuri.${sursa.salveaza ? " Apasă „Adaugă” și fă o poză primului bon sau scrie doar suma." : ""}`), ...(verificat ? [verificat] : []));
  }
  const luni = luniIntre(filtrate(false));  // și lunile fără cumpărături din categoria aleasă
  const cuReducere = () => filtrate().filter(p => p.reducere);
  raport.replaceChildren(rezumat, el("div", { class: "cifre" },
    cifra(["Total cheltuit", $("magazin").value, $("categorie").value].filter(Boolean).join(" · "), leg(euro(suma(produse)), () => detalii("Tot ce e în selecție", produse)), true),
    ...(luni.length > 1 ? [cifra("Medie pe lună", euro(suma(produse) / luni.length))] : []),
    cifra("Bonuri", String(nrBonuri(produse.filter(p => !p.factura && !p.fara_bon)))),
    cifra("Facturi", String(nrBonuri(produse.filter(p => p.factura)))),
    ...(produse.some(p => p.fara_bon) ? [cifra("Fără bon", String(nrBonuri(produse.filter(p => p.fara_bon))))] : []),
    cifra("Reduceri primite", cuReducere().length ? leg(euro(redus(produse)), () => deschide(() => ({ titlu: "Reduceri primite", reduceri: true, randuri: cuReducere() }))) : euro(0))),
    ...(verificat ? [verificat] : []), ...peLuni(produse, luni), peCategorii(produse, luni), top20(produse), schimbari(produse), comparatie(produse),
    ...(verificat ? [] : [el("p", { class: "nota" }, "Toate bonurile sunt în regulă: sumele se potrivesc și nu pare să fie vreo dublură.")]));
  raport.querySelector(".coloane")?.scrollBy(1e6, 0);  // când nu încap toate lunile, se văd cele noi
}

function descarca(nume, tip, text) {
  const a = el("a", { href: URL.createObjectURL(new Blob([text], { type: tip })), download: nume });
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

function exporta() {
  const bani = c => (c / 100).toFixed(2).replace(".", ",");
  // apostroful oprește Excel să execute un nume care începe ca o formulă
  const text = t => `"${String(t ?? "").replace(/^[=+\-@\t\r]/, "'$&").replaceAll('"', '""')}"`;
  const randuri = filtrate().map(p => [p.data, p.ora ?? "", text(p.magazin), text(p.nume_bon), text(p.nume_clar), text(p.categorie),
    String(p.cantitate).replace(".", ","), p.unitate, bani(p.pret_unitar), bani(p.brut), bani(p.reducere), bani(p.final)].join(";"));
  const csv = ["data;ora;magazin;nume_bon;nume_clar;categorie;cantitate;unitate;pret_unitar;pret_intreg;reducere;pret_final", ...randuri].join("\r\n");
  descarca("cumparaturi.csv", "text/csv", "\ufeff" + csv);
}

function optiuni(select, valori, optiunile = valori.map(v => optiune(v))) {
  const ales = select.value;
  select.replaceChildren(select.options[0], ...optiunile);
  select.value = valori.includes(ales) ? ales : "";
}

function filtreCategorii() {
  const folosite = [...new Set(date.produse.map(p => p.categorie))];
  optiuni($("categorie"), folosite, grupeOptiuni(folosite));
}

async function incarca(mesaj = "") {
  try {
    date = await sursa.incarca();
    asazaCulorile();
    incarcat = true;
  } catch (e) {
    if (!incarcat) $("raport").replaceChildren();  // „Încarc.”
    if (!e.login) noteaza("eroare", `încărcare: ${e.message}`);
    $("mesaje").textContent = e.message;
    document.body.classList.toggle("nelogat", Boolean(e.login));
    return;
  }
  document.body.classList.remove("nelogat");
  iaCategorii(date.produse);
  date.produse.forEach(p => { p.nume_clar = cuMajuscula(p.nume_clar); });
  optiuni($("magazin"), dupaSuma(date.produse).map(([m]) => m).sort((a, b) => a.localeCompare(b, "ro")));
  filtreCategorii();
  const raman = [...date.mesaje, date.necitite.length ? `Fișiere încă necitite: ${date.necitite.length}. Rulează /bonuri în Claude Code.` : ""].filter(Boolean).join("\n");
  const text = $("mesaje").textContent = [mesaj, raman].filter(Boolean).join("\n");
  if (mesaj) setTimeout(() => { if ($("mesaje").textContent === text) $("mesaje").textContent = raman; }, 6000);  // o eroare apărută între timp rămâne
  deseneaza();
}

// În câmpurile de cifre rămân doar cifrele, virgula, punctul și minusul (la retururi), și la lipire: „1 234,50 €” -> „1234,50”.
document.addEventListener("input", e => {
  const c = e.target, curat = t => t.replaceAll("−", "-").replace(/[^\d.,-]/g, "");
  if (!c.matches("[inputmode]") || curat(c.value) === c.value) return;
  const cursor = curat(c.value.slice(0, c.selectionStart)).length;
  c.value = curat(c.value);
  c.setSelectionRange(cursor, cursor);
}, true);  // înaintea celorlalte, care socotesc deja cu valoarea curată
// Apăsarea în afara ferestrei o închide, dacă nu se pierde nimic: data-scris arată că s-a scris ceva sau că se citește un bon. Marginea ferestrei dă aceeași țintă, dar e tot înăuntru.
for (const f of document.querySelectorAll("dialog")) {
  f.addEventListener("input", e => { e.target.form?.setAttribute("data-scris", ""); });
  f.addEventListener("click", e => {
    const r = f.getBoundingClientRect();
    if (e.target !== f || (e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom)) return;
    if (!f.querySelector("[data-scris]")) f.close();
    else if (!matchMedia("(prefers-reduced-motion: reduce)").matches) f.animate({ translate: ["0", "0 -6px", "0"] }, 200);  // se vede că apăsarea a fost simțită
  });
}
// Tastatura iPhone-ului acoperă fereastra de jos: o ridic deasupra ei și aduc la vedere câmpul în care se scrie.
const vedere = window.visualViewport;
let tastatura = 0;
const laVedere = () => {
  const c = document.activeElement;
  if (tastatura > 100 && c.matches("dialog input")) c.scrollIntoView({ block: "center" });
};
function asazaFereastra() {
  const inainte = tastatura, marita = vedere.scale > 1.01;  // mărit cu degetele, nu e tastatura
  tastatura = marita ? 0 : innerHeight - vedere.height;
  const stil = document.documentElement.style;
  stil.setProperty("--jos", `${tastatura > 100 ? Math.max(0, tastatura - vedere.offsetTop) : 0}px`);
  stil.setProperty("--vazut", tastatura > 100 ? `${vedere.height}px` : "100dvh");
  if (tastatura > inainte) laVedere();
}
vedere?.addEventListener("resize", asazaFereastra);
vedere?.addEventListener("scroll", asazaFereastra);
document.addEventListener("focusin", laVedere);

// Aplicația de pe ecranul iPhone-ului nu are reîmprospătare prin tragere, ca Safari; aici o are pe a ei.
if (navigator.standalone) {
  const semn = $("trage"), PRAG = 80;
  let start = null, tras = 0, lucreaza = false;
  const arata = () => {
    semn.style.opacity = lucreaza ? 1 : Math.min(1, tras / PRAG);
    semn.style.rotate = `${Math.min(tras, PRAG) * 3}deg`;
    semn.classList.toggle("lucreaza", lucreaza);
  };
  addEventListener("touchstart", e => {
    start = !lucreaza && e.touches.length === 1 && scrollY <= 0 && !document.querySelector("dialog[open]") && !document.body.classList.contains("nelogat") ? e.touches[0] : null;
    tras = 0;
  }, { passive: true });
  addEventListener("touchmove", e => {
    if (!start) return;
    const x = Math.abs(e.touches[0].clientX - start.clientX), y = e.touches[0].clientY - start.clientY;
    if (e.touches.length > 1 || (!tras && x > y)) start = null;  // derulare în lateral sau în jos
    tras = start ? Math.max(0, y) : 0;
    arata();
  }, { passive: true });
  addEventListener("touchend", async () => {
    if (!start) return;
    start = null;
    lucreaza = tras >= PRAG;
    tras = 0;
    arata();
    if (!lucreaza) return;
    $("mesaje").textContent = "";
    await (laDeschidere[paginaDeschisa()] ?? incarca)();
    lucreaza = false;
    arata();
  });
  addEventListener("touchcancel", () => { start = null; tras = 0; arata(); });
}
$("acasa").addEventListener("click", () => {
  $("taburi").firstElementChild.click();
  scrollTo(0, 0);  // pe Mac nu sunt taburi
});
$("setari").addEventListener("click", () => { $("tema").value = localStorage.getItem("tema") ?? ""; $("fereastra-setari").showModal(); });
$("setari-inchide").addEventListener("click", () => $("fereastra-setari").close());
$("tema").addEventListener("change", () => {
  if ($("tema").value) localStorage.setItem("tema", $("tema").value);
  else localStorage.removeItem("tema");
  puneTema();
});
$("descarca-jurnalul").addEventListener("click", async () => {
  const stare = $("jurnal").querySelector("[role=status]");
  try {
    const randuri = await sursa.jurnal();
    stare.textContent = randuri.length ? "" : "Jurnalul e gol.";
    if (randuri.length) descarca("jurnal.txt", "text/plain", randuri.map(r => `${r.creat} ${r.fel}: ${r.mesaj}`).join("\n"));
  } catch (e) { stare.textContent = e.message; }
});
$("descarca-copia").addEventListener("click", async () => {
  const stare = $("copie").querySelector("[role=status]");
  try {
    descarca(`banometru-${azi()}.json`, "application/json", JSON.stringify(await sursa.copie(), null, 1));
    stare.textContent = "";
  } catch (e) { stare.textContent = e.message; }
});
FILTRE.forEach(f => $(f).addEventListener("change", deseneaza));
$("arata-filtre").addEventListener("click", () => {
  $("filtre-panou").hidden = !$("filtre-panou").hidden;
  $("arata-filtre").setAttribute("aria-expanded", String(!$("filtre-panou").hidden));
});
$("cauta").prepend(cuX($("cauta").elements.text));
$("cauta").addEventListener("submit", e => {
  e.preventDefault();
  const text = $("cauta").elements.text.value.trim(), sunt = gasite(date.produse, text).length;
  $("cauta").querySelector("p").textContent = sunt ? "" : `Nu am găsit „${text}” pe niciun bon.`;
  if (sunt) deschide(() => ({ titlu: `Căutare: ${text}`, toate: true, randuri: gasite(date.produse, text) }));
});
$("reset").addEventListener("click", () => { FILTRE.forEach(f => $(f).value = ""); deseneaza(); });
$("csv").addEventListener("click", exporta);
$("lidl").addEventListener("click", async () => {
  $("lidl").disabled = true;
  $("mesaje").textContent = "Descarc bonurile Lidl. Poate dura câteva minute.";
  let mesaj;
  try {
    mesaj = await sursa.lidl();
  } catch (e) { mesaj = e.message; }
  $("lidl").disabled = false;
  incarca(mesaj);
});
$("login").addEventListener("submit", async e => {
  e.preventDefault();
  const buton = $("login").querySelector("button"), { email, parola } = $("login").elements;
  buton.disabled = true;
  try {
    await sursa.intra(email.value.trim(), parola.value);
    parola.value = "";
    await incarca();
    laDeschidere[paginaDeschisa()]?.();
  } catch (er) { $("mesaje").textContent = er.message; }
  buton.disabled = false;
});
$("iesi").addEventListener("click", async () => { await sursa.iesi(); location.reload(); });
$("scaneaza").addEventListener("click", () => laAdaugare[paginaDeschisa()]());
document.body.classList.toggle("cloud", Boolean(sursa.intra));
$("lidl").hidden = !sursa.lidl;
incarca();
