// Rulează pe Vercel la fiecare publicare: scrie web/config.js din cele două valori puse la Environment Variables.
import { writeFileSync } from "node:fs";

const valoare = nume => (process.env[nume] ?? "").trim().replace(/^["']|["']$/g, "");
function opreste(mesaj) {
  console.error(`\nINSTALAREA S-A OPRIT\n${mesaj}\nRepară valoarea în Vercel, la Environment Variables, apoi: Deployments, „…”, Redeploy.\n`);
  process.exit(1);
}

// e bună și adresa paginii din panoul Supabase, nu doar https://….supabase.co
const id = valoare("SUPABASE_URL").match(/^(?:https:\/\/)?(?:supabase\.com\/dashboard\/project\/)?([a-z]{20})(?![a-z0-9])/)?.[1];
if (!id) opreste("SUPABASE_URL lipsește sau e greșită. Trebuie să arate așa: https://abcdefghijklmnopqrst.supabase.co");

const cheie = valoare("SUPABASE_KEY");
if (/^sb_secret_/.test(cheie)) opreste("SUPABASE_KEY e cheia SECRETĂ, care dă acces la toate datele. Șterge-o de aici și pune-o pe cea care începe cu sb_publishable_");
if (!/^sb_publishable_[\w-]+$/.test(cheie)) opreste("SUPABASE_KEY lipsește sau e greșită. Trebuie să înceapă cu sb_publishable_");

const raspuns = await fetch(`https://${id}.supabase.co/auth/v1/settings`, { headers: { apikey: cheie }, signal: AbortSignal.timeout(20_000) }).catch(() => null);
if (raspuns?.status === 401) opreste("SUPABASE_KEY nu e cheia acestui proiect. Copiaz-o din nou din Supabase: Settings, API Keys, Publishable key.");
if (!raspuns?.ok) opreste(`Proiectul Supabase nu răspunde${raspuns ? ` (${raspuns.status})` : ""}. Verifică SUPABASE_URL; dacă proiectul e în pauză, pornește-l din Supabase.`);

writeFileSync(new URL("web/config.js", import.meta.url), `"use strict";
const PROIECT = "https://${id}.supabase.co";
const CHEIE = "${cheie}";
const INCEPUT = "2024-01-01";  // bonurile mai vechi nu se salvează
`);
console.log("Gata: aplicația e legată de proiectul tău Supabase.");
