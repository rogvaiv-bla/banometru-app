"use strict";
// aceleași ca în categorii.txt (verificat în test_scan.py)
const CATEGORII = ["Carne și pește", "Lactate și ouă", "Fructe și legume", "Pâine și patiserie", "Alimente de bază", "Conserve și sosuri",
  "Congelate", "Mâncare gata preparată", "Dulciuri și gustări", "Băuturi", "Alcool", "Menaj", "Igienă", "Copii", "Animale", "Casă", "Haine",
  "Mobilă", "Grădină și plante", "Cupoane de reducere", "Altele"];
const SCOS = "Nu e al nostru";  // produsele din categoria aceasta nu intră în statistică
const FARA_BON = "Fără bon";  // categoria plăților la care nu se știe ce s-a cumpărat
const SPECIALE = ["Altele", FARA_BON, SCOS];  // în liste stau separat, la sfârșit
/** [cele obișnuite, cele speciale], fiecare în ordine alfabetică. */
const inOrdine = nume => [false, true].map(s => nume.filter(n => SPECIALE.includes(n) === s).sort((a, b) => a.localeCompare(b, "ro")));
const CREEAZA = "+";  // valoarea opțiunii din listă; nu poate fi nume de categorie, fiindcă nu are litere

/** „Casă-și  GRĂDINĂ” -> „casa si gradina” */
const simplu = t => t.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().replaceAll("œ", "oe").replace(/[^\p{L}\p{N}]+/gu, " ").trim();
/** „saltea” -> „Saltea”; „iPhone” rămâne așa. */
const cuMajuscula = t => t.replace(/^\p{Ll}(?!\p{Lu})/u, l => l.toUpperCase());
/** Produsele la care fiecare cuvânt căutat începe un cuvânt din nume, din numele de pe bon sau din magazin. */
function gasite(produse, text) {
  const cuvinte = simplu(text).split(" ");
  return cuvinte[0] ? produse.filter(p => cuvinte.every(c => ` ${simplu(`${p.nume_clar} ${p.nume_bon} ${p.magazin}`)}`.includes(` ${c}`))) : [];
}
// nume simplu -> categorie. Cele create de utilizator nu au tabel al lor: există cât timp le folosește un produs.
const categorii = new Map();
/** Întoarce categoria cu același nume, chiar scris altfel, sau o adaugă. „Cheltuieli fixe” și „Mașina” au listele lor. */
function categoria(nume, toate = categorii) {
  const k = simplu(nume);
  if (!toate.has(k)) toate.set(k, nume.trim().replace(/\s+/g, " "));
  return toate.get(k);
}
function iaCategorii(produse) {
  categorii.clear();
  CATEGORII.forEach(c => categoria(c));
  produse.forEach(p => { p.categorie = categoria(p.categorie); });
}

const optiune = (value, text = value) => el("option", { value }, text);
/** Opțiunile unei liste, pe două grupe. inPlus: ce se adaugă la sfârșit. */
function grupeOptiuni(nume, ...inPlus) {
  const [obisnuite, speciale] = inOrdine(nume), altceva = [...speciale.map(n => optiune(n)), ...inPlus];
  return [["Categorii", obisnuite.map(n => optiune(n))], ["Altceva", altceva]].filter(([, o]) => o.length).map(([label, o]) => el("optgroup", { label }, ...o));
}

/** Lista de categorii, cu „Creează categorie nouă” la sfârșit. */
function alegeCategoria(aleasa, atribute = {}, toate = categorii) {
  const lista = el("select", { class: "lista-categorii", ...atribute });
  const nume = el("input", { maxlength: "40", autocomplete: "off" }), nota = el("p", { class: "nota", role: "status" });
  const nou = el("div", { class: "categorie-noua", hidden: "" }, el("label", {}, "Numele categoriei noi", cuX(nume)), leg("Creează", creeaza, {}));
  const umple = (unde, valoare) => {
    unde.replaceChildren(...grupeOptiuni([...toate.values()], optiune(CREEAZA, "+ Creează categorie nouă")));
    unde.value = valoare;
  };
  function creeaza() {
    if (!simplu(nume.value)) {
      nota.textContent = "Scrie numele categoriei.";
      return nume.focus();
    }
    const exista = toate.has(simplu(nume.value)), c = categoria(nume.value, toate);
    lista.closest("form").querySelectorAll(".lista-categorii").forEach(l => umple(l, l.value));  // și celelalte produse de pe bon
    lista.value = c;
    nume.value = "";
    nou.hidden = true;
    nota.textContent = exista ? `„${c}” există deja, așa că am ales-o pe aceea.` : `Am creat „${c}”. Rămâne în listă după ce salvezi.`;
    lista.dispatchEvent(new Event("input", { bubbles: true }));
  }
  lista.addEventListener("change", () => {
    nou.hidden = lista.value !== CREEAZA;
    nota.textContent = "";
    if (!nou.hidden) nume.focus();
  });
  nume.addEventListener("keydown", e => {
    if (e.key !== "Enter") return;
    e.preventDefault();  // altfel salvează tot formularul
    creeaza();
  });
  umple(lista, aleasa);
  return el("div", { class: "alege-categoria" }, el("label", {}, "Categorie", lista), nou, nota);
}
/** Înainte de salvare: creează categoriile scrise, dar neconfirmate. False dacă una nu are nume. */
function categoriiGata(formular) {
  const deschise = () => [...formular.querySelectorAll(".categorie-noua:not([hidden])")];
  deschise().forEach(d => d.querySelector(":scope > button").click());
  return !deschise().length;
}
