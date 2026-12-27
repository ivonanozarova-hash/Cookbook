# Kuchařka na Cloudflare

Větev pro kontrolu. Produkční větev GitHub Pages ponechte beze změn. Pro Cloudflare používejte vlastní větev, aby sloučení do main nezměnilo GitHub Pages. Ve Workers Builds zkontrolujte produkční větev a vypněte sestavování ostatních větví, dokud není připraven oddělený testovací Worker.

## Lokální ověření

Node 24, npm ci, npm run build, npm test. Test používá dočasnou D1 přes Wrangler a generované recepty. Volitelná proměnná CHECK_FILE ukazuje na soukromé JSON pole 160 receptů mimo repozitář. Nepoužívejte ji ve veřejném CI. Příkaz npx wrangler deploy --dry-run pouze sestaví balíček. Bez Access jsou aplikace i API uzavřené.

## Nastavení v účtu

1. V Zero Trust zvolte Free, nastavte název týmu a v nastavení přihlašování povolte One-time PIN. V Workers & Pages u cílového Workeru otevřete Settings → Domains & Routes a u adresy workers.dev zapněte Cloudflare Access. Alternativně přidejte v Access → Applications aplikaci Self-hosted pro přesný vlastní hostname se všemi cestami. Vypněte ostatní veřejné adresy a preview URLs.
2. V Access → Applications u této aplikace ponechte pouze Allow → Include → Emails s jedinou vlastní adresou. Odeberte široká pravidla a Bypass. Vyberte One-time PIN, nastavte délku relace a zkopírujte Application Audience (AUD) Tag.
3. Ve Workeru v Settings → Variables and Secrets přidejte tři hodnoty typu Secret. TEAM je jen část před .cloudflareaccess.com, AUD je zkopírovaný tag a OWNER je stejný e-mail jako v pravidle. Neukládejte je do GitHubu. Klíče pro ověření podpisu načítá Worker z Access.
4. Ve Storage & Databases → D1 vytvořte prázdnou databázi cookbook. V její konzoli spusťte jednou obsah migrations/0001.sql. Do wrangler.toml místo nul patří UUID databáze, které není přístupovým klíčem. Vazba má jméno DB. Pro test použijte jiné jméno Workeru i databáze, vlastní Access aplikaci a odpovídající AUD. Zachovejte samostatné konfigurace mimo veřejný Git.
5. Přístup k účtu lze ponechat výhradně majiteli. Na důvěryhodném počítači použijte npx wrangler login přes prohlížeč. Při delegování použijte dočasný účet s přístupem jen k vybranému Cloudflare účtu a oprávněními Workers Scripts Edit a D1 Edit. Nastavení Access může provést majitel. Neposílejte heslo, kód ani API token do chatu.

## Přechod až po schválení

- Nejprve ověřte oddělený testovací Worker s vymyšlenými daty, zamítnutí cizího účtu a přihlášení ve dvou prohlížečích. Produkční nasazení přes Workers Builds nebo npx wrangler deploy proveďte až po schválení a kontrole cílového účtu, Workeru a D1. Wrangler spustí npm run build.
- Na všech zařízeních exportujte JSON ze staré aplikace, dořešte rozdíly a zastavte úpravy. Staré IndexedDB je na jiné doméně. Stáhněte aktuální soukromý Cookbook-data jako ZIP z GitHubu a rozbalte mimo pracovní strom. Původní zálohu uchovejte.
- V nové aplikaci zvolte Účet a záloha → První přenos z Cookbook-data a vyberte složku backup. Použijte desktopový prohlížeč s výběrem složky. Import kontroluje celý manifest, zapisuje jen chybějící ID a každý recept znovu načte a porovná. Při výpadku vyberte stejnou složku znovu. Při rozdílu zastaví zápis. Počet 160 je pojistka pro tuto migraci.
- Na druhém zařízení zkontrolujte počet, fotografie, poznámky, hodnocení a export JSON. Synchronizace běží při otevření, návratu, připojení, po změnách a každou minutu v aktivní kartě. Při konfliktu vyberte Synchronizovat. Smazání se přenáší mezi zařízeními. Offline kopie v IndexedDB zůstane i po odhlášení. Na sdíleném zařízení aplikaci nepoužívejte.
- Historie v D1 roste s každou úpravou. Sledujte spotřebu Free a pravidelně ukládejte soukromý export. Při problému zastavte úpravy, exportujte místní změny, vraťte předchozí verzi Workeru a zachovejte databázi. Pro obnovu projděte versions podle id a rev a obnovte ověřený obsah jako novou revizi. Původní GitHub Pages zůstává dostupné, nové změny do něj automaticky nepřecházejí.
