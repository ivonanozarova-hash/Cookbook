"""Exercise the CSV converter without any private data."""
import csv, tempfile, sys
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1]))
from sheets import headers, convert

with tempfile.TemporaryDirectory() as d:
    folder=Path(d)
    for tab, header in headers.items():
        with (folder/(tab+'.csv')).open('w',newline='',encoding='utf8') as f:
            writer=csv.writer(f)
            writer.writerow(header.split('|'))
            if tab=='Domácí zásoby':
                writer.writerow(['A','1,5','kg','Spíž','','','OK','','a,b\nc'])
    sheets=convert(folder)
    assert len(sheets)==6 and sheets['Domácí zásoby'][0][-1]=='a,b\nc'
    (folder/'Nastavení.csv').write_text('chyba')
    try:
        convert(folder)
    except ValueError:
        print('CSV preview OK')
    else:
        raise AssertionError('Bad header')
