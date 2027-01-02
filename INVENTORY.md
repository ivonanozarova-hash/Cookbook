# Domácí zásoby · vývoj 2A

Větev dev/inventory vychází z LAB 94e86e5. Kód byl připraven pro oddělené lokální testy. Skript staging.mjs dál povoluje nasazení pouze z původní větve. Nespouštějte ho pro publikaci zásob.

## Ověření

Node 24, npm ci, npm test a npm run build. V kořeni spusťte python tests/import_csv.py. V dist spusťte python ../tests/inventory.py, python ../tests/mobile.py a python ../tests/phone.py s Python Playwright a Chromium v /usr/bin/chromium. Testy používají dočasné D1 a mobilní Chromium se simulovaným API. Samostatně ověřte Safari, režim na ploše, Google přihlášení a dvě skutečná zařízení.

## Použití

Domácí zásoby otevřou stav ze serveru. Nová potravina je jedna šarže. Minimum a krizová mez patří této šarži. Pro součet vytvořte skupinu a vyberte ji při založení či opravě každého člena. Převody platí jen mezi g a kg nebo ml a l. Odhad nebo neznámý člen označí součet k ověření. U neznámého množství nejdřív použijte Opravit. Upozornění na datum spotřeby se zobrazí tři dny předem podle místního dne. Po datu spotřeby zůstává položka v evidenci až do odpisu. Součet evidovaného množství není posudek bezpečnosti potravin.

Příjem, spotřeba a odpad mění množství v uvedené jednotce. Oprava nastaví nový stav. Při ztrátě spojení před dalším pokusem načtěte stav a porovnejte historii. Nové ruční potvrzení má nové ID. Kontrola změn jednou za minutu při otevřeném dialogu upozorní na novější revizi. Rozpracované formuláře se samy nepřepisují. Načíst znovu je zahodí. Zásoby a profil vyžadují internet. Sdílený režim umožňuje čtení. Soukromá data nejsou v cache zásob ani v exportu receptů.

## Jednorázový přenos

1. Přerušte úpravy v tabulce. Uchovejte soukromou kopii celého sešitu včetně vzorců a ověřte její obnovu. Převod pracuje se zobrazenými hodnotami. Všechny soubory uložte mimo Git.
2. Stáhněte šest listů jako CSV UTF-8 oddělené čárkami. Soubory pojmenujte přesně podle názvů listů s koncovkou .csv. Spusťte python sheets.py /soukroma/slozka. Skript ověří hlavičky podle přečteného sešitu, zachová pořadí neprázdných řádků a vytvoří nový preview.json. Nikdy nezveřejňujte ani tento soubor.
3. V prázdných zásobách otevřete JSON do 780 000 bajtů. Porovnejte řádky, počty, minima, místa, datum (ISO nebo d. m. rrrr) a jednotky. Neznámá skladová jednotka zastaví přenos. Prázdné množství nebo Ověřit množství znamená neznámý stav. Čísla se stavem OK či Vyčerpáno jsou považována za potvrzená, ostatní za odhad. Před potvrzením ověřte tento předpoklad. Původní řádky zůstávají v archivu.
4. Pět dalších listů zůstane ke čtení bez vlivu na množství, profil nebo plán. Chybějící či nepodporované jednotky v seznamu a historii se zobrazí ke kontrole. Nákupy z historie znovu nepřijímejte. Před budoucí synchronizací objednávek určete časovou hranici počátečních zásob a spárujte historická ID.
5. Teprve po ověření záloh a výslovném rozhodnutí o migraci potvrďte. Celá dávka má jednu revizi. Server odmítne druhou migraci i import do neprázdných zásob. Znovu načtěte a porovnejte všechny stavy i archiv. Zdroj ponechte jen ke čtení.

## Úložiště, záloha a návrat

V nové izolované testovací D1 použijte kromě schématu LAB inventory.sql. Stejné inventory.sql aplikujte v oddělené archivní D1 vedle lab-archive.sql. Do archivu nepatří sessions ani lab_settings. planning.sql je samostatný návrh pro lokální ověření, není součástí běhu. Žádné změny versions. Jediným zdrojem zásob je inventory_events v pracovní D1. Revize je současně pořadové číslo. Jediný INSERT s unikátní revizí a ID operace uloží změnu i historii. GET /api/inventory přehraje celý deník, PUT vyžaduje stejný Origin, JSON, osobní relaci, rev, UUID operation, type, value a u pohybu id šarže. Konflikt vrací 409. Při růstu historie poroste doba přehrání i počet čtených řádků. Před dlouhodobým nasazením změřte limity Workers a připravte průběžné kontrolní body a stránkování.

Po schváleném nasazení s archivem plán přenese až tři revize zásob za běh a porovná zapsané řádky. Kontrolujte SELECT count(*), max(rev) FROM inventory_events v obou D1 a nezávisle stav receptů dle CLOUDFLARE.md. Body obnovy jsou samostatné. Při zastavených zápisech porovnejte úplné exporty. Archiv ve stejném účtu nenahrazuje nezávislou zálohu.

Ze soukromého SQL exportu vlastní archivní D1 vytvořte novou lokální SQLite jako v CLOUDFLARE.md. V soukromé složce mimo Git spusťte s absolutní cestou ke skriptu

    node inventory-backup.mjs backup archive.sqlite inventory.json
    node inventory-backup.mjs restore inventory.json verified.sqlite
    node inventory-backup.mjs backup verified.sqlite checked.json
    cmp inventory.json checked.json

