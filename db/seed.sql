-- TeeVibe — sample data for local testing
-- Run AFTER schema.sql

INSERT INTO products (name, category, base_price, description, image_url) VALUES
    ('Classic Black Tee',   'tshirt', 29.99, 'Soft cotton crew neck',        'https://teevibe.blob.core.windows.net/products/black-tee.jpg'),
    ('Vibe Hoodie',         'hoodie', 59.99, 'Heavyweight fleece hoodie',    'https://teevibe.blob.core.windows.net/products/vibe-hoodie.jpg'),
    ('Morning Mug',         'mug',    14.99, '350ml ceramic mug',            'https://teevibe.blob.core.windows.net/products/morning-mug.jpg');

-- password_hash values below are placeholder bcrypt hashes for 'password123'
INSERT INTO users (email, password_hash, role) VALUES
    ('admin@teevibe.com',    '$2b$10$abcdefghijklmnopqrstuv', 'admin'),
    ('customer@example.com', '$2b$10$abcdefghijklmnopqrstuv', 'customer');

-- One sample order for the customer (user_id 2)
INSERT INTO orders (user_id, status, total) VALUES
    (2, 'paid', 74.98);

-- Order lines: 1 hoodie + 1 tee, prices snapshotted
INSERT INTO order_items (order_id, product_id, quantity, unit_price) VALUES
    (1, 2, 1, 59.99),
    (1, 1, 1, 29.99);
