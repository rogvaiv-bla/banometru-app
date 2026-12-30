"use strict";
// Cheltuielile fixe: chirie, utilități, abonamente. Doar în aplicația de pe Vercel; nu intră în totalul cumpărăturilor.
const MASINA = "Mașină";  // felul preluat și în tabul Mașina
const FELURI = ["Chirie", "Utilități", "Telefon și internet", "Abonamente", "Asigurări", MASINA, "Transport", "Rate și credite", "Taxe", "Altele"];
/** Cele știute, apoi cele create, care există cât timp le folosește o cheltuială. */
const felurile = (stiute, cheltuieli) => [...new Set([...stiute, ...cheltuieli.map(c => c.fel)])];
const alegeFelul = (feluri, ales) => alegeCategoria(ales, { name: "fel" }, new Map(feluri.map(f => [simplu(f), f])));
const PERIOADE = new Map([[1, "pe lună"], [2, "la 2 luni"], [3, "la 3 luni"], [6, "la 6 luni"], [12, "pe an"]]);
/** O taxă plătită o dată: prima plată e și ultima. Nu intră în medie. */
const oSinguraData = c => c.termina === c.incepe;
const perioada = c => oSinguraData(c) ? "o singură dată" : PERIOADE.get(c.luni);
/** urm: plata următoare, null dacă nu mai e niciuna */
const candE = (c, urm) => oSinguraData(c) ? `${urm ? "de plătit pe" : "plătită pe"} ${zi(c.incepe)}` : urm ? `următoarea: ${zi(urm)}` : `ultima plată: ${zi(platile(c, c.termina).at(-1).data)}`;

/** A k-a plată, socotită mereu de la prima: 31 ian., 28 feb., 31 mar. */
function dataPlatii(c, k) {
  const [an, luna, zi] = c.incepe.split("-").map(Number), l = luna - 1 + k * c.luni;
  const ultima = new Date(Date.UTC(an, l + 1, 0)).getUTCDate();
  return new Date(Date.UTC(an, l, Math.min(zi, ultima))).toISOString().slice(0, 10);
}
/** Pe calculator, tastatura lasă și ani de 5 cifre; cu unul salvat, căutarea plății următoare nu s-ar mai opri. */
const anBun = data => /^20\d\d-/.test(data);
const sumaLa = (c, data) => (c.sume.findLast(s => s.de_la <= data) ?? c.sume[0]).suma;
/** Ce rămâne de plătit din prețul întreg, după partea primită înapoi (ex. abonamentul de transport, 50% de la angajator). */
const net = (c, suma) => suma - Math.round(suma * (c.rambursat ?? 0) / 100);
/** Suma din liste și din luni: la o singură plată, cât ai achitat, chiar dacă primești înapoi; la celelalte, cât te costă. */
const sumaPlatii = (c, suma) => oSinguraData(c) ? suma : net(c, suma);
/** Cât vine pe lună din cele active, fiecare cu plata ei următoare. Ce se plătește o singură dată nu intră. */
const mediaPeLuna = lista => lista.filter(x => !oSinguraData(x.c)).reduce((s, { c, urm }) => s + net(c, sumaLa(c, urm)) / c.luni, 0);
/** Plățile făcute până la o zi, cu suma de atunci. */
function platile(c, pana) {
  const plati = [];
  for (let k = 0, d = c.incepe; d <= pana && (!c.termina || d <= c.termina); d = dataPlatii(c, ++k)) plati.push({ data: d, suma: sumaPlatii(c, sumaLa(c, d)) });
  return plati;
}
/** Și cu plata diferită de la început, dacă a fost una. */
const toatePlatile = (c, pana) => [...(c.avans && c.avans_data <= pana ? [{ data: c.avans_data, suma: c.avans, avans: true }] : []), ...platile(c, pana)];
/** Prima plată de azi înainte; null dacă s-a încheiat. */
function urmatoarea(c, azi) {
  let k = 0;
  while (dataPlatii(c, k) < azi) k++;
  return c.termina && dataPlatii(c, k) > c.termina ? null : dataPlatii(c, k);
}
/** Istoricul sumelor după o modificare: suma nouă se aplică de la ziua aleasă, cele dinainte rămân. */
function sumeNoi(vechi, incepe, suma, de_la) {
  const sume = [{ de_la: incepe, suma: sumaLa(vechi, incepe) }, ...vechi.sume.filter(s => s.de_la > incepe)];
  const noi = de_la === null ? sume : de_la <= incepe ? [{ de_la: incepe, suma }] : [...sume.filter(s => s.de_la < de_la), { de_la, suma }];
  return noi.filter((s, i) => s.suma !== noi[i - 1]?.suma);
}

