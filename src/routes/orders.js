// routes/orders.js — placing and reading orders
// -----------------------------------------------------------------------------
//   POST /api/orders       create an order + its items (logged-in users)
//   GET  /api/orders/:id   read an order (owner or admin only)
//
// WHY a TRANSACTION on create:
//   An order writes to two tables (orders + order_items) and reads product prices.
//   If any part fails, we must NOT be left with half an order. A transaction makes
//   it all-or-nothing: COMMIT on success, ROLLBACK on any error.
//   Interview line: "Multi-table writes go in a transaction — atomic, all or nothing."
//
// WHY we look up prices from the DB, not trust the client:
//   Never trust a price the browser sends — it can be tampered with. We read the
//   real base_price from the DB and snapshot it into order_items.unit_price.
// -----------------------------------------------------------------------------
const express = require('express');
const { getPool, query } = require('../db');
const { requireAuth } = require('../middleware/auth');

const router = express.Router();

// POST /api/orders
// body: { items: [ { product_id, quantity }, ... ] }
router.post('/', requireAuth, async (req, res, next) => {
  const { items } = req.body;
  if (!Array.isArray(items) || items.length === 0) {
    return res.status(400).json({ error: 'items must be a non-empty array' });
  }

  const pool = await getPool();
  const client = await pool.connect(); // one dedicated connection for the transaction
  try {
    await client.query('BEGIN');

    // Create the order shell (total filled in after we price the items).
    const orderRes = await client.query(
      `INSERT INTO orders (user_id, status, total) VALUES ($1, 'pending', 0) RETURNING id`,
      [req.user.id]
    );
    const orderId = orderRes.rows[0].id;

    let total = 0;
    for (const item of items) {
      if (!item.product_id || !item.quantity || item.quantity < 1) {
        throw Object.assign(new Error('each item needs product_id and quantity >= 1'), { status: 400 });
      }
      // Real price from the DB — never the client's number.
      const prod = await client.query('SELECT base_price FROM products WHERE id = $1', [item.product_id]);
      if (prod.rows.length === 0) {
        throw Object.assign(new Error(`product ${item.product_id} not found`), { status: 400 });
      }
      const unitPrice = Number(prod.rows[0].base_price);
      total += unitPrice * item.quantity;

      await client.query(
        `INSERT INTO order_items (order_id, product_id, quantity, unit_price)
         VALUES ($1, $2, $3, $4)`,
        [orderId, item.product_id, item.quantity, unitPrice]
      );
    }

    await client.query('UPDATE orders SET total = $1 WHERE id = $2', [total.toFixed(2), orderId]);
    await client.query('COMMIT');

    res.status(201).json({ id: orderId, status: 'pending', total: Number(total.toFixed(2)) });
  } catch (err) {
    await client.query('ROLLBACK'); // undo everything on any failure
    if (err.status === 400) return res.status(400).json({ error: err.message });
    next(err);
  } finally {
    client.release(); // always give the connection back to the pool
  }
});

// GET /api/orders/:id — owner or admin
router.get('/:id', requireAuth, async (req, res, next) => {
  try {
    const orders = await query(
      'SELECT id, user_id, status, total, created_at FROM orders WHERE id = $1',
      [req.params.id]
    );
    if (orders.length === 0) return res.status(404).json({ error: 'Order not found' });

    const order = orders[0];
    const isOwner = order.user_id === req.user.id;
    const isAdmin = req.user.role === 'admin';
    if (!isOwner && !isAdmin) return res.status(403).json({ error: 'Not your order' });

    const lineItems = await query(
      `SELECT product_id, quantity, unit_price FROM order_items WHERE order_id = $1`,
      [order.id]
    );
    res.json({ ...order, items: lineItems });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
