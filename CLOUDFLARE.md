# Cookbook · oddělená zkouška

Výchozí main 22bd695 a vývojová migration/cloudflare d0bd9ad. Na main běží lokální PWA s IndexedDB a volitelnou synchronizací GitHubu. README chybně popisovalo ukládání tokenu a obnovu. Normalizace může přidělit nové ID a zahodit nevyhovující fotografii. Zdroj pro migraci proto čteme přímo ze zálohy. Starou verzi ponechte na Pages. Tuto větev na Pages nevystavujte.

Worker zachovává styly, filtry, porce i formát JSON. D1 ukládá celé verze včetně datových URL. Zápis je podmíněn poslední revizí, smazání vytváří prázdnou revizi. Při konfliktu ponechte obě verze zrušením volby a exportujte místní změny. Na rozdíl od původní aplikace se smazání synchronizuje. IndexedDB a cache zůstanou přístupné offline i po odhlášení. Používejte pouze na zamčených osobních zařízeních. Nezaměňujte účet na stejném originu.

## Větev cookbook-test

Pouze pro Workers Preview. Nikdy nespouštějte wrangler deploy nad touto konfigurací ani neslučujte tuto větev přímo do main. Cloudflare Builds pro vedlejší větev používá npx wrangler preview. V konfiguraci previews je pouze TEST_DB pro cookbook-staging. Při chybějícím či nejednoznačném propojení aplikace vrací 503. Lokální testy používají wrangler.local.toml.

V nové testovací D1 spusťte jednotlivě migrations/0001.sql a migrations/0002.sql. V Google Auth Platform povolte jako JavaScript origin přesnou stabilní HTTPS adresu náhledu bez cesty. Bez nastavení přístupu odpoví aplikace 503. Zkontrolujte anonymní /api (401), vlastní přihlášení, zamítnutí jiného účtu a odhlášení. Testujte pouze se smyšlenými daty.

## Přenos až po schválení

Zastavte úpravy, exportujte JSON ze všech zařízení, vyřešte rozdíly a uschovejte soukromý ZIP Cookbook-data mimo repozitář. Původní IndexedDB se mezi doménami nepřenese. V prázdném profilu na počítači otevřete Účet a záloha → První přenos. Vyberte rozbalenou složku backup. První krok kontroluje přesně 160 unikátních ID, soubory, formát a v podporovaném prohlížeči dekódování obrázků. Při změně počtu nejprve znovu proveďte inventuru. Snapshot obsahuje recipes a SHA-256 JSON i fotografických data URL. Uložte ho soukromě. Ověřte obnovu importem JSON v izolované kopii. Vyberte tentýž snapshot ve druhém poli. Teprve potvrzení po porovnání povolí zápisy. Při přerušení vyberte stejné zdroje znovu. Rozdílná data zastaví přenos. Vždy porovnejte nový export z druhého zařízení podle ID, všech polí a fotografií. Ověřte chybějící snímky proti telefonům.

## Kapacita a návrat

