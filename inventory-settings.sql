CREATE TABLE IF NOT EXISTS inventory_settings (
  environment TEXT PRIMARY KEY NOT NULL CHECK(environment='cookbook-inventory-lab-v1'),
  email TEXT NOT NULL,
  client_id TEXT NOT NULL
);
