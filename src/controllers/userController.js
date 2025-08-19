const pool = require('../config/db');
const bcrypt = require('bcryptjs');

// Helper: map DB row -> API shape
const rowToDto = (u) => ({
  id: u.id,
  name: u.name,
  email: u.email,
  phone: u.phone,
  role: u.role,
  createdAt: u.created_at
});

// GET /api/users (admin only)
exports.listUsers = async (_req, res) => {
  try {
    const [rows] = await pool.query('SELECT id, name, email, phone, role, created_at FROM users ORDER BY id DESC');
    return res.json(rows.map(rowToDto));
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: 'Internal Server Error' });
  }
};

// GET /api/users/:id
exports.getUserById = async (req, res) => {
  const id = Number(req.params.id);
  if (!id) return res.status(400).json({ error: 'Invalid user id' });

  try {
    const [rows] = await pool.query('SELECT id, name, email, phone, role, created_at FROM users WHERE id = ?', [id]);
    if (!rows.length) return res.status(404).json({ error: 'User not found' });
    return res.json(rowToDto(rows[0]));
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: 'Internal Server Error' });
  }
};

// PUT /api/users/:id
exports.updateUser = async (req, res) => {
  const id = Number(req.params.id);
  const { name, phone, role, password } = req.body;
  if (!id) return res.status(400).json({ error: 'Invalid user id' });

  try {
    const fields = [];
    const params = [];

    if (name !== undefined) { fields.push('name = ?'); params.push(name); }
    if (phone !== undefined) { fields.push('phone = ?'); params.push(phone); }
    if (role !== undefined) { fields.push('role = ?'); params.push(role); }
    if (password !== undefined) {
      const hashed = await bcrypt.hash(password, 10);
      fields.push('password_hash = ?'); params.push(hashed);
    }

    if (!fields.length) return res.status(400).json({ error: 'No fields provided' });

    const [result] = await pool.query(`UPDATE users SET ${fields.join(', ')} WHERE id = ?`, [...params, id]);
    if (result.affectedRows === 0) return res.status(404).json({ error: 'User not found' });

    const [rows] = await pool.query('SELECT id, name, email, phone, role, created_at FROM users WHERE id = ?', [id]);
    return res.json(rowToDto(rows[0]));
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: 'Internal Server Error' });
  }
};

// DELETE /api/users/:id
exports.deleteUser = async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    return res.status(400).json({ error: 'Invalid user id' });
  }

  try {
    const [result] = await pool.query('DELETE FROM users WHERE id = ?', [id]);
    if (result.affectedRows === 0) {
      return res.status(404).json({ error: 'User not found' });
    }
    return res.status(200).json({ status: 'success', message: 'User deleted successfully', id });
  } catch (err) {
    console.error('Delete user error:', err);
    return res.status(500).json({ error: 'Internal Server Error' });
  }
};