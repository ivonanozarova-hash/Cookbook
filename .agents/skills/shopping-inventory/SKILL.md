---
name: shopping-inventory
description: Použij při evidenci domácích zásob, kontrole trvanlivosti, tvorbě nákupního seznamu z receptů či jídelníčku a práci s dostupným Košík.cz konektorem.
---
# Zásoby a nákupy
## Postup
1. Načti aktuální potvrzené zásoby: název, množství, jednotka, stav, volitelně datum spotřeby a skladování. Rozliš potvrzené množství a odhad, neznámé není nula.
2. Z plánovaných receptů agreguj skutečnou potřebu surovin podle porcí. Normalizuj názvy pouze při skutečné zaměnitelnosti. Převáděj kompatibilní jednotky (kg/g, l/ml); kusy na gramy či objem na hmotnost jen s doloženým převodem.
3. Odečti pouze dostupné potvrzené zásoby, zohledni rezervace a plánované použití. Při nejasném množství označ položku ke kontrole. Nikdy nezapočítej tutéž zásobu dvakrát.
4. Navrhni nákupní množství, případně balení a očekávaný přebytek. Rozliš požadované množství od velikosti balení. Zvaž trvanlivost, cenu a využití zbytku.
5. Pokud je žádána nabídka Košík.cz, použij dostupný autorizovaný konektor a ověř aktuální ceny a dostupnost. Náhrady s odlišným složením nebo alergeny nevybírej tiše. Pokud konektor není dostupný, vytvoř seznam a označ ceny jako neověřené.
6. Košík měň jen na výslovnou žádost; objednávku potvrď až po výslovném souhlasu s konkrétním obsahem a cenou. Nezapisuj plánovaný nákup jako skutečný příjem zásob ani plánované jídlo jako spotřebu.
7. Po potvrzeném nákupu nebo spotřebě aktualizuj autorizovanou evidenci s možností opravy a historií. Při selhání zápisu neoznačuj operaci za dokončenou.
## Výstup
Nákupní seznam podle oddělení, potřebné množství, zásoba, množství k dokoupení, případná balení/ceny a nejistoty. Odděleně návrhy využití přebytků a stav skutečných změn.
## Akceptační scénáře
- Potřeba 500 g, zásoba 200 g: nákup 300 g před zaokrouhlením na balení.
- Dva recepty sdílejí zásobu: odečíst ji pouze jednou.
- Zásoba v kusech, požadavek v g bez převodu: označit k ověření.
- Nákupní návrh bez schválení: žádná objednávka a žádný odpis zásob.

## Rezervy, příjem a spotřeba
- Načti minimální rezervy ze soukromého nastavení. Odděl minimum od aktuálního množství; neznámý stav neznamená nulu. Nákupní potřebu stanov jako množství nutné pro plán a zachování minima po jeho realizaci, bez dvojího započítání. Sdílené minimum pro skupinu zaměnitelných výrobků vyhodnoť souhrnně v kompatibilních jednotkách.
- Rezervy rotuj podle trvanlivosti; přednostně využívej bezpečné otevřené a starší položky. Potraviny mimo hlavní jídla zahrň do potřeby, pokud je uživatel plánuje.
- Importuj pouze skutečně doručené položky objednávky. Eviduj stabilní ID zdroje, objednávky a položky, skutečné množství, jednotku, datum a případné náhrady. Stejnou položku při opakovaném importu nepřičítej; opravu eviduj jako rozdílový pohyb. Neznámou velikost balení ani aktuální stav nedoplňuj odhadem bez označení.
- Potvrzené uvaření dávky odečte suroviny na celou dávku jednou a vytvoří evidenci hotových porcí. Potvrzené snědení hotové porce sníží počet hotových porcí a zaznamená příjem, nikoli znovu suroviny. U jídla připraveného a snědeného najednou lze obě události potvrdit společně. Změny receptu, odpad a ruční korekce eviduj jako samostatné opravitelné pohyby.
- Každý pohyb má unikátní identifikátor; při opakování, souběhu či výpadku ověř historii a aktuální verzi. Aktualizaci zásoby a historie proveď atomicky, pokud to úložiště podporuje; jinak zajisti bezpečné obnovení bez duplicit. Při nejasnostech zastav dotčený zápis, neumožni tiché záporné zásoby. Ověř výsledek čtením.
- Automatická kontrola objednávek je možná jen při dostupném autorizovaném zdroji a skutečně aktivním plánovači či ověřeném doručovacím triggeru. Nezaměňuj návrh automatizace za její aktivaci. Při nedostupnosti použij potvrzený ruční import. Nikdy automaticky neobjednávej.
## Další akceptační scénáře
- Opakovaný import doručené objednávky: nulový druhý přírůstek.
- Objednáno více než doručeno: započítat pouze dodané množství.
- Dvě porce uvařené najednou, druhá snědená zítra: jeden odpis surovin, dvě evidence konzumace.
- Rezerva 5, potvrzená zásoba 6, plán spotřeby 3: dokoupit 2 před zaokrouhlením na balení.
- Neznámá zásoba nebo neověřená velikost balení: požadavek na ověření, žádná vymyšlená hodnota.
