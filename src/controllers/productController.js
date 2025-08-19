const pool = require('../config/db');

/**
 * Helpers
 */
const rowToDto = (r) => ({
  id: r.id,
  name: r.name,
  description: r.description,
  basePrice: r.base_price,
  imageURL: r.image_url,
  isActive: !!r.is_active,
  createdAt: r.created_at
});

/**
 * CREATE  - POST /api/products/create
 */
exports.createProduct = async (req, res) => {
  const name = String(req.body.name).trim();
  const description = req.body.description ?? null;
  const basePrice = Number(req.body.basePrice);
  const isActive = req.body.isActive === undefined ? true : !!req.body.isActive;
  const imageURL = req.savedImageUrl ?? null;

  let conn;
  try {
    conn = await pool.getConnection();

    const insertSql = `
      INSERT INTO products (name, description, base_price, image_url, is_active)
      VALUES (?, ?, ?, ?, ?)
    `;
    const params = [name, description, basePrice, imageURL, isActive ? 1 : 0];

    const [result] = await conn.execute(insertSql, params);

    const [rows] = await conn.query('SELECT * FROM products WHERE id = ?', [result.insertId]);
    const dto = rowToDto(rows[0]);

    res.setHeader('Location', `/api/products/${dto.id}`);
    return res.status(201).json(dto);
  } catch (error) {
    if (error && error.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({ error: 'Product with this name already exists' });
    }
    console.error('Error creating product:', error);
    return res.status(500).json({ error: 'Internal Server Error' });
  } finally {
    if (conn) conn.release();
  }
};

/**
 * LIST - GET /api/products
 * Supports: q, minPrice, maxPrice, isActive, sort, order, page, limit
 */
exports.listProducts = async (req, res) => {
  let conn;
  try {
    conn = await pool.getConnection();

    const {
      q,
      minPrice,
      maxPrice,
      isActive,
      sort = 'createdAt',
      order = 'desc',
      page = '1',
      limit = '10'
    } = req.query;

    const pageNum = Math.max(parseInt(page, 10) || 1, 1);
    const limitNum = Math.min(Math.max(parseInt(limit, 10) || 10, 1), 100);
    const offset = (pageNum - 1) * limitNum;

    const sortMap = { name: 'name', basePrice: 'base_price', createdAt: 'created_at' };
    const sortCol = sortMap[sort] || sortMap.createdAt;
    const sortDir = String(order).toLowerCase() === 'asc' ? 'ASC' : 'DESC';

    const where = [];
    const params = [];

    if (q && String(q).trim() !== '') {
      where.push('LOWER(name) LIKE ?');
      params.push(`%${String(q).toLowerCase()}%`);
    }
    if (minPrice !== undefined && minPrice !== '') {
      const v = Number(minPrice);
      if (!Number.isNaN(v)) { where.push('base_price >= ?'); params.push(v); }
    }
    if (maxPrice !== undefined && maxPrice !== '') {
      const v = Number(maxPrice);
      if (!Number.isNaN(v)) { where.push('base_price <= ?'); params.push(v); }
    }
    if (isActive !== undefined && isActive !== '') {
      const v = ['1','true','yes','on'].includes(String(isActive).toLowerCase()) ? 1
            : ['0','false','no','off'].includes(String(isActive).toLowerCase()) ? 0
            : null;
      if (v !== null) { where.push('is_active = ?'); params.push(v); }
    }

    const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';

    const [countRows] = await conn.query(
      `SELECT COUNT(*) AS total FROM products ${whereSql}`,
      params
    );
    const total = countRows[0]?.total ?? 0;

    const [rows] = await conn.query(
      `SELECT id, name, description, base_price, image_url, is_active, created_at
         FROM products
         ${whereSql}
         ORDER BY ${sortCol} ${sortDir}
         LIMIT ? OFFSET ?`,
      [...params, limitNum, offset]
    );

    const items = rows.map(rowToDto);

    return res.json({
      page: pageNum,
      limit: limitNum,
      total,
      totalPages: Math.ceil(total / limitNum) || 1,
      items
    });
  } catch (error) {
    console.error('Error listing products:', error);
    return res.status(500).json({ error: 'Internal Server Error' });
  } finally {
    if (conn) conn.release();
  }
};

/**
 * READ ONE - GET /api/products/:id
 */
exports.getProductById = async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    return res.status(400).json({ error: 'Invalid product id' });
  }

  let conn;
  try {
    conn = await pool.getConnection();
    const [rows] = await conn.query('SELECT * FROM products WHERE id = ?', [id]);
    if (!rows.length) return res.status(404).json({ error: 'Product not found' });

    return res.json(rowToDto(rows[0]));
  } catch (error) {
    console.error('Error fetching product:', error);
    return res.status(500).json({ error: 'Internal Server Error' });
  } finally {
    if (conn) conn.release();
  }
};

/**
 * UPDATE (full) - PUT /api/products/:id
 */
