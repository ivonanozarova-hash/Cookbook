# Cookbook

Osobní kuchařka v češtině, vínová a krémová. Mobilní a desktopové rozhraní.

## Spuštění
Aplikace je statická: otevřete `index.html` přes lokální HTTP server nebo HTTPS hosting. Pro synchronizaci založte vlastní Supabase projekt, spusťte SQL z `supabase.sql`, vytvořte si uživatelský účet v Authentication a v aplikaci vyplňte URL projektu a veřejný publishable/anon klíč. Nikdy nepoužívejte service_role klíč. Pro soukromou kuchařku vypněte veřejné registrace po vytvoření účtu. Recepty jsou izolované pomocí RLS. Bez přihlášení je k dispozici místní režim se zálohou JSON; místní a cloudová data jsou oddělená. Přenos lze provést exportem a importem.

## Stav
První verze: správa receptů, kategorie, vyhledávání, oblíbené, hodnocení, fotografie, nutriční údaje, export/import a přepočet porcí u číselných množství. Cloud vyžaduje vlastní konfiguraci a ověření po nasazení.
