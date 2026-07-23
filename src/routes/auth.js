// routes/auth.js — register and login
// -----------------------------------------------------------------------------
//   POST /api/auth/register  hash the password with bcrypt, store the user
//   POST /api/auth/login     check the password, return a JWT
//
// WHY bcrypt and not "encrypt the password":
//   You never store a password you can reverse. bcrypt is a ONE-WAY hash with a
//   built-in salt — even if the DB leaks, attackers can't get the real passwords.
//   Login works by hashing the attempt and comparing hashes, never by decrypting.
//   Interview line: "Passwords are hashed with bcrypt, salted, never encrypted."
// -----------------------------------------------------------------------------
const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { query } = require('../db');
const { getConfig } = require('../config');

const router = express.Router();

// POST /api/auth/register
router.post('/register', async (req, res, next) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) {
      return res.status(400).json({ error: 'email and password are required' });
    }
    if (password.length < 8) {
      return res.status(400).json({ error: 'password must be at least 8 characters' });
    }

    const password_hash = await bcrypt.hash(password, 10); // 10 = cost factor

    const rows = await query(
      `INSERT INTO users (email, password_hash, role)
       VALUES ($1, $2, 'customer')
       RETURNING id, email, role`,
      [email.toLowerCase(), password_hash]
    );
    res.status(201).json(rows[0]);
  } catch (err) {
    // 23505 = unique_violation — email already exists
    if (err.code === '23505') {
      return res.status(409).json({ error: 'Email already registered' });
    }
    next(err);
  }
});

// POST /api/auth/login
router.post('/login', async (req, res, next) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) {
      return res.status(400).json({ error: 'email and password are required' });
    }

    const rows = await query(
      'SELECT id, email, password_hash, role FROM users WHERE email = $1',
      [email.toLowerCase()]
    );

    // Same generic message whether the email is unknown or the password is wrong —
    // don't tell an attacker which emails exist.
    const user = rows[0];
    const ok = user && (await bcrypt.compare(password, user.password_hash));
    if (!ok) return res.status(401).json({ error: 'Invalid email or password' });

    const { JWT_SECRET } = await getConfig();
    const token = jwt.sign(
      { id: user.id, email: user.email, role: user.role },
      JWT_SECRET,
      { expiresIn: '2h' }
    );
    res.json({ token, user: { id: user.id, email: user.email, role: user.role } });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
