"use strict";
// Cheltuielile cu mașina, una câte una. Cele care se repetă (rată, asigurare) sunt păstrate la Cheltuieli fixe, categoria „Mașină”, și vin singure de acolo.
const FELURI_MASINA = ["Carburant", "Încărcare electrică", "Întreținere și reparații", "Asigurare", "Taxe", "Parcare", "Péage", "Spălare", "Amenzi", "Altele"];
const DIN_FIXE = "Plăți fixe", ASIGURARE = "Asigurare";

/** „ab123cd” -> „AB-123-CD”, și pe măsură ce se scrie. Cratima apare odată cu semnul de după ea, ca ștergerea să nu se blocheze. */
const numarMasina = t => t.toUpperCase().replace(/[^A-Z0-9]/g, "").match(/^([A-Z]{0,2})[A-Z]*(\d{0,3})\d*([A-Z]{0,2})/).slice(1).filter(Boolean).join("-");

if (sursa.randuri) {
  const pagina = $("masina");
  let masini = [], cheltuieli = [], toateFixe = [], fixe = [], incarcate = false;
  let care, doar;  // care: id-ul mașinii alese, null pentru cele fără mașină; doar: felul ales; undefined pentru toate
  const aCui = p => masini.some(m => m.id === p.masina_id) ? p.masina_id : null;  // cele ale unei mașini șterse rămân, fără mașină
  const numele = id => masini.find(m => m.id === id)?.nume ?? "Fără mașină";

  function editeazaMasina(m) {
    const numar = camp("Înmatriculare (opțional)", "numar", m?.numar ?? "", { placeholder: "AB-123-CD", autocapitalize: "characters", autocorrect: "off", spellcheck: "false" });
    numar.addEventListener("input", e => {
      const c = e.target, cursor = numarMasina(c.value.slice(0, c.selectionStart)).length;
      c.value = numarMasina(c.value);
      c.setSelectionRange(cursor, cursor);
    });
    const ale = m ? cheltuieli.filter(c => c.masina_id === m.id).length + fixe.filter(f => f.masina_id === m.id).length : 0;
    deschideFormular({ unde: "masini", c: m, titlu: m ? m.nume : "Adaugă o mașină", ce: "Mașină", numit: r => r.nume,
      campuri: [camp("Nume", "nume", m?.nume ?? "", { maxlength: "40", required: "", placeholder: "ex. Clio" }), numar],
      citeste(v) {
        const rand = { nume: v("nume").replace(/\s+/g, " "), numar: v("numar") || null };
        if (!rand.nume) return "Scrie un nume.";
        if (rand.numar && rand.numar.length !== 9) return "Înmatricularea are forma AB-123-CD.";
        const aceeasi = masini.find(x => x.id !== m?.id && (rand.numar ? x.numar === rand.numar : !x.numar && simplu(x.nume) === simplu(rand.nume)));
        return aceeasi ? `Ai deja mașina aceasta: ${aceeasi.nume}.` : rand;
      },
      intrebare: m && `Ștergi mașina „${m.nume}”?${ale ? ` Cheltuielile ei (${ale}) rămân, la „Fără mașină”.` : ""}`, gata: arata });
  }

  const ultima = () => cheltuieli.reduce((u, c) => !u || c.id > u.id ? c : u, undefined);  // următoarea e, de obicei, la aceeași mașină
  const masinaNoua = () => care !== undefined ? care : aCui(ultima() ?? { masina_id: masini[0]?.id });
  const editeazaFixa = (f, nou) => fixaMasinii(f, nou, toateFixe, masini, arata);
  const asigurare = nou => editeazaFixa(undefined, { fel: MASINA, nume: "Asigurare auto", masina_id: masinaNoua(), ...nou });

  function editeaza(c) {
    const felul = c?.fel ?? (doar === DIN_FIXE ? null : doar) ?? FELURI_MASINA[0];
    if (!c && felul === ASIGURARE) return asigurare();
    const fel = alegeFelul(felurile(FELURI_MASINA, cheltuieli), felul);
    // asigurarea nouă se repetă: trece la formularul cu prima plată, cu ce s-a scris deja
    if (!c) fel.querySelector("select").addEventListener("change", e => {
      if (e.target.value !== ASIGURARE) return;
      const { suma, data, masina_id } = e.target.form.elements;
      const nou = { suma: centi(suma.value.trim()), ...(data.value !== azi() && { incepe: data.value }), ...(masina_id && { masina_id: Number(masina_id.value) || null }) };
      $("fixa").close();
      asigurare(nou);
    });
    deschideFormular({ unde: "masina", c, titlu: c ? `${c.fel}, ${ziua(c.data)}` : "Adaugă o cheltuială cu mașina", ce: "Mașină", numit: r => `${r.fel}, ${ziua(r.data)}, ${euro(r.suma)}`,
    campuri: [...(masini.length ? [alegeMasina(masini, c ? c.masina_id : masinaNoua())] : []), fel, campSuma(c?.suma), camp("Data", "data", c?.data ?? azi(), { type: "date", "data-max": azi() }),
      camp("Detalii (opțional)", "detalii", c?.detalii ?? "", { maxlength: "80", placeholder: "ex. Total, schimb de ulei" })],
    citeste(v) {
      const rand = { data: v("data"), fel: v("fel"), suma: centi(v("suma")), detalii: v("detalii").replace(/\s+/g, " ") || null, ...(masini.length && { masina_id: Number(v("masina_id")) || null }) };
      if (!(rand.suma > 0)) return SUMA_GRESITA;
      if (rand.data < "2000-01-01") return "Verifică anul.";
      if (rand.data > azi()) return "Data e în viitor. Aici intră doar ce ai plătit deja.";
      if (cheltuieli.some(x => x.id !== c?.id && x.data === rand.data && x.fel === rand.fel && x.suma === rand.suma && aCui(x) === aCui(rand))
        && !confirm(`Ai deja ${rand.fel}, ${euro(rand.suma)}, din ${ziua(rand.data)}. Salvezi încă una?`)) return null;
      if (rand.fel !== doar) doar = undefined;  // altfel cea nouă n-ar apărea în listă
      if (care !== aCui(rand)) care = undefined;
      return rand;
    },
    intrebare: c && `Ștergi ${c.fel}, ${euro(c.suma)}, din ${ziua(c.data)}?`, gata: arata });
  }

  laAdaugare.masina = () => incarcate && !masini.length ? editeazaMasina() : editeaza();

  function deseneazaMasina() {
    const acum = azi(), an = acum.slice(0, 4), toate = [...cheltuieli.map(c => ({ ...c, c })), ...fixe.flatMap(f => toatePlatile(f, acum).map(p => ({ ...p, fel: DIN_FIXE, detalii: p.avans ? `${f.nume}, la început` : f.nume, masina_id: f.masina_id })))]
      .map(p => ({ ...p, luna: p.data.slice(0, 7) })).sort((a, b) => b.data.localeCompare(a.data));
    const nota = el("p", { class: "nota" }, "Asigurarea se adaugă o singură dată, cu prima plată, iar următoarele apar singure la data lor. La fel și rata, adăugată la Cheltuieli fixe cu categoria „Mașină”. Sumele de aici nu intră în totalul de la Cumpărături.");
    const lista = sectiune("Mașinile tale", masini.length ? "Apasă pe o mașină ca să îi schimbi numele sau înmatricularea." : "", listaDe(masini.map(m => ({ titlu: m.nume, sub: m.numar ?? "",
      val: euro(sumaPlati(toate.filter(p => aCui(p) === m.id))), apasa: () => editeazaMasina(m) }))), leg("Adaugă o mașină", () => editeazaMasina(), { class: "alta-masina" }));
    const repetate = toate => {
      const ale = toate.filter(f => !oSinguraData(f) || urmatoarea(f, acum));  // cele plătite o dată sunt deja în listă
      return ale.length ? [sectiune(DIN_FIXE, "Apasă pe un rând ca să schimbi suma, să o închei sau să o ștergi.", listaDe(ale.map(f => {
      const urm = urmatoarea(f, acum);
      return { titlu: f.nume, sub: [masini.length > 1 && numele(aCui(f)), candE(f, urm)].filter(Boolean).join(" · "), val: euro(sumaPlatii(f, sumaLa(f, urm ?? f.termina))), subVal: perioada(f), apasa: () => editeazaFixa(f, {}) };
      })))] : [];
    };
    if (!toate.length) return pagina.replaceChildren(el("p", {}, masini.length ? "Nicio cheltuială încă. Apasă „Adaugă” după prima alimentare sau parcare." : "Adaugă întâi mașina, apoi cheltuielile cu ea."), ...repetate(fixe), lista, nota);
    const grupe = [...masini.map(m => m.id), ...(toate.some(p => aCui(p) === null) ? [null] : [])];
    if (!grupe.includes(care)) care = undefined;
    const ale = toate.filter(p => care === undefined || aCui(p) === care);
    if (!ale.some(p => p.fel === doar)) doar = undefined;
    const alese = ale.filter(p => doar === undefined || p.fel === doar), total = sumaPlati(alese), luni = ale.length ? luniIntre([ale.at(-1), { data: acum }]).length : 1;
    const feluri = [...dupa(ale, p => p.fel)].map(([f, p]) => [f, sumaPlati(p)]).sort((a, b) => b[1] - a[1]);
    const felie = (f, text, suma) => ({ text, suma, ales: f === doar, apasa: () => { doar = f; deseneazaMasina(); } });
    const felieMasina = (m, text) => ({ text, suma: sumaPlati(toate.filter(p => m === undefined || aCui(p) === m)), ales: m === care, apasa: () => { care = m; deseneazaMasina(); } });
    const mai = grupe.length > 1, titlu = [care !== undefined && numele(care), doar].filter(Boolean).join(" · ");
    pagina.replaceChildren(
      ...(mai ? [felii([felieMasina(undefined, "Toate mașinile"), ...grupe.map(m => felieMasina(m, numele(m)))])] : []),
      ...(ale.length ? [felii([felie(undefined, mai ? "Toate felurile" : "Toate", sumaPlati(ale)), ...feluri.map(([f, s]) => felie(f, f, s))], mai ? 1 : 0)] : []),
      el("div", { class: "cifre" }, cifra(titlu || (masini.length > 1 ? "Total mașini" : "Total mașină"), euro(total), true), cifra("Pe lună, în medie", euro(total / luni)), cifra(`În ${an}`, euro(sumaPlati(alese.filter(p => p.data.startsWith(an))))),
        cifra("Luna aceasta", euro(sumaPlati(alese.filter(p => p.luna === acum.slice(0, 7))))), ...(titlu ? [cifra("Din total", procent(total / sumaPlati(toate)))] : [])),
      ...(alese.length ? [sectiune(`Cheltuieli (${alese.length})`, "Apasă pe un rând ca să îl schimbi sau să îl ștergi.", listaDe(alese.map(p => ({ titlu: p.c ? p.fel : p.detalii, sub: [zi(p.data), mai && care === undefined && numele(aCui(p)), p.c ? p.detalii : "din Cheltuieli fixe"].filter(Boolean).join(" · "),
        val: euro(p.suma), apasa: p.c && (() => editeaza(p.c)) })), 12)),
      sectiune("Pe luni", "", listaPeLuni(alese, feluri.map(([f]) => f)))] : [el("p", {}, "Nicio cheltuială încă la mașina aceasta.")]), ...repetate(fixe.filter(f => care === undefined || aCui(f) === care)), lista, nota);
  }

  const arata = laDeschidere.masina = () => incarcaPagina(pagina, "mașină", async () => {
    const [m, ale, f] = await Promise.all([sursa.randuri("masini"), sursa.randuri("masina", "data,id"), sursa.randuri("fixe")]);
    [masini, cheltuieli, toateFixe, fixe, incarcate] = [m, ale, f, f.filter(x => x.fel === MASINA), true];
    deseneazaMasina();
  });
}
