---
name: cookbook-recipe-curation
description: Zpracování receptů, bezpečné doplňování osobní kuchařky a podklady pro jídelníček.
---

# Metodika práce s recepty

## Zdroje
- Z fotografie přepiš název, suroviny, množství, postup, porce a čas. Oříznuté či nečitelné části označ; nevymýšlej chybějící původní údaje.
- Z webu a sociálních sítí ověř dostupný zdroj, zachovej odkaz a autora v poznámkách. Postup formuluj vlastními slovy v češtině. Nedostupný originál nenahrazuj neoznačenou rekonstrukcí.
- Vlastní návrhy a adaptace označ. Používej gramy, ml a °C s přiměřenou přesností; rozlišuj suchou a uvařenou hmotnost.
- Uváděj relevantní bezpečnostní upozornění (drůbež, konzervace apod.); neuváděj neověřené doby skladování.

## Záznam
- Kategorie: Snídaně, Svačiny, Obědy, Večeře, Dezerty, Polévky, Pečivo, Ostatní.
- Stabilní UUID; před zápisem ověř manifest, názvy a podobné recepty. Pracovní pořadové číslo není databázové ID.
- Pole podle ARCHITECTURE.md. ingredients a steps jsou v aktuálním JSON řetězce s položkami oddělenými novým řádkem; tags jsou čárkou oddělený řetězec. Poznámky obsahují zdroj a nejistoty.
- Kalorie a bílkoviny na definovanou porci, nikoli celý recept; u omáček a příloh uveď rozsah. Odhady označ, neznámé hodnoty ponech null. Hodnocení autora nezaměňuj za hodnocení uživatelky.
- Fotografie: vlastní snímek nebo dostupný originál s příslušným oprávněním; generovaný náhled označ jako ilustrační. Aktuální aplikace vyžaduje photo jako data:image/jpeg, png nebo webp s base64 a délkou pod 1 500 000 znaků. Bez obrázku ponech pole prázdné.
- Pouze přidávej nové recepty a doplňuj chybějící fotografie. Chraň stávající hodnocení, poznámky, fotografie a úpravy.

## Zápis a ověření
Zapisuj pouze do autorizovaného soukromého úložiště. U GitHub zálohy atomicky aktualizuj nové soubory a manifest s kontrolou předchozího head. Při souběžné změně načti aktuální stav znovu; nikdy nepoužívej force push. Ověř manifest, jedinečnost ID a obsah přidaných souborů. Uveď skutečný počet přidaných receptů, chybějící fotografie, odhady a stav stažení do klienta.

## Jídelníček
Kuchařka je inspirace, nikoli omezení. Plánuj podle dostupných zásob, preferencí a nastavitelných kalorických a proteinových cílů. Nabízej nové recepty a chuťově smysluplné lehčí varianty. Obědy na 1–2 dny, nikoli automaticky na 3; zohledni víkendy mimo domov. Nákupní seznam odečítá pouze skutečně evidované zásoby. Neobjednávej bez potvrzení. Osobní cíle a zdravotní údaje neukládej do veřejného repozitáře.