[Workers Free](https://developers.cloudflare.com/workers/platform/pricing/) 100 000 požadavků denně a 10 ms CPU na volání. [D1 Free](https://developers.cloudflare.com/d1/platform/pricing/) 5 milionů čtených a 100 000 zapsaných řádků denně, 5 GB celkem. [Limity](https://developers.cloudflare.com/d1/platform/limits/) 500 MB na DB a 2 MB na řádek. Sledujte Analytics, CPU při dávkách fotografií a růst historie. Každá aktivní karta kontroluje změny každou minutu. R2 se nepoužívá. Reálné limity účtu a Google na konkrétní adrese ověřte před přechodem.

Při problému zastavte změny, exportujte každé zařízení, uchovejte D1 i ZIP. Vraťte se na původní Pages po kontrole rozdílů. Nové změny se na Pages samy nepřenesou. Pro obnovu starší revize přečtěte versions podle id a rev v soukromé konzoli a po kontrole obnovte jako novou revizi v oddělené kopii. Token původní aplikace odvolejte až po schváleném přechodu.

Pro přihlášení nastavte v soukromé cookbook-staging jediný řádek tabulky preview_login se sloupci email (Gmail majitelky) a client_id (veřejné ID webového klienta). Pouze přes D1 Studio. Nezadávejte klientské tajemství. Chybějící či vícenásobný záznam zablokuje vstup. Přístup k D1 umožňuje změnit povolený účet, proto přístup ke správě databáze vyhraďte majitelce.

## Etapa 1A – vývojová větev dev/safe-trash

Koš je v Účet a záloha → Zobrazit smazané recepty. Lokální kopie v IndexedDB může obsahovat i poslední nesynchronizovanou úpravu. Cloudová kopie je poslední uložená verze před smazáním. Při výběru jedné kopie se existující aktivní recept nepřepíše. Běžný export obsahuje jen aktivní recepty. Koš není nezávislá záloha. Kopie v prohlížeči zůstávají i po odhlášení. Dokud čeká smazání uloženého receptu na potvrzení, obnova vyžaduje síť pro kontrolu revize.

GET /api/trash vrací údaje o aktuálně smazaných receptech. GET /api/{uuid}?rev=N čte konkrétní uloženou verzi. Obě cesty podléhají stejnému ověření vlastníka. PUT s recipe=null vyžaduje deleteId ve formátu UUID a shodnou aktivní revizi. Opakování chrání číslo revize, identifikátor operace se na serveru nearchivuje. Změna nevyžaduje změny schématu D1. Před testem aktualizovat všechny karty a zařízení. Staré klienty server při pokusu o smazání odmítne.

Návrat před nasazením znamená ponechat dosavadní náhled. Po případném nasazení nejprve zastavit zápisy a ověřit místní i cloudové kopie včetně čekajících změn. Nevracet starý synchronizační kód nad neúplným seznamem. Neodstraňovat data prohlížeče ani řádky historie.

## Etapa 1B – dev/device-privacy

Při novém přihlášení je výchozí sdílený režim na 15 minut. Server ověřuje celou relaci včetně označení režimu proti otisku v D1 a odmítá změny dat ve sdíleném režimu. Web v tomto režimu používá pouze paměť karty pro recepty, neotevírá IndexedDB ani neregistruje nový service worker. V prohlížeči zůstává stav režimu, čas skončení a po dobu relace HttpOnly cookie. Po použití se odhlaste, včetně účtu Google na cizím zařízení. Doporučené je soukromé okno.

Volba Moje zařízení povolí úpravy a offline kopii na vlastním zamčeném zařízení. Po odhlášení a vypršení relace se rozhraní zamkne. Lokální data včetně koše se nemažou ani nešifrují. Tento mechanismus nechrání před osobou s přístupem k souborům profilu, nástrojům pro vývojáře či škodlivému rozšíření. Nepoužívejte osobní režim na sdíleném zařízení. Po přihlášení znovu zaškrtněte Moje zařízení pro přístup k dřívějším místním změnám ve stejném profilu. Před odhlášením uložte rozpracované formuláře ve všech kartách.

Odhlášení offline uzamkne místní rozhraní. Po návratu připojení dokončete odhlášení tlačítkem a ověřte přihlašovací obrazovku. Serverová relace do té doby může být platná. Režimy nevyžadují změny schématu. Při prvním přechodu zavřete staré karty, obnovte aplikaci online a přihlaste se znovu. Před návratem ke starší verzi odhlaste všechny testovací relace, starší kód režimy nerozlišuje. Před nasazením ověřte na skutečném Safari návrat zpět, režim na ploše, odhlášení ze dvou karet a obnovení neodeslaných změn po přihlášení.

## 1C – větev dev/isolated-staging

Na této větvi má přednost tento postup. Původní cookbook-test a jeho D1 cookbook-staging zůstávají oddělené. Soubory s legacy-preview slouží pouze jako reference. Pro nové prostředí nepoužívat starý náhled, ruční wrangler deploy ani konfiguraci main.

1. V D1 SQLite Database vytvořit novou prázdnou databázi cookbook-lab v bezplatném tarifu. Pokud už jméno existuje, nejdřív ověřit účel a ID. Nezaměnit s cookbook ani cookbook-staging.
2. V Explore Data pouze v nové D1 spustit po jednom migrations/0001.sql, migrations/0002.sql a lab-settings.sql. Vložit jediný řádek do lab_settings se sloupci environment, email a client_id. Hodnoty jsou cookbook-lab-v1, Gmail majitelky a veřejné ID webového klienta Google. Nepřenášet relace ani recepty.
3. Po zveřejnění větve vytvořit samostatný Worker cookbook-lab. Nepoužívat New deployment pod cookbook. Připojit GitHub Builds pouze na dev/isolated-staging, zakázat preview ostatních větví. Jestli nabídka neumožňuje zvolit větev před prvním nasazením, nevystavovat main, začít samostatným prázdným Workerem a nastavit Builds následně. Omezit oprávnění sestavení, chránit větev před neprověřenými změnami.
4. Build command: npm ci && npm test && npm run build
   Deploy command: node staging.mjs --publish-lab
   Wrangler potřebuje vypsat D1 a nasadit testovací Worker. Při chybě oprávnění nebo výběru cíle zastavit. Nepřidávat do GitHubu přístupové údaje. Prosté spuštění výchozí konfigurace neváže žádnou databázi.
5. Ověřit název, skutečné ID D1 a LAB_DB, adresu https://cookbook-lab.ivonprojekt.workers.dev a přidat přesně tento origin v Google Auth Platform. Ověřit anonymní 401, účet vlastníka, zákaz jiného účtu, příznak Moje zařízení, odhlášení a syntetický recept. Doména má vlastní cookies i IndexedDB. Před přesunem dat porovnat počty a obnovitelnost záloh.
6. Pokud dojde k chybě, pozastavit sestavení jen nového Workeru a používat předchozí náhled pro testy. Nemazat databáze. Původní aplikace se nemění.

Lokální kontrola: npm run build && node staging.mjs --dry-run používá fiktivní ID. Netestuje oprávnění účtu ani vzdálenou D1. Kontrola názvu, adresy a značky v tabulce je obranou proti omylu, nenahrazuje izolaci oprávnění Cloudflare.

## Záloha LAB (pouze pro dev/isolated-staging, zapnuta při sestavení)

Pouze pro append-only versions bez změn rowid. Neprovádět VACUUM, ruční změny řádků ani prohazování databází. Při obnově zdroje, mezeře či porušení integrity pozastavit plán, zachovat dosavadní archiv a připravit nový. Archiv patří do stejného účtu a nenahrazuje nezávislý soukromý export. Obsahuje i starší a smazané recepty. Žádné automatické čištění. Sledovat velikost, CPU, řádky a chyby Cronu.

Po schválení vytvořit samostatnou prázdnou D1 cookbook-lab-archive. Jen v ní aplikovat oba příkazy z lab-archive.sql. Sestavení LAB používá labBackup=enabled přímo v staging.mjs, build variable LAB_BACKUP má přednost. Ověřit obě ID, trigger po pěti minutách a běhy Cronu. Jedna dávka obsahuje nejvýše 12 revizí. Při větších fotkách počítat s delším doháněním. Plán kopíruje celé revize a uzavírá bod obnovy při dosažení konce historie pozorovaného na začátku dávky. Kontrola v archivu:

    SELECT * FROM lab_complete_v1 ORDER BY through_seq DESC LIMIT 3;

Porovnat s SELECT MAX(rowid) FROM versions v LAB. Čas posledního bodu se nemění, pokud nejsou změny. K zastavení nastavit LAB_BACKUP=disabled, znovu sestavit a zkontrolovat odstranění triggeru. Při potížích ponechat obě D1.

Obnova mimo web na důvěryhodném soukromém počítači s Node 24 a sqlite3. Použít čerstvou prázdnou složku mimo Git, exportovat výhradně vlastní archiv (Cloudflare D1 export SQL), nepoužívat SQL od třetích stran. Vytvořit novou lokální databázi, nikdy neotevírat aktivní D1 pro zápis.

    sqlite3 archive.sqlite < archive.sql
    node /cesta/ke/Cookbook/restore-lab.mjs archive.sqlite restored.json

Volitelný poslední parametr je číslo dokončeného bodu through_seq. Obnova zkontroluje pořadí, SHA-256, UUID, revize, validaci aktivních i starých verzí a počet aktivních receptů. Při chybě zastaví export. Otisky chrání před náhodným poškozením, nikoli před úmyslným přepsáním databáze i otisků. JSON obsahuje aktivní recepty daného bodu. Ponechat také originál archivu pro historii. Nejprve ověřit JSON v oddělené kopii a porovnat s ruční zálohou po UUID. Přihlašovací údaje a relace nejsou součástí archivu.

## 2A pouze dev/inventory

[Postup pro nové schéma a archiv](INVENTORY.md). Vzdálené prostředí neměnit před schválením.
