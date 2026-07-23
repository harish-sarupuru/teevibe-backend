// middleware/auth.js — who are you, and are you allowed?
// -----------------------------------------------------------------------------
// WHY JWT (JSON Web Token):
//   After login we hand the user a signed token. On every later request they send
//   it back in the Authorization header. We verify the signature with JWT_SECRET —
//   if it's valid we trust it, without hitting the database. This is "stateless auth".
//   Interview line: "JWT is stateless — the server doesn't store sessions, it just
//   verifies the signature on each request."
//
//   requireAuth  -> must be logged in (any role)
//   requireAdmin -> must be logged in AND role === 'admin'
// -----------------------------------------------------------------------------
const jwt = require('jsonwebtoken');
const { getConfig } = require('../config');

// Pull "Bearer <token>" out of the Authorization header.
function extractToken(req) {
  const header = req.headers.authorization || '';
  const [scheme, token] = header.split(' ');
  return scheme === 'Bearer' && token ? token : null;
}

async function requireAuth(req, res, next) {
  const token = extractToken(req);
  if (!token) return res.status(401).json({ error: 'Missing bearer token' });

  try {
    const { JWT_SECRET } = await getConfig();
    // Verified payload holds whatever we signed at login: { id, email, role }
    req.user = jwt.verify(token, JWT_SECRET);
    next();
  } catch {
    return res.status(401).json({ error: 'Invalid or expired token' });
  }
}

function requireAdmin(req, res, next) {
  // requireAuth must run first, so req.user exists here.
  if (!req.user || req.user.role !== 'admin') {
    return res.status(403).json({ error: 'Admin access required' });
  }
  next();
}

module.exports = { requireAuth, requireAdmin };
