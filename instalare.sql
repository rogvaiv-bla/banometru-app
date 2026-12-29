-- Banometru: tot ce îi trebuie bazei de date. Se rulează în Supabase, la SQL Editor.
-- Se poate rula din nou oricând, de exemplu după o actualizare: adaugă doar ce lipsește și nu șterge nimic.
-- Sumele sunt în cenți.

-- Bonurile și facturile, fiecare cu produsele lui.
create table if not exists public.bonuri (
  id bigint generated always as identity primary key,
  utilizator uuid not null default auth.uid() references auth.users,
  cheie text not null,  -- aceeași la același bon, ca să nu intre de două ori
  magazin text not null check (length(magazin) between 1 and 40),
  data date not null,
  ora text,
  tip text not null check (tip in ('vanzare', 'retur')),
  total integer not null,
  de_verificat text not null default '',
  produse jsonb not null check (jsonb_typeof(produse) = 'array'),
  sters boolean not null default false,
  unique (utilizator, cheie)
);

-- Numele pe înțeles și categoria fiecărui produs.
create table if not exists public.nume (
  utilizator uuid not null default auth.uid() references auth.users,
  nume_bon text not null,
  nume_clar text check (length(nume_clar) <= 120),
  categorie text not null default 'Altele',
  grup text,
  continut double precision,
  um text,
  primary key (utilizator, nume_bon)
);

create table if not exists public.masini (
  id bigint generated always as identity primary key,
  utilizator uuid not null default auth.uid() references auth.users,
  nume text not null check (length(nume) between 1 and 40),
  numar text check (numar ~ '^[A-Z]{2}-[0-9]{3}-[A-Z]{2}$'),
  sters boolean not null default false
);

-- Cheltuielile cu mașina.
create table if not exists public.masina (
  id bigint generated always as identity primary key,
  utilizator uuid not null default auth.uid() references auth.users,
  data date not null,
  fel text not null check (length(fel) between 1 and 40),
  suma integer not null check (suma > 0),
  detalii text check (length(detalii) between 1 and 80),
  sters boolean not null default false,
  masina_id bigint references public.masini  -- null: fără mașină
);

-- Chirie, utilități, abonamente.
create table if not exists public.fixe (
  id bigint generated always as identity primary key,
  utilizator uuid not null default auth.uid() references auth.users,
  nume text not null check (length(nume) between 1 and 80),
  fel text not null check (length(fel) between 1 and 40),
  luni integer not null check (luni in (1, 2, 3, 6, 12)),
  incepe date not null,
  termina date check (termina >= incepe),
  sume jsonb not null check (jsonb_typeof(sume) = 'array'),  -- prețul întreg, cu data de la care e valabil
  sters boolean not null default false,
  persoana text check (length(persoana) between 1 and 40),  -- null: comună
  rambursat integer check (rambursat between 1 and 100),  -- procente
  masina_id bigint references public.masini,
  -- plata diferită de la început (avans, garanție, cartelă), dacă a fost una
  avans integer check (avans > 0),
  avans_data date,
  avans_detalii text check (length(avans_detalii) between 1 and 80)
);

-- Culorile alese pentru magazine.
create table if not exists public.culori (
  utilizator uuid not null default auth.uid() references auth.users,
  magazin text not null check (length(magazin) between 1 and 40),
  culoare text check (length(culoare) between 1 and 20),  -- null: automată
  primary key (utilizator, magazin)
);

-- Erorile și salvările din aplicație, ca să se poată afla ce nu a mers.
create table if not exists public.jurnal (
  id bigint generated always as identity primary key,
  utilizator uuid not null default auth.uid() references auth.users,
  creat timestamptz not null default now(),
  fel text not null check (length(fel) <= 20),
  mesaj text not null check (length(mesaj) <= 1000)
);

-- Fiecare cont își vede doar rândurile lui; fără login nu se vede nimic.
alter table public.bonuri enable row level security;
alter table public.nume enable row level security;
alter table public.masini enable row level security;
alter table public.masina enable row level security;
alter table public.fixe enable row level security;
alter table public.culori enable row level security;
alter table public.jurnal enable row level security;
do $$
declare t text;
begin
  foreach t in array array['bonuri', 'nume', 'masini', 'masina', 'fixe', 'culori', 'jurnal'] loop
    if not exists (select from pg_policies where schemaname = 'public' and tablename = t and policyname = 'doar ale mele') then
      execute format('create policy "doar ale mele" on public.%I for all to authenticated
        using ((select auth.uid()) = utilizator) with check ((select auth.uid()) = utilizator)', t);
    end if;
  end loop;
end $$;
revoke all on public.bonuri, public.nume, public.masini, public.masina, public.fixe, public.culori, public.jurnal from anon, authenticated;
grant select, insert, update on public.bonuri, public.nume, public.masini, public.masina, public.fixe, public.culori to authenticated;
grant select, insert on public.jurnal to authenticated;
notify pgrst, 'reload schema';
