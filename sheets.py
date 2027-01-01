"""Convert six UTF-8 Google CSV exports into a private preview file."""
import csv, json, os, sys
from pathlib import Path

headers = {
    'Domácí zásoby':'Potravina|Množství|Jednotka|Umístění|Spotřebovat do|Min. zásoba|Stav|Aktualizováno|Poznámka',
    'Jídelníček':'Datum|Jídlo|Název receptu|Porce|kcal / porce|B (g)|T (g)|S (g)|Stav|Odkaz / poznámka',
    'Nákupní seznam':'Potravina|Množství|Jednotka|Balení / produkt|Odhad Kč|Stav|Poznámka',
    'Historie nákupů':'Datum doručení|ID objednávky|Potravina|Množství|Jednotka|Cena Kč|Poznámka',
    'Historie spotřeby':'Datum|Potravina|Množství|Jednotka|Důvod / jídlo|Poznámka',
    'Nastavení':'Parametr|Hodnota|Poznámka'
}

def convert(folder):
    result = {}
    for tab, header in headers.items():
        with (folder / (tab+'.csv')).open(encoding='utf-8-sig', newline='') as f:
            rows = csv.reader(f, strict=True)
            keys = header.split('|')
            if next(rows, []) != keys:
                raise ValueError(tab+' – odlišné sloupce')
            result[tab] = [r for r in rows if any(s.strip() for s in r)]
            if any(len(r)!=len(keys) for r in result[tab]):
                raise ValueError(tab+' – chybná šířka řádku')
    return result

if __name__ == '__main__':
    os.umask(0o077)
    folder = Path(sys.argv[1]).resolve()
    if Path(__file__).resolve().parent in [folder,*folder.parents]:
        raise SystemExit('Použijte soukromou složku mimo projekt.')
    snapshot = convert(folder)
    with (folder/'preview.json').open('x',encoding='utf8') as out:
        json.dump(snapshot,out,ensure_ascii=False)