// Piese folosite și de masina.js
const laDeschidere = {};  // pagina -> ce se încarcă la deschiderea tabului
let fixaMasinii;  // același formular, deschis din tabul Mașina
const SUMA_GRESITA = "Scrie suma cu cifre, de exemplu 12,99.";
const camp = (eticheta, name, value, atribute = {}) => {
  const input = el("input", { name, value: value ?? "", autocomplete: "off", ...atribute });
  return el("label", {}, eticheta, atribute.type === "date" ? campData(input) : atribute.type || atribute.inputmode ? input : cuX(input));
};
const cuVirgula = suma => suma ? (suma / 100).toFixed(2).replace(".", ",") : "";
const campSuma = suma => camp("Suma, în euro", "suma", cuVirgula(suma), { inputmode: "decimal", required: "", placeholder: "ex. 12,99" });
function alege(eticheta, name, optiuni, ales) {
  const s = el("select", { name }, ...optiuni.map(([v, t]) => el("option", { value: v }, t)));
  if (ales !== undefined) s.value = ales;
  return el("label", {}, eticheta, s);
}
const alegeMasina = (masini, ales) => alege("Mașina", "masina_id", [...masini.map(m => [m.id, [m.nume, m.numar].filter(Boolean).join(" · ")]), ["", "Fără mașină"]], masini.some(m => m.id === ales) ? ales : "");
const sumaPlati = plati => plati.reduce((s, p) => s + p.suma, 0);
/** Ultimele 12 luni cu plăți, cu ce intră în fiecare. */
function listaPeLuni(plati, feluri) {
  const luni = [...dupa(plati, p => p.luna)].sort((a, b) => b[0].localeCompare(a[0])).slice(0, 12), maxim = Math.max(...luni.map(([, p]) => sumaPlati(p)));
  return listaDe(luni.map(([l, p]) => ({ titlu: luna(l), sub: feluri.map(f => [f, sumaPlati(p.filter(x => x.fel === f))]).filter(([, s]) => s).map(([f, s]) => `${f} ${euro(s)}`).join(", "), val: euro(sumaPlati(p)), parte: sumaPlati(p) / maxim })), 6);
}
async function incarcaPagina(pagina, ce, ia) {
  if (!pagina.children.length) pagina.replaceChildren(el("p", { role: "status" }, "Încarc."));
  try { await ia(); } catch (e) {
    if (e.login) return incarca();
    noteaza("eroare", `${ce}: ${e.message}`);
    pagina.replaceChildren(el("p", { role: "alert" }, e.message));
  }
}
/** Adaugă, modifică sau șterge un rând. citeste: rândul de salvat, un text dacă e ceva greșit sau null dacă utilizatorul a renunțat. */
function deschideFormular({ unde, c, titlu, ce, numit, campuri, citeste, intrebare, jos = [], gata }) {
  const fereastra = $("fixa"), mesaj = el("p", { role: "alert" }), salveaza = el("button", {}, "Salvează");
  // novalidate: Safari socotește greșită o dată ștearsă și nu mai salvează, fără să spună nimic; citeste verifică tot
  const formular = el("form", { novalidate: "" }, ...campuri, salveaza, mesaj);
  const trimite = async (rand, fel) => {
    salveaza.disabled = true;
    try {
      await sursa.salveazaRand(unde, rand, c?.id);
      noteaza(fel, `${ce}: ${numit({ ...c, ...rand })}`);
      fereastra.close();
      await gata();
    } catch (e) {
      noteaza("eroare", `${ce}: ${e.message}`);
      mesaj.textContent = e.message;
    }
    salveaza.disabled = false;
  };
  formular.addEventListener("submit", e => {
    e.preventDefault();
    if (!categoriiGata(formular)) return;
    const rand = citeste(n => formular.elements[n].value.trim());
    if (typeof rand === "string") mesaj.textContent = rand;
    else if (rand) trimite(rand, c ? "modificat" : "adăugat");
  });
  fereastra.replaceChildren(antet(titluFereastra("fixa-titlu", titlu), () => fereastra.close()), formular, ...jos,
    ...(c ? [el("div", { class: "actiuni" }, leg("Șterge", () => { if (confirm(intrebare)) trimite({ sters: true }, "șters"); }, { class: "pericol" }))] : []));
  fereastra.showModal();
}

