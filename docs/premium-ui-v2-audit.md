# LalVexa VetPet — auditimi para Premium UI/UX 2.0

Pika e rikthimit: tag-u `restore/pre-premium-ui-v2` te commit-i `cc76cf1`.
Branch-i i punës: `feature/premium-ui-v2`.

## Gjendja e gjetur

Sistemi është funksional: autentikim, role, izolim klinikash, kartela, kalendar, sallë pritjeje, farmaci, financa, portal pronari dhe panel me të dhëna nga databaza.

Problemet kryesore të përvojës:

- Sidebar-i është një listë e sheshtë, pa grupe pune.
- Header-i ka veprime të njëjta për role të ndryshme, përfshirë veprime që farmacisti nuk i kryen.
- Farmacia dhe financat i vendosin të gjithë formularët njëri pas tjetrit.
- Faturat dhe produktet shfaqen si rreshta teksti, jo si tabela.
- Vizita është një formular i gjatë, pa kontekst të pacientit gjatë shkrimit.
- “Vaccine Center” dhe disa etiketa mbeten në anglisht.
- Service worker-i i portalit ruan përgjigje të autentikuara. Kjo nuk është e pranueshme për kartela, fatura dhe të dhëna personale.
- Manifesti hap vetëm portalin e pronarit.
- Kalendari ka drag & drop, por nuk ka pamje alternative të dukshme për zhvendosjen.
- Në telefon, aplikacioni i stafit mbetet desktop i ngushtuar, pa navigim të poshtëm.

## Çfarë nuk ndryshon

Backend-i, skema, migrimet, autorizimet, llogaritjet financiare, skemat e vaksinimit dhe rregullat e finalizimit të vizitës mbeten siç janë. Numrat vazhdojnë të lexohen nga PostgreSQL.

## Drejtimi i transformimit

Design tokens, shell i grupuar, Command Palette, dashboard sipas rolit, workspace për farmaci dhe financa, vizitë me tre zona, profil kafshe, qendër vaksinimi, tabela, login, portal dhe PWA që ruan vetëm asset-e statike.
