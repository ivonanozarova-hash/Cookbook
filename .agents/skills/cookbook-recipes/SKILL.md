---
name: cookbook-recipes
description: Použij při získávání, přepisu, překladu, kontrole, kategorizaci nebo doplňování receptů a jejich fotografií z knih, webu, sociálních sítí či vlastních návrhů.
---
# Zpracování receptů
Přečti kořenový SKILL.md a aktuální datový model v ARCHITECTURE.md. Řiď se AGENTS.md.
## Postup
1. Urči zdroj, dostupnost, rozsah požadavku a zda uživatel požaduje zápis, nebo pouze přípravu. Zkontroluj skutečný obsah zdroje, nikoli jen název či odkaz.
2. Přepiš suroviny a množství, parafrázuj postup, převeď jednotky na g/ml/°C. Nečitelný údaj označ; rekonstrukci označ jako adaptaci. Pokud bez údaje nelze vařit, nech recept jako koncept.
3. Urči porce a čas; nutriční hodnoty na porci vypočti z množství a spolehlivých údajů, pokud jsou dostupné. Zohledni olej, přílohy a ztráty hmotnosti; rozliš suché a vařené suroviny. Neznámé hodnoty null. Zdroj či odhad uveď v poznámce.
4. Zvol existující kategorii, štítky a stabilní UUID. Porovnej normalizovaný název, zdroj i složení se stávající sbírkou; podobný recept neposuzuj automaticky jako duplicitu.
5. Fotografie: vlastní či oprávněný zdroj má přednost, ilustrační obrázek označ. Neexistující fotografii ponech prázdnou; neblokuj textový import, pokud uživatel souhlasí. Validuj MIME, skutečnou čitelnost a limit aktuálního formátu.
6. Zapisuj pouze na výslovný pokyn a do autorizovaného soukromého úložiště. Přidávej nové UUID, doplňuj prázdné fotografie, neměň existující hodnocení, poznámky, fotografie ani jiné údaje bez souhlasu. U GitHubu atomicky aktualizuj manifest a soubory s kontrolou head, bez force push. Po migraci použij potvrzené autoritativní API.
7. Ověř opětovným čtením skutečně přidané záznamy, unikátní ID a zachování původního seznamu. Odděl serverový zápis od potvrzeného stažení do klienta.
## Výstup
Počet zpracovaných, přidaných, přeskočených a neúplných receptů; zdroje, odhady, chybějící fotografie, chyby a stav synchronizace. Při chybě zachovej koncepty; netvrď, že zápis uspěl.
## Akceptační scénáře
- Oříznutý seznam surovin: označená nejistota, žádné smyšlené množství.
- Opakovaný import stejného UUID: žádná duplicita ani přepsání poznámek.
- Existující vlastní fotografie: zůstane beze změny.
- Nedostupný web: žádný neověřený originál prezentovaný jako fakt.
- Souběžný zápis: zastavit, načíst nový stav a opakovat kontrolu.