if (sursa.randuri) {
  const pagina = $("fixe");
  let cheltuieli = [], masini = [], doar;  // doar: persoana aleasă; "" pentru cele comune, undefined pentru toate
  const aCui = c => c.persoana ?? "", numele = p => p || "Comune";
  const persoane = () => [...new Set(cheltuieli.map(aCui))].filter(Boolean).sort((a, b) => a.localeCompare(b, "ro"));

  /** După ordinea alfabetică; cele comune sunt gri. Fără persoane, nicio culoare. */
  const culoarea = p => persoane().length ? `var(--p${persoane().indexOf(p)}, var(--text2))` : undefined;

  /** nou: ce e deja completat la una nouă */
  function campuri(c, nou) {
    const urm = c && urmatoarea(c, azi()), acum = c && sumaLa(c, urm ?? azi());
    const suma = campSuma(acum ?? nou.suma);
    const deLa = c && alege("Suma nouă se aplică", "de_la", [...[...(urm ? [urm] : []), ...platile(c, azi()).map(p => p.data).filter(d => d !== urm).reverse().slice(0, 12)].filter(d => d !== c.incepe)
      .map(d => [d, `de la plata din ${ziua(d)}`]), ["", "la toate plățile (cea veche era greșită)"]]);
    const des = alege("Cât de des", "luni", [[1, "În fiecare lună"], [2, "La 2 luni"], [3, "La 3 luni"], [6, "La 6 luni"], [12, "O dată pe an"], [0, "O singură plată"]], c && (oSinguraData(c) ? 0 : c.luni));
    const odata = () => des.querySelector("select").value === "0";
    const arataDeLa = () => { if (deLa) deLa.hidden = odata() || centi(suma.querySelector("input").value) === acum; };
    suma.addEventListener("input", arataDeLa);
    const persoana = alege("A cui e", "persoana", [["", "Comună"], ...persoane().map(p => [p, p]), ["+", "Altă persoană"]], c ? aCui(c) : nou.fel ? "" : doar);
    const alta = camp("Numele persoanei", "alta", "", { maxlength: "40" });
    alta.hidden = true;
    persoana.addEventListener("change", e => {
      alta.hidden = e.target.value !== "+";
      if (!alta.hidden) alta.querySelector("input").focus();
    });
    const fel = alegeFelul(felurile(FELURI, cheltuieli), c?.fel ?? nou.fel ?? FELURI[0]), masina = alegeMasina(masini, c ? c.masina_id : "masina_id" in nou ? nou.masina_id : masini[0]?.id);
    const arataMasina = () => { masina.hidden = !masini.length || fel.querySelector("select").value !== MASINA; };
    fel.addEventListener("input", arataMasina);
    arataMasina();
    const incepe = camp("Prima plată", "incepe", c?.incepe ?? nou.incepe ?? "", { type: "date" });
    const avans = el("details", c?.avans ? { open: "" } : {}, el("summary", {}, "La început am plătit altă sumă"), el("div", { class: "avans" },
      el("p", { class: "nota" }, "De exemplu două luni în avans, chirie cu garanție și taxe sau cartela de telefon. Scrie tot ce ai plătit atunci. Mai sus, la „Prima plată normală”, pune ziua din care plătești suma obișnuită."),
      camp("Suma plătită la început, în euro", "avans", cuVirgula(c?.avans), { inputmode: "decimal", placeholder: "ex. 1850" }),
      camp("Când ai plătit-o", "avans_data", c?.avans_data ?? "", { type: "date", "data-gol": "" }),
      camp("Detalii (opțional)", "avans_detalii", c?.avans_detalii ?? "", { maxlength: "80", placeholder: "ex. chirie, garanție, taxe" })));
    const termina = camp("Ultima plată (gol, dacă nu s-a încheiat)", "termina", c && !oSinguraData(c) ? c.termina ?? "" : "", { type: "date", "data-gol": "" });
    const potriveste = () => {
      avans.hidden = termina.hidden = odata();
      incepe.firstChild.textContent = odata() ? "Data plății" : avans.open ? "Prima plată normală" : "Prima plată";
      arataDeLa();
    };
    avans.addEventListener("toggle", potriveste);
    des.addEventListener("change", potriveste);
    potriveste();
    return { acum, campuri: [camp("Nume", "nume", c?.nume ?? nou.nume ?? "", { maxlength: "80", required: "", placeholder: "ex. Chirie, EDF, Netflix" }),
      persoana, alta, fel, masina, suma, ...(deLa ? [deLa] : []),
      camp("Primești înapoi, în % (gol, dacă nimic)", "rambursat", c?.rambursat ?? "", { inputmode: "numeric", maxlength: "3", placeholder: "ex. 50, de la angajator" }),
      des, incepe, avans, termina] };
  }

  function editeaza(c, nou = {}, gata = arataFixe) {
    const { acum, campuri: randuri } = campuri(c, nou);
    deschideFormular({ unde: "fixe", c, titlu: c?.nume ?? nou.nume ?? "Adaugă o cheltuială fixă", ce: "Cheltuială fixă", numit: r => r.nume, campuri: randuri,
      citeste(v) {
        const suma = centi(v("suma")), incepe = v("incepe"), odata = v("luni") === "0", termina = odata ? incepe : v("termina") || null, nume = v("nume").replace(/\s+/g, " ");
        const scrisa = v("alta").replace(/\s+/g, " "), persoana = v("persoana") !== "+" ? v("persoana") : persoane().find(p => simplu(p) === simplu(scrisa)) ?? scrisa;
        if (!nume) return "Scrie un nume.";
        if (v("persoana") === "+" && !persoana) return "Scrie numele persoanei.";
        const rambursat = Number(v("rambursat").replace("%", "")) || null;
        if (!(suma > 0)) return SUMA_GRESITA;
        if (!/^\d{0,3}\s*%?$/.test(v("rambursat")) || rambursat > 100) return "Procentul primit înapoi e un număr de la 1 la 100, de exemplu 50.";
        if (!incepe) return odata ? "Alege data plății." : "Alege data primei plăți.";
        if (!anBun(incepe)) return odata ? "Verifică anul plății." : "Verifică anul primei plăți.";
        if (termina && !anBun(termina)) return "Verifică anul ultimei plăți.";
        if (termina && termina < incepe) return "Ultima plată e înaintea primei.";
        const deLaInceput = n => odata ? "" : v(n);  // câmpurile sunt ascunse la o singură plată
        const avans = centi(deLaInceput("avans")), avans_data = deLaInceput("avans_data") || null, avans_detalii = deLaInceput("avans_detalii").replace(/\s+/g, " ") || null;
        if ((deLaInceput("avans") || avans_data || avans_detalii) && !(avans > 0)) return "Scrie și suma plătită la început, de exemplu 1850, sau golește câmpurile ei.";
        if (avans && !avans_data) return "Alege când ai plătit suma de la început.";
        if (avans && !anBun(avans_data)) return "Verifică anul plății de la început.";
        if (avans && avans_data > incepe) return "Plata de la început nu poate fi după prima plată normală.";
        if (!c && cheltuieli.some(x => simplu(x.nume) === simplu(nume) && aCui(x) === persoana && (x.incepe === incepe || urmatoarea(x, azi()))) && !confirm(`Ai deja „${nume}”. O adaugi încă o dată?`)) return null;
        if (c && odata && !oSinguraData(c) && (c.avans || c.sume.length > 1 || platile(c, azi()).length > 1)
          && !confirm(`„${c.nume}” rămâne cu o singură plată, din ${ziua(incepe)}. Celelalte plăți și sumele vechi se șterg. Dacă doar s-a încheiat, renunță și completează „Ultima plată”. Continui?`)) return null;
        if (persoana !== doar) doar = undefined;  // altfel cea nouă n-ar apărea în listă
        return { nume, fel: v("fel"), luni: Number(v("luni")) || 1, incepe, termina,
          // trimise doar dacă sunt folosite: restul merge și înainte de coloanele noi
          ...((persoana || c?.persoana) && { persoana: persoana || null }), ...((rambursat || c?.rambursat) && { rambursat }), ...((avans || c?.avans) && { avans, avans_data, avans_detalii }),
          ...(masini.length && { masina_id: v("fel") === MASINA && Number(v("masina_id")) || null }),
          sume: c && !odata ? sumeNoi(c, incepe, suma, suma === acum ? null : v("de_la")) : [{ de_la: incepe, suma }] };
      },
      intrebare: c && `Ștergi „${c.nume}”? Dispare și din lunile trecute.${oSinguraData(c) ? "" : " Dacă doar ai renunțat la ea, completează ultima plată."}`,
      jos: c?.sume.length > 1 ? [el("h3", {}, "Cum s-a schimbat suma"), tabel(["De la", "Suma"], c.sume.toReversed().map(s => [ziua(s.de_la), euro(s.suma)]), [1])] : [],
      gata });
  }
  fixaMasinii = (c, nou, toate, aleMele, gata) => {
    [cheltuieli, masini] = [toate, aleMele];
    editeaza(c, nou, gata);
  };

  function deseneazaFixe() {
    const acum = azi(), lunaAsta = acum.slice(0, 7), sfarsit = `${lunaAsta}-31`;
    if (doar && !persoane().includes(doar)) doar = undefined;
    const alese = cheltuieli.filter(c => doar === undefined || aCui(c) === doar), cineva = doar === undefined ? "" : ` · ${numele(doar)}`;
    const toateActive = cheltuieli.map(c => ({ c, urm: urmatoarea(c, acum) })).filter(x => x.urm);
    const active = toateActive.filter(x => alese.includes(x.c) && !oSinguraData(x.c)), incheiate = alese.filter(c => !oSinguraData(c) && !urmatoarea(c, acum));
    const unice = alese.filter(oSinguraData).sort((a, b) => b.incepe.localeCompare(a.incepe));
    const rand = (c, suma, cand) => ({ titlu: c.nume, culoare: culoarea(aCui(c)), sub: [c.persoana && doar === undefined ? `${c.persoana} · ` : "", cand, ...(c.rambursat ? [el("span", { style: "display:block" }, oSinguraData(c) ? `primești înapoi ${euro(suma - net(c, suma))}` : `din ${euro(suma)}, ${c.rambursat}% înapoi`)] : []),
      ...(c.avans ? [el("span", { style: "display:block" }, `la început: ${euro(c.avans)}, ${zi(c.avans_data)}${c.avans_detalii ? ` (${c.avans_detalii})` : ""}`)] : [])],
      val: euro(sumaPlatii(c, suma)), subVal: perioada(c), apasa: () => editeaza(c) });
    const plati = alese.flatMap(c => toatePlatile(c, sfarsit).map(p => ({ ...p, fel: c.fel, luna: p.data.slice(0, 7) })));
    const felie = (p, text) => ({ text, culoare: p === undefined ? undefined : culoarea(p), suma: mediaPeLuna(toateActive.filter(x => p === undefined || aCui(x.c) === p)), ales: p === doar, apasa: () => { doar = p; deseneazaFixe(); } });
    const cine = persoane();
    pagina.replaceChildren(
      ...(cine.length ? [felii([felie(undefined, "Toate"), ...cine.map(p => felie(p, p)), ...(cheltuieli.some(c => !aCui(c)) ? [felie("", "Comune")] : [])])] : []),
      el("div", { class: "cifre" }, cifra(`Pe lună, în medie${cineva}`, euro(mediaPeLuna(active)), true), cifra("Pe an", euro(mediaPeLuna(active) * 12)), cifra("Luna aceasta", euro(sumaPlati(plati.filter(p => p.luna === lunaAsta))))),
      sectiune("Ce plătești", cheltuieli.length ? "Apasă pe un rând ca să schimbi suma, să o închei sau să o ștergi." : "", ...(active.length ? felurile(FELURI, cheltuieli).flatMap(f => {
        const ale = active.filter(x => x.c.fel === f).sort((a, b) => a.urm.localeCompare(b.urm));
        return ale.length ? [el("h3", { class: "h3" }, f, el("span", {}, `${euro(mediaPeLuna(ale))} pe lună`)), listaDe(ale.map(({ c, urm }) => rand(c, sumaLa(c, urm), candE(c, urm))))] : [];
      }) : [el("p", { class: "nota" }, alese.length ? "Nicio cheltuială care se repetă acum." : "Nimic adăugat încă. Apasă „Adaugă” și începe cu chiria sau cu un abonament.")]),
      ...(unice.length ? [el("h3", { class: "h3" }, "O singură plată"), listaDe(unice.map(c => rand(c, sumaLa(c, c.incepe), candE(c, urmatoarea(c, acum)))), 6)] : []),
      ...(incheiate.length ? [el("details", {}, el("summary", {}, `Încheiate (${incheiate.length})`),
        listaDe(incheiate.map(c => rand(c, sumaLa(c, c.termina), candE(c, null)))))] : [])),
      ...(plati.length ? [sectiune("Pe luni", "Luna aceasta are și plățile care urmează.", listaPeLuni(plati, felurile(FELURI, cheltuieli)))] : []),
      el("p", { class: "nota" }, "Ce plătești mai rar e împărțit pe luni, iar partea primită înapoi din plățile care se repetă e deja scăzută. Plata făcută o singură dată și cea diferită de la început intră doar în luna lor, nu și în medie. La „O singură plată” se numără toată suma achitată, chiar dacă primești ceva înapoi. Sumele de aici nu intră în totalul de la Cumpărături."));
  }

  const arataFixe = laDeschidere.fixe = () => incarcaPagina(pagina, "cheltuieli fixe", async () => {
    // fără lista mașinilor, pagina merge la fel; doar nu se poate alege una
    [cheltuieli, masini] = await Promise.all([sursa.randuri("fixe"), sursa.randuri("masini").catch(() => [])]);
    deseneazaFixe();
  });

  laAdaugare.fixe = () => editeaza();

  const ADAUGA = { raport: "Adaugă bon sau factură", fixe: "Adaugă o cheltuială fixă", masina: "Adaugă o cheltuială cu mașina" };
  const taburi = [...$("taburi").children];
  for (const t of taburi) t.addEventListener("click", () => {
    taburi.forEach(x => x === t ? x.setAttribute("aria-current", "page") : x.removeAttribute("aria-current"));
    document.body.dataset.pagina = t.value;
    $("titlu").textContent = t.textContent;
    $("scaneaza").setAttribute("aria-label", ADAUGA[t.value]);
    scrollTo(0, 0);
    laDeschidere[t.value]?.();
  });
}