exports.updateProduct = async (req, res) => {
  const id = Number(req.params.id);
  const { name, description, basePrice, imageURL, isActive } = req.body;

  if (!Number.isInteger(id) || id <= 0) {
    return res.status(400).json({ error: 'Invalid product id' });
  }
  if (!name || basePrice == null) {
    return res.status(400).json({ error: 'name and basePrice are required' });
  }

  let conn;
  try {
    conn = await pool.getConnection();

    // figure out what to store for image_url
    let effectiveImageURL;
    if (req.savedImageUrl) {
      // a new file was uploaded
      effectiveImageURL = req.savedImageUrl;
    } else if (imageURL !== undefined) {
      // client explicitly sent URL (string) or null/empty to clear
      effectiveImageURL = imageURL || null;
    } else {
      // no image field provided -> keep existing
      const [cur] = await conn.query('SELECT image_url FROM products WHERE id = ?', [id]);
      if (!cur.length) return res.status(404).json({ error: 'Product not found' });
      effectiveImageURL = cur[0].image_url;
    }

    const sql = `
      UPDATE products
      SET name = ?, description = ?, base_price = ?, image_url = ?, is_active = ?
      WHERE id = ?
    `;
    const params = [
      String(name).trim(),
      description ?? null,
      Number(basePrice),
      effectiveImageURL,
      isActive ? 1 : 0,
      id
    ];

    const [result] = await conn.execute(sql, params);
    if (result.affectedRows === 0) return res.status(404).json({ error: 'Product not found' });

    const [rows] = await conn.query('SELECT * FROM products WHERE id = ?', [id]);
    return res.json(rowToDto(rows[0]));
  } catch (error) {
    if (error && error.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({ error: 'Product with this name already exists' });
    }
    console.error('Error updating product:', error);
    return res.status(500).json({ error: 'Internal Server Error' });
  } finally {
    if (conn) conn.release();
  }
};
/**
 * PARTIAL UPDATE - PATCH /api/products/:id
 * Only updates provided fields.
 */
exports.patchProduct = async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    return res.status(400).json({ error: 'Invalid product id' });
  }

  const fields = [];
  const params = [];

  // name
  if (req.body.name !== undefined) {
    const v = String(req.body.name).trim();
    if (!v) return res.status(422).json({ error: 'name cannot be empty' });
    fields.push('name = ?');
    params.push(v);
  }

  // description (allow null)
  if (req.body.description !== undefined) {
    fields.push('description = ?');
    params.push(req.body.description ?? null);
  }

  // basePrice (accept "3", 3, "3.50")
  if (req.body.basePrice !== undefined) {
    const v = Number(req.body.basePrice);
    if (Number.isNaN(v) || v < 0) {
      return res.status(422).json({ error: 'basePrice must be a number >= 0' });
    }
    fields.push('base_price = ?');
    params.push(v);
  }

  // image: prefer uploaded file; otherwise honor imageURL in body (string or null to clear)
  if (req.savedImageUrl !== undefined) {
    fields.push('image_url = ?');
    params.push(req.savedImageUrl);
  } else if (req.body.imageURL !== undefined) {
    // empty string => clear
    const url = req.body.imageURL;
    fields.push('image_url = ?');
    params.push(url ? String(url) : null);
  }

  // isActive (accept true/false/1/0/"true"/"false")
  if (req.body.isActive !== undefined) {
    const raw = String(req.body.isActive).toLowerCase();
    const bool =
      raw === '1' || raw === 'true' || raw === 'yes' || raw === 'on'
        ? 1
        : raw === '0' || raw === 'false' || raw === 'no' || raw === 'off'
        ? 0
        : null;
    if (bool === null) return res.status(422).json({ error: 'isActive must be boolean' });
    fields.push('is_active = ?');
    params.push(bool);
  }

  if (!fields.length) {
    return res.status(400).json({ error: 'No updatable fields provided' });
  }

  let conn;
  try {
    conn = await pool.getConnection();
    const sql = `UPDATE products SET ${fields.join(', ')} WHERE id = ?`;
    const [result] = await conn.execute(sql, [...params, id]);

    if (result.affectedRows === 0) {
      return res.status(404).json({ error: 'Product not found' });
    }

    const [rows] = await conn.query('SELECT * FROM products WHERE id = ?', [id]);
    return res.json(rowToDto(rows[0]));
  } catch (error) {
    if (error && error.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({ error: 'Product with this name already exists' });
    }
    console.error('Error patching product:', error);
    return res.status(500).json({ error: 'Internal Server Error' });
  } finally {
    if (conn) conn.release();
  }
};


/**
 * DELETE - DELETE /api/products/:id
 */
exports.deleteProduct = async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    return res.status(400).json({ error: 'Invalid product id' });
  }

  let conn;
  try {
    conn = await pool.getConnection();
    const [result] = await conn.execute('DELETE FROM products WHERE id = ?', [id]);

    if (result.affectedRows === 0) return res.status(404).json({ error: 'Product not found' });

    return res.status(204).send();
  } catch (error) {
    console.error('Error deleting product:', error);
    return res.status(500).json({ error: 'Internal Server Error' });
  } finally {
    if (conn) conn.release();
  }
};
