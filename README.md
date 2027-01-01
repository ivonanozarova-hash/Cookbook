> Vývoj 2A na dev/inventory má vlastní [návod a omezení](INVENTORY.md). Bez změn běžícího LAB.

> Tato větev je zkušební verze pro Workers a D1. Postup je v [CLOUDFLARE.md](CLOUDFLARE.md). Následující návod pro GitHub Pages platí pouze pro původní main.

# Cookbook

Osobní kuchařka v češtině, vínová a krémová. Bez dalšího účtu či externí databáze.

## Bezplatné nasazení
1. V nastavení repozitáře Cookbook změňte viditelnost na Public. Repozitář obsahuje pouze kód, nikdy do něj nevkládejte recepty ani přístupové klíče.
2. Settings → Pages → Deploy from a branch → main → / (root) → Save.
3. Po nasazení otevřete https://ivonanozarova-hash.github.io/Cookbook/ v Safari a z nabídky sdílení přidejte na plochu. První načtení vyžaduje internet; po instalaci service workeru může aplikace fungovat offline.
4. Recepty a fotografie jsou uloženy v IndexedDB v konkrétním prohlížeči/instalaci. Smazání dat webu může odstranit recepty. Export JSON je dostupný v nabídce Účet a záloha.

## Soukromé zálohy na GitHubu (volitelné)
1. Založte u stejného účtu soukromý repozitář Cookbook-data a inicializujte jej pomocí Add README.
2. V GitHub Settings → Developer settings → Personal access tokens → Fine-grained tokens vytvořte token s omezenou platností, přístupem pouze k Cookbook-data a Repository permissions → Contents: Read and write (Metadata: Read).
3. Token vložte pouze do důvěryhodné nasazené aplikace, do pole Účet a záloha. Volba zapamatování ukládá token do localStorage. Na sdíleném zařízení ji nepoužívejte. Neposílejte jej v chatu ani do repozitáře. Pokud je kompromitován, ihned jej zrušte.
4. Zálohovat na GitHub uloží snapshot receptů po jednotlivých souborech a jedním commitem. Nezměněné soubory se znovu neposílají. Aplikace ověří, že cílový repozitář je soukromý. Staré verze zůstávají v historii.
5. Obnovit z GitHubu stáhne aktuální snapshot a doplní chybějící recepty a fotografie. Před obnovou je vhodné exportovat místní data. Po připojení může probíhat automatická synchronizace; před zálohou z jiného zařízení vždy ověřte, že máte nejnovější recepty.

Fotografie se zmenšují na nejvýše 1000 px delší strany. Přepočet porcí funguje pro množství zapsaná číslem na začátku řádku, ne pro všechny zlomky a slovní množství. GitHub a prohlížeče mají limity úložiště; doporučujeme i nezávislý export JSON do Souborů.

## Stav
Zdrojový kód připraven; nasazení a praktický test na iPhonu a s reálným GitHub tokenem jsou ještě potřeba. Před ostrým používáním ověřte uložení, offline režim a obnovu z testovací zálohy.
