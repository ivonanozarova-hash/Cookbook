# Kuchařka na Cloudflare

Přihlášení používá Google Identity Services s veřejným ID webového klienta. V Google Auth Platform zaregistrujte přesný HTTPS origin Workeru bez cesty a koncového lomítka. Přesměrování ani klientský tajný klíč nejsou potřeba. Při testovacím režimu přidejte majitele jako testovacího uživatele. Nepožadujte oprávnění k Disku ani Gmailu.

V privátním nastavení Workeru zadejte GOOGLE_CLIENT_ID a OWNER (jediný povolený ověřený Gmail). Nikdy neukládejte osobní údaje do tohoto repozitáře. Aplikace bez konfigurace odmítne požadavek. Cookie relace platí 7 dní, její otisk se ukládá do samostatné tabulky sessions. Odhlášení ukončí aktuální relaci. Offline kopie v IndexedDB zůstává na zařízení.

## Nasazení

Použijte Node 24, npm ci, npm run build a npm test. V nasazovací kopii nahraďte nulové UUID v konfiguraci vlastním ID D1. Pro novou databázi použijte migrations/0001.sql a migrations/0002.sql, pro existující schéma versions pouze 0002. Před nasazením zachovejte předchozí verzi Workeru a ověřte, že žádný jiný build tuto verzi nepřepíše. Po nasazení zkontrolujte anonymní /api (401), přihlášení majitele, zamítnutí jiného účtu a odhlášení. GitHub Pages ponechte na původní větvi.

- Na všech zařízeních exportujte JSON ze staré aplikace, dořešte rozdíly a zastavte úpravy. Staré IndexedDB je na jiné doméně. Stáhněte aktuální soukromý Cookbook-data jako ZIP z GitHubu a rozbalte mimo pracovní strom. Původní zálohu uchovejte.
- V nové aplikaci zvolte Účet a záloha → První přenos z Cookbook-data a vyberte složku backup. Použijte desktopový prohlížeč s výběrem složky. Import kontroluje celý manifest, zapisuje jen chybějící ID a každý recept znovu načte a porovná. Při výpadku vyberte stejnou složku znovu. Při rozdílu zastaví zápis. Počet 160 je pojistka pro tuto migraci.
- Na druhém zařízení zkontrolujte počet, fotografie, poznámky, hodnocení a export JSON. Synchronizace běží při otevření, návratu, připojení, po změnách a každou minutu v aktivní kartě. Při konfliktu vyberte Synchronizovat. Smazání se přenáší mezi zařízeními. Offline kopie v IndexedDB zůstane i po odhlášení. Na sdíleném zařízení aplikaci nepoužívejte.
- Historie v D1 roste s každou úpravou. Sledujte spotřebu Free a pravidelně ukládejte soukromý export. Při problému zastavte úpravy, exportujte místní změny, vraťte předchozí verzi Workeru a zachovejte databázi. Pro obnovu projděte versions podle id a rev a obnovte ověřený obsah jako novou revizi. Původní GitHub Pages zůstává dostupné, nové změny do něj automaticky nepřecházejí.