"use strict";
// Încărcat din <head>, ca pagina să nu clipească în cealaltă culoare la deschidere. Fără alegere, tema e cea a telefonului.
const puneTema = () => { document.documentElement.style.colorScheme = localStorage.getItem("tema") ?? ""; };
puneTema();
