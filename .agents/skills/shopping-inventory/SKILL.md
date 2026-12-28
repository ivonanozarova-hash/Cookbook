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
