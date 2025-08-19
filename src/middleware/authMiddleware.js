// src/middleware/auth.js
const jwt = require('jsonwebtoken');
require('dotenv').config();
module.exports = function auth(req, res, next) {
  const h = req.headers['authorization'];
  const token = h && h.startsWith('Bearer ') ? h.slice(7) : null;

  if (!token) {
    return res.status(401).json({ status: 'error', message: 'Access denied. No token provided.' });
  }
  try {
    req.user = jwt.verify(token, process.env.JWT_SECRET); // { sub, role, email, iat, exp }
    return next();
  } catch {
    return res.status(403).json({ status: 'error', message: 'Invalid or expired token.' });
  }
};
