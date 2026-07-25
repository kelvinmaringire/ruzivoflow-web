-- Read SQL test fixtures — mirrors ../_shared/orders.json and customers.json
-- as two real tables. Works unmodified on both PostgreSQL and MySQL.
-- Run against a scratch/test database, not production.

CREATE TABLE orders (
    order_id      VARCHAR(20),
    customer_name VARCHAR(100),
    region        VARCHAR(20),
    category      VARCHAR(30),
    product       VARCHAR(50),
    quantity      INTEGER,
    unit_price    DECIMAL(10, 2),
    order_date    DATE,
    status        VARCHAR(20)
);

INSERT INTO orders
    (order_id, customer_name, region, category, product, quantity, unit_price, order_date, status)
VALUES
    ('ORD-1001', 'Aiko Tanaka',     'East',  'Electronics', 'Wireless Mouse',      3,  19.99, '2026-01-05', 'shipped'),
    ('ORD-1002', 'Liam Carter',     'West',  'Office',      'Desk Lamp',           1,  24.50, '2026-01-06', 'pending'),
    ('ORD-1003', 'Priya Nair',      'East',  'Furniture',   'Office Chair',        2, 149.00, '2026-01-07', 'shipped'),
    ('ORD-1004', 'Marcus Diallo',   'South', 'Electronics', 'USB-C Hub',           5,  32.00, '2026-01-08', 'cancelled'),
    ('ORD-1005', 'Elena Petrova',   'North', 'Office',      'Notebook Pack',      10,   4.25, '2026-01-09', 'shipped'),
    ('ORD-1006', 'Aiko Tanaka',     'East',  'Electronics', 'Mechanical Keyboard', 1,  89.99, '2026-01-10', 'shipped'),
    ('ORD-1007', 'Sofia Reyes',     'West',  'Furniture',   'Standing Desk',       1, 299.00, '2026-01-11', 'pending'),
    ('ORD-1008', 'Liam Carter',     'West',  'Electronics', 'Webcam',              2,  45.00, '2026-01-12', 'shipped'),
    ('ORD-1009', 'Noah Kim',        'South', 'Office',      'Whiteboard',          1,  59.00, '2026-01-13', 'shipped'),
    ('ORD-1010', 'Priya Nair',      'East',  'Office',      'Desk Organizer',      4,  12.75, '2026-01-14', 'cancelled'),
    ('ORD-1011', 'Marcus Diallo',   'South', 'Furniture',   'Bookshelf',           1, 129.00, '2026-01-15', 'shipped'),
    ('ORD-1012', 'Elena Petrova',   'North', 'Electronics', 'Wireless Mouse',      2,  19.99, '2026-01-16', 'pending'),
    ('ORD-1013', 'Diego Fernandez', 'South', 'Office',      'Stapler',             6,   6.50, '2026-01-17', 'shipped');

CREATE TABLE customers (
    customer_name VARCHAR(100),
    email         VARCHAR(100),
    region        VARCHAR(20),
    signup_date   DATE,
    tier          VARCHAR(20)
);

INSERT INTO customers
    (customer_name, email, region, signup_date, tier)
VALUES
    ('Aiko Tanaka',   'aiko.tanaka@example.com',   'East',  '2025-03-11', 'gold'),
    ('Liam Carter',   'liam.carter@example.com',   'West',  '2025-05-02', 'silver'),
    ('Priya Nair',    'priya.nair@example.com',    'East',  '2025-01-20', 'gold'),
    ('Marcus Diallo', 'marcus.diallo@example.com', 'South', '2025-07-09', 'bronze'),
    ('Elena Petrova', 'elena.petrova@example.com', 'North', '2025-02-14', 'silver'),
    ('Sofia Reyes',   'sofia.reyes@example.com',   'West',  '2025-09-30', 'bronze'),
    ('Noah Kim',      'noah.kim@example.com',      'South', '2025-04-18', 'gold'),
    ('Zara Ahmed',    'zara.ahmed@example.com',    'North', '2025-11-01', 'silver');
