const express = require('express');
const dotenv = require('dotenv');
const cors = require('cors');
const productRoutes = require('./routes/productRoutes');
const userRoutes = require('./routes/userRoutes');
const pool = require('./config/db'); // loads env + creates pool

const authRoutes = require('./routes/authRoutes');






const path = require('path');
const swaggerUi = require('swagger-ui-express');
const openapi = require('./docs/openapi.json');

dotenv.config();

const app = express();
const PORT = process.env.PORT || 5000;

app.use(express.json());
app.use(cors());

//Swigger
app.use('/docs', swaggerUi.serve, swaggerUi.setup(openapi));
app.get('/docs.json', (_req, res) => res.json(openapi));

//File upload
app.use(express.json({ limit: '1mb' }));
app.use('/uploads', express.static(path.join(__dirname, '../uploads')));
// Healthcheck
app.get('/health', (_req, res) => res.json({ ok: true }));

// DB quick test (optional)
app.get('/test-db', async (_req, res) => {
  let conn;
  try {
    conn = await pool.getConnection();
    const [rows] = await conn.query('SELECT NOW() AS currentTime');
    res.json({ message: 'Database connected!', time: rows[0].currentTime });
  } catch (err) {
    res.status(500).json({ error: err.message });
  } finally {
    if (conn) conn.release();
  }
});

// Mount product routes
app.use('/api/products', (req, _res, next) => {
  console.log('[products]', req.method, req.path);
  next();
}, productRoutes);

app.use('/uploads', express.static(path.join(__dirname, '../uploads'))); // Serve static files from uploads folder


app.listen(PORT, () => {
  console.log(`🚀 Server running on http://localhost:${PORT}`);
});

app.use('/api/auth', authRoutes);

app.use('/api/user', userRoutes);