// routes/products.js — the product catalogue
// -----------------------------------------------------------------------------
//   GET  /api/products       list all (cache-aside)
//   GET  /api/products/:id   one product
//   POST /api/products       admin only — add a product
// -----------------------------------------------------------------------------
const express = require('express');
const { query } = require('../db');
const cache = require('../cache');
const { requireAuth, requireAdmin } = require('../middleware/auth');

const router = express.Router();
const LIST_KEY = 'products:all';

// GET /api/products — try cache first, then DB (cache-aside pattern)
router.get('/', async (req, res, next) => {
  try {
    const cached = await cache.get(LIST_KEY);
    if (cached) return res.json({ source: 'cache', products: cached });

    const products = await query(
      'SELECT id, name, category, base_price, description, image_url FROM products ORDER BY id'
    );
    await cache.set(LIST_KEY, products, 60); // remember for 60s
    res.json({ source: 'db', products });
  } catch (err) {
    next(err);
  }
});

// GET /api/products/:id
router.get('/:id', async (req, res, next) => {
  try {
    const rows = await query(
      'SELECT id, name, category, base_price, description, image_url FROM products WHERE id = $1',
      [req.params.id]
    );
    if (rows.length === 0) return res.status(404).json({ error: 'Product not found' });
    res.json(rows[0]);
  } catch (err) {
    next(err);
  }
});

// POST /api/products — admin only
router.post('/', requireAuth, requireAdmin, async (req, res, next) => {
  try {
    const { name, category, base_price, description, image_url } = req.body;
    if (!name || !category || base_price == null) {
      return res.status(400).json({ error: 'name, category and base_price are required' });
    }
    const rows = await query(
      `INSERT INTO products (name, category, base_price, description, image_url)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING id, name, category, base_price, description, image_url`,
      [name, category, base_price, description || null, image_url || null]
    );
    await cache.del(LIST_KEY); // catalogue changed — drop the stale cache
    res.status(201).json(rows[0]);
  } catch (err) {
    next(err);
  }
});

module.exports = router;
