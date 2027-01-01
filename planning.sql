-- Optional design sandbox only. No changes to recipe versions.
CREATE TABLE IF NOT EXISTS foods(id TEXT PRIMARY KEY, name TEXT NOT NULL, unit TEXT NOT NULL,
 kcal REAL, protein REAL, fat REAL, carbs REAL, fibre REAL, basis REAL CHECK(basis>0), estimated INTEGER);
CREATE TABLE IF NOT EXISTS stock_food(stock_id TEXT PRIMARY KEY, food_id TEXT REFERENCES foods);
CREATE TABLE IF NOT EXISTS recipe_food(recipe_id TEXT, rev INTEGER, line INTEGER,
 food_id TEXT REFERENCES foods, amount REAL, unit TEXT, PRIMARY KEY(recipe_id,rev,line),
 FOREIGN KEY(recipe_id,rev) REFERENCES versions(id,rev));
CREATE TABLE IF NOT EXISTS recipe_preferences(recipe_id TEXT PRIMARY KEY, equipment_json TEXT,
 satiety REAL, portion_volume REAL);
CREATE TABLE IF NOT EXISTS meal_plan(id TEXT PRIMARY KEY, day TEXT, slot TEXT, recipe_id TEXT, rev INTEGER,
 servings REAL CHECK(servings>0), status TEXT, FOREIGN KEY(recipe_id,rev) REFERENCES versions(id,rev));
CREATE TABLE IF NOT EXISTS reservations(plan_id TEXT REFERENCES meal_plan,stock_id TEXT,
 amount REAL CHECK(amount>0),unit TEXT,PRIMARY KEY(plan_id,stock_id));
CREATE TABLE IF NOT EXISTS shopping(plan_id TEXT REFERENCES meal_plan, food_id TEXT REFERENCES foods,
 amount REAL, unit TEXT, PRIMARY KEY(plan_id,food_id));
CREATE TABLE IF NOT EXISTS cooked_batch(id TEXT PRIMARY KEY, plan_id TEXT UNIQUE REFERENCES meal_plan,
 debit TEXT NOT NULL UNIQUE REFERENCES inventory_events(operation), portions REAL NOT NULL CHECK(portions>0),
 nutrients_per_portion TEXT);
CREATE TABLE IF NOT EXISTS diary(id TEXT PRIMARY KEY,batch_id TEXT NOT NULL REFERENCES cooked_batch,
 eaten_at TEXT NOT NULL, portions REAL NOT NULL CHECK(portions>0));
CREATE VIEW IF NOT EXISTS remaining AS SELECT b.id,b.portions-coalesce(sum(d.portions),0) portions
 FROM cooked_batch b LEFT JOIN diary d ON d.batch_id=b.id GROUP BY b.id;