Skript kontroluje pořadí, SHA-256, přehratelnost a shodu obnovených řádků. Výstupy musí být nové. Výsledek je samostatná tabulka zásob v nové lokální DB. Zahrnuje profil, objednávky i importované listy. Zvlášť obnovte recepty dle CLOUDFLARE.md, porovnejte ID, fotografie a historii. Při chybě zastavte zápisy a zachovejte obě DB i exporty. Vraťte aplikaci na původní sestavení LAB, které novou tabulku nepoužívá. Nespouštějte souběžnou editaci tabulky ani druhé kopie.

## Budoucí propojení

[Košík MCP](https://www.kosik.cz/stranky/mcp-server) zveřejňuje https://mcp.kosik.cz/mcp/. Konektor v tomto chatu nabízí historii a detail objednávky. Oprávnění Workeru, registrace klienta, pole skutečné dodávky, stabilita ID náhrad ani automatické události nebyly ověřeny. Nepřenášet cookies ChatGPT. Samostatné povolení poskytovatele a pouze čtecí přístup ověřit před automatizací. Do té doby kontrolovat doručení ručně.

Příkaz Doručeno pro existující šarži přijímá value se source kosik, order, line, date v ISO, confirmed true, delivered jako skutečné celkové množství, unit a volitelně packSize, packUnit a replacement. Před potvrzením zkontrolujte náhradu a přiřazení šarže. Velikost balení se znovu nenásobí. Oprava dodávky pro stejný klíč mění zásobu rozdílem. Serverová logika je připravená pro jednotlivé řádky. Rozhraní pro objednávky a automatické načítání zatím chybí.

[OpenAI Help](https://help.openai.com/en/articles/12584461-connecting-custom-mcp-servers-in-chatgpt) uvádí plnou podporu vlastního MCP na webu pro Business a Enterprise/Edu. Zápisy na Plus ani na iPhonu nejsou ověřené. Přechodně sdílet ručně jen vybrané potřebné údaje bez identifikátorů účtu, návrhy z chatu zkontrolovat a potvrdit v aplikaci. Není třeba placené OpenAI API. Budoucí samostatná brána OAuth s krátkou platností a kontrolou cílového serveru musí oddělit čtení receptů, profilu a zásob od schválených zápisů plánu, doručení, vaření, deníku a oprav. Každý zápis vázat na konkrétní náhled, revizi a jednorázové ID. Bez nákupních a platebních oprávnění.

planning.sql váže strukturované řádky na UUID a revizi receptu. Text zůstává ve versions. Potřeba se škáluje poměrem porcí. Součet potřeby a minima se sníží o potvrzené bezpečné zásoby po rezervacích, skupinové minimum použít jednou. Při potvrzení vaření bude nutné atomicky uvolnit rezervace, odepsat celou dávku a uložit porce a výživu. Konzumace používá pouze dávku. Před aktivací doplnit kontrolu překročení zbývajících porcí, transakce, zálohování nových tabulek a testy. Neznámá výživa zůstane NULL.

## Online zkouška bez vzdálených služeb

Po sestavení spusťte z kořene python tests/online.py s OpenSSL, Playwright a Chromium. Test spustí Worker přes místní HTTPS adaptér pouze na 127.0.0.1 s dočasným certifikátem a lokální Wrangler D1. Testovací relace vloží do dočasné databáze. Kontroluje dva nezávislé profily prohlížeče, odmítnutí souběžného zápisu, výpadek sítě, návrat připojení, načtení profilu, přístup po vypršení relace, sdílený režim, původ požadavku, cache a odhlášení. Skutečné přihlášení Google a důvěryhodný certifikát veřejné domény se ověřují až na odděleném hostingu.

Minutová kontrola volá autorizované GET /api/inventory/revision. Čte poslední revizi přes primární klíč a vrací pouze její číslo. Otevření a ověření zápisu nadále čtou celý deník. V administraci před nasazením ověřte Workers Free, zbývající kvóty účtu a využití CPU. [Workers Free](https://developers.cloudflare.com/workers/platform/pricing/) uvádí 100 000 požadavků denně a 10 ms CPU na volání. [D1 Free](https://developers.cloudflare.com/d1/platform/pricing/) uvádí 5 milionů přečtených a 100 000 zapsaných řádků denně a 5 GB celkem. Vyčerpání denního limitu D1 Free zastaví dotazy do obnovení kvóty. Při nejasném tarifu nenasazovat.

## Samostatný Worker pro dev/inventory

Tento postup má pro nový testovací Worker přednost před pokyny pro původní LAB. Pouze do cookbook-inventory-lab patří migrations/0001.sql, migrations/0002.sql, inventory.sql a inventory-settings.sql. Namísto lab_settings používá inventory_settings s jedním řádkem pro cookbook-inventory-lab-v1, Gmail vlastníka a veřejné ID webového klienta Google. Klientské tajemství se nepoužívá. Přidejte v Google Auth Platform autorizovaný JavaScript origin https://cookbook-inventory-lab.ivonprojekt.workers.dev a ponechte původní origin.

V odděleném Workers Builds projektu cookbook-inventory-lab nastavte pouze dev/inventory, vypněte sestavování ostatních větví. Použijte Node 24, build proměnnou INVENTORY_D1_ID s přesným ID nové D1, build npm ci && npm test && npm run build a deploy node inventory-deploy.mjs --publish-inventory. Ověřte jméno, větev, tarif a oprávnění ještě před prvním nasazením. Bez správného nastavení zůstane služba nedostupná. Lokální kontrola npm run build && node inventory-deploy.mjs --dry-run používá fiktivní ID.

Po nasazení ověřte anonymní 401 na /api/inventory, účet majitelky, zamítnutí jiného účtu a odhlášení. Tento Worker nemá napojený archiv ani Cron. Nepřipojujte archiv původního LAB. Používejte pouze syntetické zásoby a recepty do zavedení a ověření vlastní zálohy. Při problému zastavte sestavení nového Workeru a ponechte obě prostředí oddělená.
