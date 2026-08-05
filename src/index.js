// index.js — the server entry point (this is what `node src/index.js` runs)
// -----------------------------------------------------------------------------
// This file wires everything together:
//   * middleware (CORS, JSON body parsing)
//   * routes (/api/products, /api/auth, /api/orders)
//   * /health  — a tiny endpoint Azure App Insights pings to check the app is alive
//   * a single error handler at the end so no route leaks a stack trace to users
// -----------------------------------------------------------------------------
const express = require('express');
const cors = require('cors');

const cache = require('./cache');
const productsRouter = require('./routes/products');
const authRouter = require('./routes/auth');
const ordersRouter = require('./routes/orders');

const app = express();

app.use(cors());            // allow the TeeVibe frontend to call this API
app.use(express.json());    // parse JSON request bodies into req.body

// Health check — returns 200 if the process is up. App Insights / App Service use this.
app.get('/health', (req, res) => res.json({ status: 'ok', version: 'v2-cicd', time: new Date().toISOString() }));

// Feature routes
app.use('/api/products', productsRouter);
app.use('/api/auth', authRouter);
app.use('/api/orders', ordersRouter);

// 404 for anything unmatched
app.use((req, res) => res.status(404).json({ error: 'Not found' }));

// Central error handler — logs the real error, sends a safe message to the client
app.use((err, req, res, next) => {
  console.error('[error]', err.message);
  res.status(err.status || 500).json({ error: 'Internal server error' });
});

const PORT = process.env.PORT || 3000;

// Start Redis (or its in-memory fallback), then listen.
cache.init()
  .catch((e) => console.error('[startup] cache init failed, continuing:', e.message))
  .finally(() => {
    app.listen(PORT, () => console.log(`[server] TeeVibe API listening on port ${PORT}`));
  });

module.exports = app; // exported for tests later
