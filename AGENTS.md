# Pokyny pro Codex a další AI agenty

## Účel
Osobní česká kuchařka, později propojená s plánováním jídelníčku, zásobami, nákupy a jídelním deníkem. Vlastníkem je uživatelka. Priorita: jednoduché používání na iPhonu, soukromí, spolehlivost a nízké náklady.

## Povinná pravidla
- Před změnou přečti README.md, ROADMAP.md, ARCHITECTURE.md a SKILL.md.
- Veřejný Cookbook obsahuje pouze kód a dokumentaci. Soukromý Cookbook-data obsahuje recepty, fotografie a osobní údaje. Nikdy nezveřejňuj data, tokeny, klíče, zálohy ani osobní poznámky.
- Zachovávej stabilní UUID receptů, existující hodnocení, oblíbené položky, poznámky a vlastní fotografie. Doplňuj chybějící údaje, nepřepisuj je bez souhlasu. Nezaměňuj počet ID za ověřený počet úplných receptů.
- Nepřidávej placené služby ani neaktivuj účtování bez schválení. Nepoužívej AI API s placenými voláními bez výslovného souhlasu.
- Pracuj v samostatné větvi při změnách funkcí, databáze nebo zabezpečení. Před nasazením předlož změny, výsledky testů a rizika. Produkci neměň bez schválení; dokumentační změny jsou možné na main.
- Před migrací ověř úplnost soukromé zálohy a vytvoř obnovitelný snapshot. Migrace musí být opakovatelná, nedestruktivní a ověřitelná po jednotlivých ID. Starou aplikaci ponech funkční do potvrzení nové.
- Nepovažuj zveřejnění commitu za úspěšný deployment. Ověř build, běh aplikace a přístup z nepřihlášeného i přihlášeného klienta.
- Nepředstírej přístup ke Cloudflare ani úspěšné provedení operace, kterou nástroje nepotvrdily.
- Nový kód nesmí ukládat dlouhodobé GitHub tokeny do prohlížeče. Dosavadní mechanismus je přechodný; neodstraňuj ho před ověřením náhrady.
- Zachovej češtinu, responzivní rozhraní, import/export JSON, filtry, přepočet porcí a dostupnost stávajících dat.
- Testuj chyby přihlášení, nepovolený přístup, konflikty verzí, výpadek sítě, souběžné úpravy, prázdnou databázi, opakovaný import a neúplné fotografie. Při konfliktu nikdy tiše nepřepisuj data.
- Po práci uveď konkrétní změny, ověřené výsledky, neověřené kroky, potřebné ruční zásahy a způsob návratu.

## Rozhodnutí
ROADMAP.md určuje priority; ARCHITECTURE.md je návrh technického řešení, nikoli potvrzení nasazení. SKILL.md je metodika práce s recepty. Pokud se skutečný stav liší, aktualizuj dokumentaci podle ověřených faktů.

## Projektové skilly
Pro opakované úkoly použij odpovídající instrukce v `.agents/skills/`: `cookbook-recipes`, `cookbook-development`, `meal-planning`, `shopping-inventory`. Skilly nenahrazují oprávnění ani povinné schválení zápisu, objednávky či nasazení.
