---
name: cookbook-development
description: Použij při vývoji, opravách, testování, migraci, zabezpečení nebo nasazení aplikace Cookbook, zejména při práci s Cloudflare Workers, D1, R2 a synchronizací.
---
# Vývoj a migrace
Přečti AGENTS.md, README.md, ROADMAP.md a ARCHITECTURE.md; ověř aktuální kód a stav prostředí. Dokumentace není důkaz nasazení.
## Postup
1. Urči požadovaný výsledek, aktuální fázi, závislosti a riziko. Zkontroluj git status, existující větve a dostupné testy; nezasahuj do cizích změn.
2. Funkční změny připrav v samostatné větvi. Uveď kritéria přijatelnosti a plán návratu. Preferuj minimální řešení bez neodsouhlasených nákladů.
3. Před migrací inventarizuj privátní data, vytvoř obnovitelný snapshot a porovnej ID, pole a hashe fotografií. Nepřenášej osobní data do veřejného repozitáře ani logů.
4. Implementuj autorizaci u každého soukromého endpointu, bezpečné relace, validaci, ochranu proti souběžným zápisům a CSRF. Žádné dlouhodobé tajné tokeny v klientu ani zdrojovém kódu. Neodstraňuj starou cestu obnovy před potvrzením nové.
5. Migraci nejprve spusť nanečisto, pak v odděleném testovacím prostředí, idempotentně a bez mazání. Zabraň dvěma nekontrolovaným autoritativním úložištím.
6. Spusť dostupné automatické testy a doplň regresní scénáře. Ověř import/export, opakovaný import, offline režim, konflikty, fotografie, hodnocení a mobilní zobrazení. Nevyžaduj skutečná soukromá data pro veřejné testy.
7. Připrav diff nebo PR, výsledky testů a seznam ručních kroků. Produkční nasazení a placené služby pouze po schválení. Po schváleném nasazení ověř build, běžící URL i autorizované a anonymní požadavky.
## Akceptační scénáře
- Anonymní požadavek na recept/fotografii: zamítnut.
- Zastaralá revision: konflikt, nikoli tiché přepsání.
- Přerušená migrace a opakování: bez duplicit a ztráty.
- Výpadek sítě: lokální změny zachovány.
- Selhání testu či nedostupný Cloudflare: výslovně oznámený blocker, žádné tvrzení o hotovém nasazení.
## Výstup
Změněné soubory, větev/PR, testy a jejich výsledky, rizika, náklady, kroky k nasazení a rollback. Aktualizuj stav roadmapy pouze podle důkazů.
