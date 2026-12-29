CREATE TABLE IF NOT EXISTS lab_settings (
  environment TEXT PRIMARY KEY NOT NULL CHECK(environment='cookbook-lab-v1'),
  email TEXT NOT NULL,
  client_id TEXT NOT NULL
);
