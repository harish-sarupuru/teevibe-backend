-- TeeVibe Production Backend — Database Schema
-- Target: Azure Database for PostgreSQL (Flexible Server)
-- Project 3, Step 1 — Schema Design
--
-- Design rules applied:
--   * Normalisation: no duplicated data. Products/users referenced by id, not copied.
--   * Money stored as NUMERIC (exact), never FLOAT (avoids rounding errors).
--   * Prices snapshotted in order_items so receipts stay correct if base_price changes.
--   * Passwords stored only as bcrypt hashes, never plain text.
--   * Images stored in Blob Storage; DB keeps only the URL.

-- ---------------------------------------------------------------------------
-- products — what TeeVibe sells
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS products (
    id           SERIAL PRIMARY KEY,
    name         TEXT NOT NULL,
    category     TEXT NOT NULL,              -- 'tshirt', 'hoodie', 'mug'
    base_price   NUMERIC(8,2) NOT NULL CHECK (base_price >= 0),
    description  TEXT,
    image_url    TEXT,                       -- URL to Azure Blob Storage, not the image bytes
    created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ---------------------------------------------------------------------------
-- users — customers and admins
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS users (
    id             SERIAL PRIMARY KEY,
    email          TEXT UNIQUE NOT NULL,
    password_hash  TEXT NOT NULL,            -- bcrypt hash only
    role           TEXT NOT NULL DEFAULT 'customer'
                     CHECK (role IN ('customer', 'admin')),
    created_at     TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ---------------------------------------------------------------------------
-- orders — one row per order
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS orders (
    id          SERIAL PRIMARY KEY,
    user_id     INT NOT NULL REFERENCES users(id),
    status      TEXT NOT NULL DEFAULT 'pending'
                  CHECK (status IN ('pending', 'paid', 'shipped', 'cancelled')),
    total       NUMERIC(10,2) NOT NULL DEFAULT 0 CHECK (total >= 0),
    created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ---------------------------------------------------------------------------
-- order_items — one row per product per order
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS order_items (
    id          SERIAL PRIMARY KEY,
    order_id    INT NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
    product_id  INT NOT NULL REFERENCES products(id),
    quantity    INT NOT NULL CHECK (quantity > 0),
    unit_price  NUMERIC(8,2) NOT NULL CHECK (unit_price >= 0)  -- snapshot at purchase time
);

-- Indexes for the queries the API runs most often
CREATE INDEX IF NOT EXISTS idx_orders_user_id       ON orders(user_id);
CREATE INDEX IF NOT EXISTS idx_order_items_order_id  ON order_items(order_id);
CREATE INDEX IF NOT EXISTS idx_products_category     ON products(category);
