const express = require('express');
const { body, query, param, validationResult } = require('express-validator');
const {
  createProduct,
  listProducts,
  getProductById,
  updateProduct,
  patchProduct,
  deleteProduct
} = require('../controllers/productController');
const { upload, setSavedImageUrl } = require('../config/multer');

const router = express.Router();

// helper to send 422 on validation errors
const validate = (req, res, next) => {
  const errors = validationResult(req);
  if (errors.isEmpty()) return next();
  return res.status(422).json({
    error: 'Validation failed',
    details: errors.array().map(e => ({ field: e.path, message: e.msg }))
  });
};

// Health ping for this router (optional)
router.get('/ping', (_req, res) => res.json({ route: 'products', ok: true }));



/**
 * CREATE
 */
router.post(
  '/create',
  upload.single('imageURL'),
  setSavedImageUrl,
  [
    body('name').trim().notEmpty().withMessage('name is required'),
    body('basePrice')
      .not().isEmpty().withMessage('basePrice is required')
      .customSanitizer(v => (v === '' || v === undefined) ? v : Number(v))
      .isFloat({ min: 0 }).withMessage('basePrice must be a number >= 0'),
    // If no file, allow imageURL to be a URL string
    body('imageURL').optional({ nullable: true }).custom((value, { req }) => {
      if (req.file) return true;
      if (!value) return true;
      try { new URL(value); return true; } catch { throw new Error('imageURL must be a valid URL'); }
    }),
    body('description').optional({ nullable: true }).isString().withMessage('description must be a string'),
    body('isActive').optional().toBoolean()
  ],
  validate,
  createProduct
);
/**
 * LIST
 */
router.get(
  '/',
  [
    query('minPrice').optional().isFloat({ min: 0 }).withMessage('minPrice must be >= 0'),
    query('maxPrice').optional().isFloat({ min: 0 }).withMessage('maxPrice must be >= 0'),
    query('order').optional().isIn(['asc', 'desc']).withMessage('order must be asc or desc'),
    query('sort').optional().isIn(['name', 'basePrice', 'createdAt']).withMessage('invalid sort field'),
    query('page').optional().isInt({ min: 1 }).withMessage('page must be >= 1'),
    query('limit').optional().isInt({ min: 1, max: 100 }).withMessage('limit must be 1..100'),
  ],
  validate,
  listProducts
);

/**
 * READ ONE
 */
router.get(
  '/:id',
  [param('id').isInt({ min: 1 }).withMessage('id must be a positive integer')],
  validate,
  getProductById
);


// UPDATE (full) — allow multipart or JSON
router.put(
  '/:id',
  upload.single('imageURL'),
  setSavedImageUrl,
  [
    param('id').isInt({ min: 1 }).withMessage('id must be a positive integer'),
    body('name').trim().notEmpty().withMessage('name is required'),
    body('basePrice')
      .not().isEmpty().withMessage('basePrice is required')
      .customSanitizer(v => (v === '' || v === undefined) ? v : Number(v))
      .isFloat({ min: 0 }).withMessage('basePrice must be a number >= 0'),
    body('imageURL').optional({ nullable: true }).custom((value, { req }) => {
      if (req.file) return true;
      if (!value) return true;
      try { new URL(value); return true; } catch { throw new Error('imageURL must be a valid URL'); }
    }),
    body('description').optional({ nullable: true }).isString(),
    body('isActive').optional().toBoolean()
  ],
  validate,
  updateProduct
);

// PATCH (partial) — also allow multipart or JSON
router.patch(
  '/:id',
  upload.single('imageURL'),
  setSavedImageUrl,
  [
    param('id').isInt({ min: 1 }).withMessage('id must be a positive integer'),
    body('name').optional().isString(),
    body('description').optional({ nullable: true }).isString(),
    body('basePrice').optional().customSanitizer(v => (v === '' || v === undefined) ? v : Number(v)).isFloat({ min: 0 }),
    body('imageURL').optional({ nullable: true }).custom((value, { req }) => {
      if (req.file) return true;
      if (!value) return true;
      try { new URL(value); return true; } catch { throw new Error('imageURL must be a valid URL'); }
    }),
    body('isActive').optional().toBoolean()
  ],
  validate,
  patchProduct
);
/**
 * DELETE
 */
router.delete(
  '/:id',
  [param('id').isInt({ min: 1 }).withMessage('id must be a positive integer')],
  validate,
  deleteProduct
);

module.exports = router;
