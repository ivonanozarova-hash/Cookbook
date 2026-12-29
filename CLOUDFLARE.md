# Cookbook · oddělená zkouška

Výchozí main 22bd695 a vývojová migration/cloudflare d0bd9ad. Na main běží lokální PWA s IndexedDB a volitelnou synchronizací GitHubu. README chybně popisovalo ukládání tokenu a obnovu. Normalizace může přidělit nové ID a zahodit nevyhovující fotografii. Zdroj pro migraci proto čteme přímo ze zálohy. Starou verzi ponechte na Pages. Tuto větev na Pages nevystavujte.

Worker zachovává styly, filtry, porce i formát JSON. D1 ukládá celé verze včetně datových URL. Zápis je podmíněn poslední revizí, smazání vytváří prázdnou revizi. Při konfliktu ponechte obě verze zrušením volby a exportujte místní změny. Na rozdíl od původní aplikace se smazání synchronizuje. IndexedDB a cache zůstanou přístupné offline i po odhlášení. Používejte pouze na zamčených osobních zařízeních. Nezaměňujte účet na stejném originu.

## Větev cookbook-test

Pouze pro Workers Preview. Nikdy nespouštějte wrangler deploy nad touto konfigurací ani neslučujte tuto větev přímo do main. Cloudflare Builds pro vedlejší větev používá npx wrangler preview. V konfiguraci previews je pouze TEST_DB pro cookbook-staging. Při chybějícím či nejednoznačném propojení aplikace vrací 503. Lokální testy používají wrangler.local.toml.

V nové testovací D1 spusťte jednotlivě migrations/0001.sql a migrations/0002.sql. Na konkrétním náhledu nastavte OWNER jako tajnou hodnotu s jedinou povolenou adresou Gmail a GOOGLE_CLIENT_ID pro Google Identity Services. V Google Auth Platform povolte jako JavaScript origin přesnou stabilní HTTPS adresu náhledu bez cesty. Bez nastavení přístupu odpoví aplikace 503. Zkontrolujte anonymní /api (401), vlastní přihlášení, zamítnutí jiného účtu a odhlášení. Testujte pouze se smyšlenými daty.

## Přenos až po schválení

Zastavte úpravy, exportujte JSON ze všech zařízení, vyřešte rozdíly a uschovejte soukromý ZIP Cookbook-data mimo repozitář. Původní IndexedDB se mezi doménami nepřenese. V prázdném profilu na počítači otevřete Účet a záloha → První přenos. Vyberte rozbalenou složku backup. První krok kontroluje přesně 160 unikátních ID, soubory, formát a v podporovaném prohlížeči dekódování obrázků. Při změně počtu nejprve znovu proveďte inventuru. Snapshot obsahuje recipes a SHA-256 JSON i fotografických data URL. Uložte ho soukromě. Ověřte obnovu importem JSON v izolované kopii. Vyberte tentýž snapshot ve druhém poli. Teprve potvrzení po porovnání povolí zápisy. Při přerušení vyberte stejné zdroje znovu. Rozdílná data zastaví přenos. Vždy porovnejte nový export z druhého zařízení podle ID, všech polí a fotografií. Ověřte chybějící snímky proti telefonům.

## Kapacita a návrat

[Workers Free](https://developers.cloudflare.com/workers/platform/pricing/) 100 000 požadavků denně a 10 ms CPU na volání. [D1 Free](https://developers.cloudflare.com/d1/platform/pricing/) 5 milionů čtených a 100 000 zapsaných řádků denně, 5 GB celkem. [Limity](https://developers.cloudflare.com/d1/platform/limits/) 500 MB na DB a 2 MB na řádek. Sledujte Analytics, CPU při dávkách fotografií a růst historie. Každá aktivní karta kontroluje změny každou minutu. R2 se nepoužívá. Reálné limity účtu a Google na konkrétní adrese ověřte před přechodem.

Při problému zastavte změny, exportujte každé zařízení, uchovejte D1 i ZIP. Vraťte se na původní Pages po kontrole rozdílů. Nové změny se na Pages samy nepřenesou. Pro obnovu starší revize přečtěte versions podle id a rev v soukromé konzoli a po kontrole obnovte jako novou revizi v oddělené kopii. Token původní aplikace odvolejte až po schváleném přechodu.

Pokud správa náhledu nepovolí proměnné a obě chybí, nastavte v soukromé cookbook-staging jediný řádek tabulky preview_login se sloupci email (Gmail majitelky) a client_id (veřejné ID webového klienta). Pouze přes D1 Studio. Nezadávejte klientské tajemství. Chybějící či vícenásobný záznam zablokuje vstup. Přístup k D1 umožňuje změnit povolený účet, proto přístup ke správě databáze vyhraďte majitelce.
