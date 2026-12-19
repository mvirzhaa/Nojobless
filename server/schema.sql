CREATE TABLE IF NOT EXISTS accounts (
 id serial PRIMARY KEY, name text NOT NULL, email text UNIQUE NOT NULL, hash text NOT NULL
);
CREATE TABLE IF NOT EXISTS sessions (
 token text PRIMARY KEY, uid int REFERENCES accounts, expires timestamptz DEFAULT now()+interval '30 days'
);
CREATE TABLE IF NOT EXISTS posts (
 id serial PRIMARY KEY, owner int REFERENCES accounts, kind text NOT NULL CHECK(kind in ('Jasa','Butuh','Produk','Tujuan')),
 title text NOT NULL, category text NOT NULL, detail text NOT NULL, price text NOT NULL,
 lat double precision NOT NULL, lon double precision NOT NULL, expires timestamptz DEFAULT now()+interval '24 hours',
 created timestamptz default now()
);
-- Pembaruan untuk database lama: izinkan jenis publikasi Tujuan.
ALTER TABLE posts DROP CONSTRAINT IF EXISTS posts_kind_check;
ALTER TABLE posts ADD CONSTRAINT posts_kind_check CHECK(kind in ('Jasa','Butuh','Produk','Tujuan'));
CREATE INDEX IF NOT EXISTS expiry ON posts(expires);
CREATE TABLE IF NOT EXISTS messages (
 id serial PRIMARY KEY, sender int REFERENCES accounts, recipient int REFERENCES accounts, body text NOT NULL,
 sent timestamptz DEFAULT now()
);
CREATE INDEX IF NOT EXISTS inbox ON messages(recipient,sender,id);
CREATE INDEX IF NOT EXISTS outbox ON messages(sender,recipient,id);
CREATE TABLE IF NOT EXISTS blocks (a int REFERENCES accounts,b int REFERENCES accounts, PRIMARY KEY(a,b));
CREATE OR REPLACE FUNCTION meters(a float8,b float8,c float8,d float8) RETURNS float8
 LANGUAGE SQL IMMUTABLE AS $$
 SELECT 12742000 * asin(sqrt(least(1.0, sin(radians(c-a)/2)^2 + cos(radians(a))*cos(radians(c))*sin(radians(d-b)/2)^2)))
$$;
CREATE TABLE IF NOT EXISTS presence (
 uid int PRIMARY KEY REFERENCES accounts, post int REFERENCES posts ON DELETE CASCADE,
 lat float8, lon float8, alt float8, accuracy float8, vertical float8, updated timestamptz DEFAULT now()
);
ALTER TABLE presence ADD COLUMN IF NOT EXISTS viewer int REFERENCES accounts;
CREATE INDEX IF NOT EXISTS postowner ON posts(owner,expires);
CREATE INDEX IF NOT EXISTS latestpresence ON presence(updated);
