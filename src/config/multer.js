const fs = require('fs');
const path = require('path');
const multer = require('multer');

// Make sure we always write to <project>/uploads
// __dirname === <project>/src/config
const UPLOAD_DIR = path.join(__dirname, '../../uploads');
if (!fs.existsSync(UPLOAD_DIR)) fs.mkdirSync(UPLOAD_DIR, { recursive: true });

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, UPLOAD_DIR),
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname || '');
    const base = path.basename(file.originalname || 'upload', ext).replace(/\s+/g, '_');
    const name = `${Date.now()}_${Math.round(Math.random() * 1e9)}_${base}${ext}`;
    cb(null, name);
  }
});

const fileFilter = (_req, file, cb) => {
  const allowed = ['image/jpeg', 'image/png', 'image/jpg', 'image/webp', 'image/gif'];
  if (allowed.includes(file.mimetype)) return cb(null, true);
  cb(new Error('Only image files are allowed (jpg, png, webp, gif)'));
};

const upload = multer({
  storage,
  fileFilter,
  limits: { fileSize: 5 * 1024 * 1024 } // 5MB
});

/**
 * Sets req.savedImageUrl to a public URL for the uploaded file.
 * Use AFTER upload.single('imageURL')
 */
function setSavedImageUrl(req, _res, next) {
  if (req.file) {
    // Build absolute public URL (http://host/uploads/filename)
    const publicUrl = `${req.protocol}://${req.get('host')}/uploads/${req.file.filename}`;
    req.savedImageUrl = publicUrl;
  }
  next();
}

module.exports = { upload, setSavedImageUrl, UPLOAD_DIR };
