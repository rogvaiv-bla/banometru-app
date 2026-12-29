"use strict";
// Calendarul aplicației. Cel al telefonului se redeschidea singur la o atingere pe rândul câmpului.
const ZILE = ["L", "Ma", "Mi", "J", "V", "S", "D"];
const LUNI = Array.from({ length: 12 }, (_, i) => new Date(2026, i, 15).toLocaleDateString("ro-RO", { month: "long" }));

/** Câte căsuțe goale sunt înainte de 1 (săptămâna începe luni) și câte zile are luna „AAAA-LL”. */
function zileleLunii(l) {
  const [an, luna] = l.split("-").map(Number);
  return { goale: (new Date(Date.UTC(an, luna - 1, 1)).getUTCDay() + 6) % 7, zile: new Date(Date.UTC(an, luna, 0)).getUTCDate() };
}

/** Câmpul arată și ține data, dar e inert: doar butonul de deasupra lui se poate apăsa. data-max: ultima zi permisă; data-gol: se poate șterge. */
function campData(input) {
  input.inert = true;
  const buton = leg(icon("calendar"), () => deschideCalendarul(input), { class: "leg", "aria-haspopup": "dialog" });
  return el("span", { class: "data" }, buton, input);  // butonul e primul: eticheta îl apasă pe el
}

function deschideCalendarul(input) {
  const fereastra = $("calendar"), { max = "2099-12-31", gol } = input.dataset, acum = azi();
  let zi = anBun(input.value) ? input.value : acum;  // ziua de la care pornesc săgețile; luna ei e cea arătată
  const alege = d => {
    input.value = d;
    fereastra.close();
    for (const e of ["input", "change"]) input.dispatchEvent(new Event(e, { bubbles: true }));
  };
  const lista = (nume, valori) => el("select", { "aria-label": nume }, ...valori.map(([v, t]) => el("option", { value: v }, t)));
  const luna = lista("Luna", LUNI.map((l, i) => [String(i + 1).padStart(2, "0"), l]));
  const ultimul = Math.max(Number(acum.slice(0, 4)) + 10, Number(zi.slice(0, 4)));
  const an = lista("Anul", Array.from({ length: ultimul - 1999 }, (_, i) => [ultimul - i, ultimul - i]));
  const grila = el("div", { class: "zile" });
  function arata(d) {
    if (d < "2000-01-01" || Number(d.slice(0, 4)) > ultimul) return;
    zi = d;
    [an.value, luna.value] = d.split("-");
    const l = d.slice(0, 7), { goale, zile } = zileleLunii(l);
    grila.replaceChildren(...ZILE.map(z => el("span", { "aria-hidden": "true" }, z)), ...Array.from({ length: goale }, () => el("span")), ...Array.from({ length: zile }, (_, i) => {
      const x = `${l}-${String(i + 1).padStart(2, "0")}`;
      return leg(String(i + 1), () => alege(x), { "data-zi": x, "aria-label": ziua(x), "aria-pressed": String(x === input.value), ...(x === acum && { "aria-current": "date" }), ...(x > max && { disabled: "" }) });
    }));
  }
  const peste = n => arata(dataPlatii({ incepe: zi, luni: n }, 1));  // 31 ian. + o lună = 28 feb.
  const laAles = () => peste((Number(an.value) - Number(zi.slice(0, 4))) * 12 + Number(luna.value) - Number(zi.slice(5, 7)));
  luna.addEventListener("change", laAles);
  an.addEventListener("change", laAles);
  grila.addEventListener("keydown", e => {
    const pas = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }[e.key];
    if (!pas) return;
    e.preventDefault();
    arata(new Date(Date.parse(e.target.dataset.zi) + pas * 864e5).toISOString().slice(0, 10));
    grila.querySelector(`[data-zi="${zi}"]`).focus();
  });
  const sageata = (clasa, nume, n) => leg(icon("inapoi"), () => peste(n), { class: `rotund ${clasa}`, "aria-label": nume });
  arata(zi);
  fereastra.replaceChildren(antet(titluFereastra("calendar-titlu", input.closest("label").firstChild.textContent), () => fereastra.close()),
    el("div", { class: "luna" }, sageata("", "Luna dinainte", -1), luna, an, sageata("urmatoarea", "Luna următoare", 1)), grila,
    el("div", { class: "linie" }, leg("Azi", () => alege(acum), {}), ...(gol !== undefined && input.value ? [leg("Șterge data", () => alege(""), {})] : [])));
  fereastra.showModal();
}

for (const f of [$("de"), $("pana")]) {
  const loc = document.createComment("");
  f.replaceWith(loc);
  loc.replaceWith(campData(f));
}
