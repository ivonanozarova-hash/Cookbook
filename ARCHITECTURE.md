# Technická architektura

## Výchozí stav
- Cookbook: veřejný repozitář kódu české PWA, GitHub Pages, index.html, app.js, style.css a sw.js.
- Cookbook-data: soukromá záloha, backup/manifest.json verze 1 se seznamem UUID a jednotlivé backup/<UUID>.json. Poslední ověřený počet: 160 ID (28. 12. 2026); úplnost fotografií neověřena.
- IndexedDB cookbook-v2, store library, klíč recipes. Přechodná synchronizace přes GitHub token není plně ověřena na všech zařízeních.
- Cloudflare Worker cookbook byl vytvořen a propojen s GitHubem podle uživatelských snímků. Databáze, zabezpečení a migrace nejsou potvrzeny.

## Cílový návrh
PWA → HTTPS Cloudflare Worker (statické soubory + autorizované API) → D1 pro recepty a metadata, případně soukromé R2 pro fotografie. GitHub pro kód a nezávislou soukromou zálohu. Preferovat bezplatné limity, ověřit ceny a nezapínat účtování bez schválení.

## Bezpečnost
- Server ověřuje identitu a oprávnění vlastníka při každém soukromém požadavku. Zvolit a otestovat poskytovatele identity; Cloudflare Access pouze pokud je kompatibilní s nasazením.
- Žádné tokeny ani osobní data ve veřejném kódu. Tajemství pouze v serverových secrets. D1/R2 nesmí být veřejně přístupné.
- Bezpečné relace, ochrana proti CSRF u mutací, validace vstupů a limit velikostí; osobní údaje neukládat do logů.
- Po ověřené migraci odstranit přechodné ukládání GitHub tokenu v klientu a doporučit jeho odvolání. Do té doby zachovat možnost obnovy.

## Datový model
Recept: id (UUID), title, category, servings, minutes, rating, kcal, protein, ingredients, steps, tags, notes, favorite, photo nebo reference, updated. Zachovat přesné hodnoty a ID. Neznámé nutriční hodnoty jako null. Serverové revision a případně deleted_at zavést až s otestovanou migrací. Rozšíření o zdroj, tuky, sacharidy a strukturované suroviny musí být zpětně kompatibilní.
Fotografie: klíč, UUID receptu, MIME, hash, velikost. Přístup jen autorizovaným API. Validovat a bezeztrátově přenést stávající data URL.
Budoucí entity: zásoba (jednotka, množství, expirace), plán (datum, jídlo, recept, porce), nákupní položka a skutečná spotřeba. Neimplementovat před schválením fáze 2.

## API a synchronizace
- Autorizované GET /api/recipes a GET /api/recipes/:id; create/update s kontrolou revision nebo If-Match; explicitní odstranění s možností obnovy.
- Konflikt 409/412, zachovat obě verze k rozhodnutí. Offline změny frontovat; nepřepisovat podle pouhých hodin zařízení.
- Validovat formát a velikost obrázků, idempotentní zápisy, bezpečné stránkování. Změny receptu a reference fotografie nesmějí vytvořit neplatný odkaz.
- Kompatibilní JSON export/import; import standardně přidává nová ID a doplňuje chybějící fotografie. Konflikt názvu bez shody ID vyžaduje kontrolu.

## Migrace a návrat
1. Ověřit manifest a každý soubor (ID, obsah, fotografie), vytvořit soukromý obnovitelný export a kontrolní součty.
2. V odděleném testovacím prostředí vytvořit D1 schéma a případné R2 bindingy. Migrace nejdříve nanečisto, pak idempotentně bez mazání.
3. Porovnat všechna ID, klíčová pole a hashe fotografií, otestovat export a obnovu. Anonymní klient nesmí získat soukromá data.
4. Testovat iPhone/Safari/PWA, více zařízení, offline změny, konflikty, hodnocení a poznámky. Zachytit změny vzniklé během migrace.
5. Přepnout až po schválení. Původní GitHub Pages a soukromou zálohu zachovat pro návrat; zabránit nekontrolovaným paralelním zápisům do dvou autoritativních zdrojů.

Tento dokument je návrh, nikoli potvrzení funkčního nasazení.

## Vývoj 2A

[Zásoby a profil](INVENTORY.md) používají autorizované API a přehrání historie inventory_events. Plánování je návrh oddělený od versions.
