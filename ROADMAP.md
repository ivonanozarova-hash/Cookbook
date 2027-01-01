# Plán vývoje kuchařky

Stav k 28. 12. 2026: soukromý manifest Cookbook-data obsahuje 160 ID receptů (ověřeno přes GitHub). Úplnost fotografií nebyla ověřena. Cloudflare Worker cookbook a propojení s GitHubem byly dříve zobrazeny v administraci; funkčnost produkčního nasazení a databáze není potvrzena.

## Fáze 1 — Stabilní kuchařka (priorita)
- [x] Veřejný repozitář aplikace, soukromý repozitář dat.
- [x] Import/export JSON, místní uložení a základní filtry v původní aplikaci.
- [ ] Inventura 160 receptů, fotografií, hodnocení a poznámek; kontrola duplicit.
- [ ] Cloudflare D1 a bezpečné serverové API; R2 podle potřeby.
- [ ] Přihlášení a autorizace vlastníka; žádné dlouhodobé tokeny v klientu.
- [ ] Automatická synchronizace s kontrolou verzí, bezpečný offline režim.
- [ ] Nedestruktivní migrace na zkušební prostředí; ověření dat, exportu a obnovy.
- [ ] Testování iPhone/Safari/PWA a počítač; produkční přechod po schválení.
- [ ] Doplnění chybějících fotografií a pravidelná soukromá záloha.

## Fáze 2 — Jídelníček a zásoby
- [ ] Evidence domácích zásob, množství, jednotek a volitelné trvanlivosti.
- [ ] Týdenní plán s porcemi, kcal a bílkovinami, možnost alternativních receptů.
- [ ] Pravidla: obědy ve všední dny na 1–2 dny, o víkendech obvykle mimo domov (nastavitelné, nikoli pevně zakódované).
- [ ] Nákupní seznam po odečtení zásob; sloučení jednotek pouze tam, kde je převod spolehlivý.
- [ ] Volitelné propojení s Košík.cz přes dostupné autorizované nástroje; žádné automatické objednání bez souhlasu.
- [ ] Uživatelský test plánování a výpočtů.

## Fáze 3 — Výživový asistent
- [ ] Propojení jídelního deníku a skutečně snědených porcí.
- [ ] Úbytek zásob až po potvrzení spotřeby; opravy a historie.
- [ ] Doporučení podle denního příjmu a preferencí; originální a odlehčené varianty odděleně.
- [ ] Přehled energie a makroživin, označení odhadů.
- [ ] Volitelná AI automatizace bez neodsouhlasených nákladů.

## Kritéria dokončení
Každá fáze musí mít ověřitelné testy, soukromí, kontrolu nákladů a možnost obnovy. Změny plánovaných funkcí schvaluje vlastník. Nejdříve dokončit fázi 1; další fáze nesmějí ohrozit existující data.

## 2A v samostatné větvi

Lokálně implementované zásoby, profil, náhled CSV přes JSON a obnova. Zbývá ověřit izolované nasazení, skutečný snapshot, Safari a integrace. Viz [stav 2A](INVENTORY.md).
