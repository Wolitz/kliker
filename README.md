# Kliker

Kancelarija vrtića na jednom mestu. Kliker čita poštu (obaveštenja banke, fakture dobavljača, obračune zarada), iz poruka izvlači transakcije i razvrstava ih: uplate roditelja, hrana, plate, porezi, režije, kirija i ostalo. Uz to vodi decu, roditelje, grupe, zaposlene, mesečna zaduženja i prisustvo.

Sve u aplikaciji je na srpskom (latinica), iznosi su u dinarima.

## Pokretanje

```
npm install
npx prisma db push
npm run db:seed     # probni podaci: Vrtić Maslačak, 50 dece, 4 meseca pošte
npm run build
npm start           # http://localhost:3001
```

Za svakodnevni rad koristite `npm run build` pa `npm start`: tako je svaki klik trenutan. `npm run dev` je samo za izmene koda i primetno je sporiji, jer svaku stranu prevodi pri prvom otvaranju.

`npm run db:seed` briše sve podatke i pravi probne iz početka. Ne pokretati ga nad pravim podacima.

## Kako radi čitanje pošte

1. Izvor (`lib/mail/sources.ts`) vraća nove poruke. U probnom režimu ih pravi sam; u pravom ih preuzima preko IMAP-a (`lib/mail/imap.ts`).
2. `lib/mail/extract.ts` čita svaku poruku: iznos, datum, platioca ili primaoca, poziv na broj, mesec i kategoriju. Radi po pravilima, bez veštačke inteligencije i bez slanja podataka bilo kuda.
3. `lib/mail/process.ts` upisuje transakcije i povezuje ih:
   - uplata roditelja se vezuje za dete (po pozivu na broj, imenu platioca ili imenu deteta u svrsi) i zatvara zaduženje za taj mesec;
   - faktura dobavljača postaje „račun za plaćanje“; kad banka javi odliv na isti iznos, račun se sam zatvara;
   - obračun zarada pravi po jednu stavku za svakog zaposlenog.
4. Sve u šta čitač nije siguran (ispod 70%) dobija oznaku „Proverite“ i čeka u Pošti. Tamo se potvrđuje, ispravlja ili se od ispravke pravi pravilo.

Stanje „plaćeno / nije plaćeno“ se nigde ne upisuje ručno: uvek se računa iz uplata.

## Povezivanje sa pravim sandučetom (Gmail)

U `.env`:

```
MAIL_SOURCE="imap"
IMAP_HOST="imap.gmail.com"
IMAP_PORT="993"
IMAP_USER="adresa@gmail.com"
IMAP_PASS="lozinka za aplikaciju"
```

Za Gmail je potrebna „lozinka za aplikaciju“ (App password), ne obična lozinka. Kliker poštu samo čita: ne briše, ne označava kao pročitano i ne šalje ništa. Bez povezivanja, poruke se mogu dodati i ručno (Pošta → Dodaj poruku): nalepljen tekst ili `.eml` fajlovi.

## Netlify (probna verzija)

Kliker može na Netlify bez spoljne baze, ali samo kao probna verzija sa izmišljenim podacima.

1. Stavite projekat u GitHub repozitorijum.
2. Netlify: Add new site → Import an existing project → izaberite repozitorijum. Podešavanja su već u `netlify.toml`.
3. U Site configuration → Environment variables dodajte `APP_PASSWORD` (lozinka za ulaz), pa pokrenite Deploy.

Kako radi: pri svakoj izgradnji (`npm run build:netlify`) pravi se SQLite fajl sa probnim podacima i pakuje uz aplikaciju. Na Netlify-ju se taj fajl kopira u privremenu fasciklu (`lib/db.ts`), pa aplikacija radi normalno, ali **izmene se ne čuvaju trajno**: posle nekog vremena sve se vraća na probne podatke, a dva posetioca mogu da vide različito stanje. Probni podaci su vezani za dan izgradnje; za sveže datume pokrenite novi Deploy.

Za prave podatke treba prava baza (npr. Postgres na Neon-u): u `prisma/schema.prisma` promeniti `provider`, postaviti `DATABASE_URL` i izbaciti korak sa `seed` iz izgradnje.

## Prijava

Ako je postavljen `APP_PASSWORD`, aplikacija traži lozinku (jedna lozinka za sve). Bez njega nema prijave, što je u redu samo na sopstvenom računaru. Odjava je na strani Podešavanja.

## Šta nije urađeno

- IMAP veza je napisana, ali nije isprobana na pravom sandučetu. Čitač je podešen prema probnim porukama; prave poruke Vaše banke i dobavljača će verovatno tražiti doradu obrazaca u `extract.ts`.
- Prilozi (PDF fakture) se ne čitaju. Čita se samo tekst poruke.
- Postavljanje na Netlify nije isprobano na samom Netlify-ju, samo lokalno (izgradnja, prijava i rad sa kopijom baze).
- Prijava je jedna zajednička lozinka, bez korisničkih naloga.
- Opomene roditeljima se otvaraju u Vašem programu za poštu (mailto), Kliker ih ne šalje sam.
- Baza je SQLite fajl (`prisma/dev.db`). Rezervna kopija je kopija tog fajla.
