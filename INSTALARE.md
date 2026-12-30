# Instalarea Banometru, pas cu pas

Nu trebuie să știi programare: faci trei conturi gratuite, copiezi un text și două valori. Fă pașii în ordine, de pe un calculator. Telefonul vine la urmă.

| | La ce folosește |
|---|---|
| **Supabase** | baza de date, unde stau cheltuielile tale |
| **GitHub** | copia ta a aplicației |
| **Vercel** | pune aplicația online, la o adresă a ta |

Planurile gratuite ajung: aplicația păstrează doar text, nu și pozele. Site-urile acestea își mai schimbă butoanele; dacă ceva arată altfel, caută numele scris aici **îngroșat**.

## 1. Fă-ți conturile

1. [GitHub](https://github.com/signup).
2. [Supabase](https://supabase.com/dashboard/sign-up), cu **Continue with GitHub**.
3. [Vercel](https://vercel.com/signup): alege planul **Hobby**, cel gratuit, apoi **Continue with GitHub**.

## 2. Pregătește baza de date, în Supabase

### 2.1 Creează proiectul

1. Deschide [database.new](https://database.new). Dacă îți cere întâi o organizație, dă-i orice nume, alege planul **Free** și apasă **Create organization**.
2. **Project name:** `banometru`.
3. **Database password:** apasă **Generate a password** și păstreaz-o undeva. Aplicația nu ți-o cere niciodată.
4. **Region:** Europa sau zona cea mai apropiată de tine.
5. **Data access:** lasă bifat **Enable Data API**. Fără el, aplicația nu poate citi nimic. Celelalte bife pot rămâne cum sunt.
6. Apasă **Create new project** și așteaptă până e gata.

### 2.2 Creează tabelele

1. Deschide fișierul [instalare.sql](instalare.sql) și apasă pe iconița **Copy raw file** (două pătrate suprapuse, dreapta sus).
2. Deschide [SQL Editor](https://supabase.com/dashboard/project/_/sql/new) și alege proiectul `banometru`.
3. Lipește textul și apasă **Run**.

✅ Jos trebuie să scrie **Success. No rows returned**.

### 2.3 Creează contul cu care intri în aplicație

1. Deschide [Users](https://supabase.com/dashboard/project/_/auth/users) și apasă **Add user**, apoi **Create new user**.
2. Scrie un email și o parolă lungă. Lasă bifat **Auto confirm user?**.
3. Apasă **Create user**.

Cu emailul și parola acestea intri în Banometru; nu sunt cele de la Supabase.

**Sunteți doi în casă?** Ca să vedeți aceleași cheltuieli, intrați amândoi cu același cont. Cu două conturi, fiecare își vede doar cheltuielile lui.

### 2.4 Închide înscrierile

1. Deschide [Sign In / Providers](https://supabase.com/dashboard/project/_/auth/providers).
2. Oprește **Allow new users to sign up** și apasă **Save changes**.

Nu sări peste pasul acesta. Altfel, oricine îți află adresa își poate face cont în baza ta. Nu ți-ar vedea cheltuielile, dar ți-ar ocupa locul.

### 2.5 Copiază două valori

Pune-le deocamdată într-o notiță.

| Nume | De unde o iei | Cum arată |
|---|---|---|
| `SUPABASE_URL` | Deschide proiectul în Supabase și copiază adresa din bara browserului | `https://supabase.com/dashboard/project/abcdefghijklmnopqrst` |
| `SUPABASE_KEY` | [API Keys](https://supabase.com/dashboard/project/_/settings/api-keys), la **Publishable key** | `sb_publishable_…` |

> [!WARNING]
> Pe aceeași pagină sunt și chei **secrete** (`sb_secret_…`). Nu le folosi și nu le trimite nimănui: dau acces la toate datele tale. Cheia *publishable* e făcută să fie văzută, iar datele rămân apărate de parola ta.

## 3. Fă-ți copia aplicației, în GitHub

1. Intră în contul tău GitHub și deschide [pagina de copiere](https://github.com/rogvaiv-bla/banometru-app/fork).
2. Nu schimba nimic și apasă **Create fork**.

Copia e publică, la fel ca originalul, dar nu conține nimic de-al tău: cheltuielile sunt în Supabase, iar cele două valori le pui în Vercel.

## 4. Pune aplicația online, în Vercel

1. Deschide [vercel.com/new](https://vercel.com/new).
2. În lista venită din GitHub, apasă **Import** lângă `banometru-app`. Dacă nu apare, apasă **Install** sau **Adjust GitHub App Permissions** și dă-i voie lui Vercel să-l vadă.
3. Deschide **Environment Variables** și adaugă cele două valori de la pasul 2.5: întâi numele `SUPABASE_URL`, cu valoarea lui, apoi `SUPABASE_KEY`, cu a lui. Numele se scriu exact așa.
4. Restul rămâne cum e. Apasă **Deploy**.

✅ După publicare, deschide proiectul în Vercel și copiază adresa scurtă de la **Domains**, de forma `banometru-app-ceva.vercel.app`. Asta e aplicația ta.

**S-a oprit cu eroare?** Apasă **Build Logs**: la sfârșit scrie în română ce valoare nu e bună. Repar-o la **Environment Variables**, apoi mergi la **Deployments**, apasă **…** lângă ultima și alege **Redeploy**.

## 5. Intră în aplicație

Deschide adresa ta și intră cu emailul și parola de la pasul 2.3. Aplicația e goală.

Ca probă, deschide **Cheltuieli fixe**, apasă **Adaugă** și salvează o plată. Reîncarcă pagina: dacă plata e tot acolo, instalarea e gata.

## 6. Pune-o pe telefon

**iPhone:**
1. Deschide adresa în Safari.
2. Apasă **…**, apoi **Partajați**. La unele iPhone-uri, butonul de partajare (pătratul cu săgeată în sus) e direct pe bară.
3. Coboară în listă și apasă **Adăugați la ecranul principal**. Dacă nu apare, îl găsești la capătul listei, la **Editați acțiunile**.
4. Lasă pornit **Deschideți ca aplicație web** și apasă **Adăugați**.

**Android:** deschide adresa în Chrome, apasă **⋮**, apoi **Instalează și creează o comandă rapidă** (pe unele telefoane, **Adaugă pe ecranul de pornire**).

Deschide aplicația de pe iconiță și intră în cont acolo. Pe iPhone, iconița ține minte separat de Safari, așa că parola se cere încă o dată.

## 7. Opțional: citește bonurile din poză

Fără pasul acesta, aplicația merge: la **Adaugă** alegi **Nu am cheie, scriu doar suma**.

Cu el, faci o poză bonului, iar Gemini, de la Google, îl transcrie cu toate produsele. Înainte, trebuie să știi:

- **Poza ajunge la Google**, cu tot ce scrie pe ea. Acoperă partea cu cardul, iar la facturi numele și adresa.
- **Condițiile Google** spun că Gemini API e pentru dezvoltatori și uz profesional, nu pentru consumatori, și cer vârsta de 18 ani. Pentru aplicațiile oferite utilizatorilor din Uniunea Europeană, Islanda, Liechtenstein, Norvegia, Elveția și Regatul Unit cer varianta cu plată, chiar dacă o cheie se poate crea și gratuit. [Citește-le](https://ai.google.dev/gemini-api/terms) și hotărăște dacă ți se potrivesc.
- **Varianta cu plată** se pornește cu **Set up billing** și costă după [tarifele Google](https://ai.google.dev/gemini-api/docs/pricing). De obicei se încarcă în avans cel puțin 5 $.

Dacă vrei să o folosești:

1. Deschide [Google AI Studio](https://aistudio.google.com/apikey) și apasă **Create API key**.
2. Pentru varianta cu plată, apasă **Set up billing** în dreptul proiectului.
3. În Banometru apasă **Adaugă**, lipește cheia și apasă **Salvează cheia**. Dacă e respinsă, așteaptă un minut: cheile noi pornesc mai greu.

Cheia rămâne doar pe dispozitivul acela, deci o pui pe fiecare telefon. Se șterge când apeși **Ieși din cont**.

## 8. Actualizări

1. Deschide copia ta de pe GitHub, apasă **Sync fork**, apoi **Update branch**.
2. Vercel publică singur versiunea nouă. După ce termină, închide și redeschide aplicația.
3. Dacă aplicația spune că baza de date nu e pregătită, repetă pasul 2.2. Textul adaugă doar ce lipsește și nu șterge nimic.

## 9. Dacă ceva nu merge

**„Nu mă pot conecta la baza de date”.** Supabase oprește proiectele gratuite aproape nefolosite timp de o săptămână și te anunță pe email. Deschide proiectul în [Supabase](https://supabase.com/dashboard) și apasă **Resume project**. Datele rămân, iar proiectul se poate reporni timp de un an.

**„Supabase nu recunoaște cheia aplicației”.** Copiază din nou `SUPABASE_KEY` de la pasul 2.5, înlocuiește-o în Vercel, la **Environment Variables**, apoi **Redeploy**.

**„Email sau parolă greșită”, deși sunt bune.** Verifică la [Users](https://supabase.com/dashboard/project/_/auth/users) că ai contul și că e confirmat. E contul de la pasul 2.3, nu cel de la Supabase.

**„Baza de date nu e pregătită pentru asta”.** Repetă pasul 2.2.

**Pagina îți cere cont Vercel.** Ai deschis adresa lungă a unei publicări. Folosește-o pe cea scurtă, de la **Domains**.

**Am uitat parola aplicației.** Nu șterge contul, fiindcă de el sunt legate cheltuielile. În [SQL Editor](https://supabase.com/dashboard/project/_/sql/new) lipește textul de mai jos, scrie între apostrofuri parola nouă (fără apostrof în ea) și emailul tău, apoi apasă **Run**:

```sql
update auth.users
set encrypted_password = extensions.crypt('PAROLA-NOUA', extensions.gen_salt('bf'))
where email = 'email@example.com'
returning email;
```

Jos trebuie să apară emailul tău. Dacă scrie **No rows returned**, emailul e scris greșit și parola nu s-a schimbat.

**Altceva.** În aplicație, la **Setări**, apasă **Descarcă jurnalul**: acolo scrie ce eroare a fost. Apoi deschide un [issue](https://github.com/rogvaiv-bla/banometru-app/issues). Pagina e publică, deci scrie doar eroarea, fără jurnalul întreg, bonuri sau chei.

## 10. Copii de rezervă și ștergere

- Planul gratuit Supabase nu are copii de rezervă automate. Din când în când, deschide **Setări** și apasă **Descarcă o copie**. Fișierul conține cumpărăturile, cheltuielile fixe și mașina, deci păstrează-l într-un loc sigur.
- Ca să renunți, șterge proiectul din Supabase, proiectul din Vercel și copia din GitHub. Ștergerea din Supabase e definitivă.
