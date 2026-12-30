"use strict";
// Datele raportului de pe Vercel, din Supabase. Perechea pentru Mac e date_local.js.
const PAGINA = 1000;  // Supabase întoarce cel mult atâtea rânduri odată

/** Oriunde se află că sesiunea a expirat, chiar și la o salvare, pagina cere din nou parola. */
const nelogat = mesaj => {
  document.body.classList.add("nelogat");
  return Object.assign(Error(mesaj), { login: true });
};
async function cere(cale, optiuni = {}, jeton = "") {
  try {
    return await fetch(PROIECT + cale, { ...optiuni, headers: { apikey: CHEIE, "Content-Type": "application/json",
      ...(jeton && { Authorization: `Bearer ${jeton}` }), ...optiuni.headers } });
  } catch {
    throw Error("Nu mă pot conecta la baza de date. Verifică internetul, apoi dacă proiectul Supabase nu e în pauză.");
  }
}

async function autentifica(fel, corp, refuz) {
  const raspuns = await cere(`/auth/v1/token?grant_type=${fel}`, { method: "POST", body: JSON.stringify(corp) });
  if (raspuns.status === 429) throw Error("Prea multe încercări. Așteaptă câteva minute.");
  if (raspuns.status === 401) throw Error("Supabase nu recunoaște cheia aplicației. Verific-o în setările de instalare (SUPABASE_KEY).");  // parola greșită e 400
  if (raspuns.status >= 500) throw Error(`Supabase nu răspunde acum (${raspuns.status}). Încearcă mai târziu.`);
  if (!raspuns.ok) {
    localStorage.removeItem("sesiune");
    throw nelogat(refuz);
  }
  const s = await raspuns.json();
  localStorage.setItem("sesiune", JSON.stringify({ acces: s.access_token, reinnoire: s.refresh_token, expira: Date.now() + s.expires_in * 1000 }));
  return s.access_token;
}

let reinnoire = null;  // una singură și când mai multe cereri pornesc odată: jetonul de reînnoire e bun o singură dată
async function jetonul() {
  const s = JSON.parse(localStorage.getItem("sesiune"));
  if (!s) throw nelogat("");
  if (s.expira - 60_000 > Date.now()) return s.acces;
  return reinnoire ??= autentifica("refresh_token", { refresh_token: s.reinnoire }, "Sesiunea a expirat. Intră din nou.").finally(() => { reinnoire = null; });
}

async function tabela(cale, optiuni, jeton) {
  const raspuns = await cere(`/rest/v1/${cale}`, optiuni, jeton);
  if (raspuns.status === 401) {
    localStorage.removeItem("sesiune");
    throw nelogat("Sesiunea a expirat. Intră din nou.");
  }
  if (raspuns.status === 409) throw Error("Bonul acesta există deja.");
  if (!raspuns.ok) {
    const { message = "" } = await raspuns.json().catch(() => ({}));
    throw Error(/could not find/i.test(message) ? "Baza de date nu e pregătită pentru asta. Rulează textul din instalare.sql în Supabase, la SQL Editor. Nu șterge nimic."
      : `Baza de date a refuzat cererea (${raspuns.status}: ${message.slice(0, 200)}).`);
  }
  return raspuns;
}

const pune = (cale, randuri, jeton, regula = "") => tabela(cale, { method: "POST", body: JSON.stringify(randuri),
  headers: { Prefer: `${regula}return=minimal` } }, jeton);
const puneNume = (nume, jeton, regula = "merge") => pune("nume?on_conflict=utilizator,nume_bon", nume, jeton, `resolution=${regula}-duplicates,`);
/** Numele atinse de utilizator le înlocuiesc pe cele vechi. Cele doar propuse de Gemini intră numai la produse noi: altfel ar șterge o corectură făcută pe alt dispozitiv. */
async function numeDePeBon(nume, jeton) {
  for (const [corectat, regula] of [[true, "merge"], [false, "ignore"]]) {
    const ale = nume.filter(n => n.corectat === corectat).map(({ corectat, ...n }) => n);
    if (ale.length) await puneNume(ale, jeton, regula);
  }
}

const schimba = (id, corp, jeton, unde = "bonuri") => tabela(`${unde}?id=eq.${id}`, { method: "PATCH", body: JSON.stringify(corp), headers: { Prefer: "return=minimal" } }, jeton);

async function toate(cale, jeton) {
  const randuri = [];
  for (let pagina; !pagina || pagina.length === PAGINA; randuri.push(...pagina)) {
    pagina = await (await tabela(`${cale}&limit=${PAGINA}&offset=${randuri.length}`, {}, jeton)).json();
  }
  return randuri;
}

// Jurnalul așteaptă pe dispozitiv până ajunge în Supabase: multe erori apar tocmai când nu e internet.
const coada = () => JSON.parse(localStorage.getItem("jurnal") ?? "[]");
let trimit = false;
async function trimiteJurnalul() {
  const randuri = coada();
  if (trimit || !randuri.length || !localStorage.getItem("sesiune")) return;
  trimit = true;
  try {
    await pune("jurnal", randuri, await jetonul());
    localStorage.setItem("jurnal", JSON.stringify(coada().slice(randuri.length)));
  } catch { /* rămâne în coadă */ }
  trimit = false;
}

