"use strict";
// Comparații de preț. Se folosește prețul întreg: o reducere trecătoare nu e o ieftinire.
const SCRIU_GREUTATEA = ["Lidl"];  // celelalte pot vinde la kg fără să scrie greutatea: o pungă mai mare ar părea o scumpire
const LA_GREUTATE = ["Carne și pește", "Fructe și legume"];
const pretCert = p => p.tip === "produs" && !p.fara_bon && p.tip_bon === "vanzare" && p.pret_unitar > 0 && (p.unitate === "kg" || SCRIU_GREUTATEA.includes(p.magazin)
  || !LA_GREUTATE.includes(p.categorie) || /\b(piece|botte|\d+\s*(kg|gr?|cl|ml|l))\b/i.test(p.nume_bon));
const cronologic = produse => [...produse].sort((a, b) => `${a.data} ${a.ora ?? ""}`.localeCompare(`${b.data} ${b.ora ?? ""}`));

/** Același nume de pe bon, în același magazin, în zile diferite: prețul de la prima și de la ultima cumpărare. */
function schimbariDePret(produse) {
  const randuri = [];
  let neschimbate = 0;
  for (const r of Map.groupBy(cronologic(produse.filter(pretCert)), p => `${p.magazin}|${simplu(p.nume_bon)}|${p.unitate}`).values()) {
    const zile = [...Map.groupBy(r, p => p.data).values()];
    // două prețuri în aceeași zi: sunt produse diferite, al căror nume e tăiat la fel pe bon
    if (zile.length < 2 || zile.some(z => new Set(z.map(p => p.pret_unitar)).size > 1)) continue;
    const prima = r[0], ultima = r.at(-1), diferenta = ultima.pret_unitar - prima.pret_unitar, procente = diferenta / prima.pret_unitar;
    if (!diferenta) neschimbate++;
    else randuri.push({ prima, ultima, diferenta, procente, nesigur: /\.\.$/.test(ultima.nume_bon) && Math.abs(procente) > 0.3 });
  }
  return { neschimbate, randuri: randuri.sort((a, b) => a.nesigur - b.nesigur || b.procente - a.procente) };
}

/** Produsele cu același `grup`: ultimul preț din fiecare magazin, la kg, litru sau bucată, de la cel mai mic. */
function comparaMagazine(produse) {
  const bune = cronologic(produse.filter(p => p.grup && pretCert(p) && (p.unitate === "kg" || p.continut)));
  return [...Map.groupBy(bune, p => `${p.grup}|${p.unitate === "kg" ? "kg" : p.um}`).values()].map(randuri => ({
    grup: randuri[0].grup, um: randuri[0].unitate === "kg" ? "kg" : randuri[0].um, randuri,
    preturi: [...new Map(randuri.map(p => [p.magazin, { magazin: p.magazin, data: p.data, pret: p.pret_unitar / (p.unitate === "kg" ? 1 : p.continut) }])).values()].sort((a, b) => a.pret - b.pret),
  })).filter(g => g.preturi.length > 1);
}

/** „6 x 1,5L” -> 9 L; „180G” -> 0.18 kg; „x20” -> 20 buc; „PIECE” -> 1 buc; altfel null. */
function masura(text) {
  const t = text.trim().toLowerCase().replaceAll(",", ".");
  const m = t.match(/(?:(\d+)\s*[x×*]\s*)?(\d+(?:\.\d+)?)\s*(kg|gr?|cl|ml|l)\b/);
  if (m) {
    const [factor, um] = { kg: [1, "kg"], g: [1000, "kg"], gr: [1000, "kg"], l: [1, "L"], cl: [100, "L"], ml: [1000, "L"] }[m[3]];
    return Number(m[2]) ? { continut: (Number(m[1]) || 1) * Number(m[2]) / factor, um } : null;
  }
  const bucati = /^(piece|pièce|botte)$/.test(t) ? 1 : Number(t.match(/^x?\s*(\d+)(?![\d.])/)?.[1]);
  return bucati ? { continut: bucati, um: "buc" } : null;
}

/** Ce se trimite la Gemini: fiecare nume de pe bon o singură dată. */
const deGrupat = produse => [...Map.groupBy(produse.filter(pretCert), p => p.nume_bon).values()].map(r => {
  const { nume_bon, nume_clar, unitate, grup } = r.at(-1);
  return { nume_bon, nume_clar, unitate, grup, magazine: [...new Set(r.map(p => p.magazin))] };
});
/** Rândurile pentru tabelul `nume`. Mărimea trebuie să fie scrisă pe bon, iar grupul să aibă două magazine cu aceeași unitate. */
function grupeDinRaspuns(raspuns, lista) {
  const scris = (text, p) => [p.nume_bon, p.nume_clar].some(n => n.toLowerCase().includes(text.trim().toLowerCase())) && !p.nume_bon.toLowerCase().includes(`${text.trim().toLowerCase()}..`);
  const gasite = new Map(), nume = new Set();
  for (const g of raspuns.grupuri) {
    const grup = g.grup.trim().slice(0, 80), variante = new Map();
    if (!simplu(grup) || nume.has(simplu(grup))) continue;
    for (const { nr, marimi } of g.produse) {
      const p = lista[nr - 1];
      if (!p || gasite.has(p.nume_bon)) continue;
      for (const m of p.unitate === "kg" ? [{ continut: null, um: "kg" }] : marimi.filter(t => t.trim() && scris(t, p)).map(masura).filter(Boolean)) {
        if (!variante.has(m.um)) variante.set(m.um, new Map());
        variante.get(m.um).set(p, m);
      }
    }
    const magazine = v => new Set([...v.keys()].flatMap(p => p.magazine)).size;
    const buna = [...variante.values()].sort((a, b) => magazine(b) - magazine(a))[0];
    if (!buna || magazine(buna) < 2) continue;
    nume.add(simplu(grup));
    buna.forEach((m, p) => gasite.set(p.nume_bon, { grup, ...m }));
  }
  return lista.map(({ nume_bon }) => ({ nume_bon, ...(gasite.get(nume_bon) ?? { grup: "", continut: null, um: null }) }));  // "" = verificat, fără pereche
}