/** Doar o factură se salvează fără oră și fără semn de întrebare. */
const eFactura = b => b.cheie.startsWith("scan|") && !b.produse.some(p => p.fara_bon) && !b.ora && !b.de_verificat.includes("ora lipsește");

const sursa = {
  async incarca() {
    const jeton = await jetonul();
    const [toateBonurile, nume, culori] = await Promise.all([
      toate("bonuri?select=*&order=data,ora,id", jeton),
      toate("nume?select=nume_bon,nume_clar,categorie,grup,continut,um&order=nume_bon", jeton),
      toate("culori?select=magazin,culoare&order=magazin", jeton).catch(() => [])]);  // fără ele, culorile sunt cele automate
    trimiteJurnalul();
    const bonuri = toateBonurile.filter(b => !b.sters);
    const reguli = new Map(nume.map(n => [n.nume_bon, n]));
    return {
      culori: Object.fromEntries(culori.map(c => [c.magazin, c.culoare])),
      produse: bonuri.flatMap(b => b.produse.map(p => {
        const n = reguli.get(p.nume_bon);
        return { ...p, bon_id: b.id, scanat: b.cheie.startsWith("scan|"), factura: eFactura(b), magazin: b.magazin, data: b.data, ora: b.ora, tip_bon: b.tip, categorie: n?.categorie ?? "Altele",
          nume_clar: n?.nume_clar || p.nume_bon, grup: n?.grup, continut: n?.continut, um: n?.um };
      })),
      de_verificat: bonuri.filter(b => b.de_verificat).map(b => ({ ...b, fisier: "" })), mesaje: [], necitite: [],
    };
  },
  async corecteaza(noi) {
    const curate = Object.entries(noi).map(([nume_bon, c]) => ({ nume_bon, nume_clar: c.nume_clar.trim().replace(/\s+/g, " ") || nume_bon, categorie: c.categorie }));
    await puneNume(curate, await jetonul());
    return Object.fromEntries(curate.map(n => [n.nume_bon, n]));
  },
  grupeaza: async randuri => puneNume(randuri, await jetonul()),
  async salveaza(bon, nume) {
    const jeton = await jetonul();
    await numeDePeBon(nume, jeton);
    await pune("bonuri", [bon], jeton);
  },
  bonul: async id => (await (await tabela(`bonuri?select=*&id=eq.${id}&order=id`, {}, await jetonul())).json())[0],
  async modifica(id, bon, nume) {
    const jeton = await jetonul();
    await numeDePeBon(nume, jeton);
    await schimba(id, bon, jeton);
  },
  /** Bonul e doar ascuns: unul de pe Mac ar reveni la următoarea trimitere. Unul scanat își eliberează cheia, ca să poată fi scanat din nou. */
  async sterge(id) {
    const bon = await sursa.bonul(id);
    const corp = { sters: true, ...(bon.cheie.startsWith("scan|") && { cheie: `sters|${id}|${bon.cheie}` }) };
    await schimba(id, corp, await jetonul());
  },
  // cheltuielile fixe și cele cu mașina
  randuri: async (tabel, ordine = "id") => (await toate(`${tabel}?select=*&order=${ordine}`, await jetonul())).filter(r => !r.sters),
  salveazaRand: async (tabel, rand, id) => id ? schimba(id, rand, await jetonul(), tabel) : pune(tabel, [rand], await jetonul()),
  puneCuloare: async (magazin, culoare) => pune("culori?on_conflict=utilizator,magazin", [{ magazin, culoare }], await jetonul(), "resolution=merge-duplicates,"),
  noteaza(fel, mesaj) {
    // coada ține ultimele 100; cu internet se golește imediat
    localStorage.setItem("jurnal", JSON.stringify([...coada(), { creat: new Date().toISOString(), fel, mesaj: mesaj.slice(0, 1000) }].slice(-100)));
    trimiteJurnalul();
  },
  /** Toate tabelele, și cu rândurile ascunse, fără jurnal. */
  async copie() {
    const jeton = await jetonul(), tabele = { bonuri: "id", nume: "nume_bon", fixe: "id", masini: "id", masina: "id", culori: "magazin" };
    return Object.fromEntries(await Promise.all(Object.entries(tabele).map(async ([t, ordine]) => [t, await toate(`${t}?select=*&order=${ordine}`, jeton)])));
  },
  async jurnal() {
    await trimiteJurnalul();
    return [...await toate("jurnal?select=creat,fel,mesaj&order=id", await jetonul()), ...coada()];
  },
  intra: (email, password) => autentifica("password", { email, password }, "Email sau parolă greșită."),
  async iesi() {
    try { await cere("/auth/v1/logout?scope=local", { method: "POST" }, await jetonul()); }
    catch { /* și fără internet, telefonul uită sesiunea */ }
    Object.keys(localStorage).filter(k => k !== "tema").forEach(k => localStorage.removeItem(k));  // și cheia Gemini
  },
};
