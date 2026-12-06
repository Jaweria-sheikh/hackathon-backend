const multer = require('multer');

// Vercel functions accept ~4.5 MB per request, so we keep each file <= 1.4 MB (max 3 files)
module.exports = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 1468006, files: 3 }, // 1.4MB in bytes
  fileFilter: (req, file, cb) => {
    const ok = ['image/jpeg', 'image/png', 'image/webp', 'application/pdf'].includes(file.mimetype);
    ok ? cb(null, true) : cb(Object.assign(new Error('Only JPG, PNG, WEBP or PDF files are allowed'), { status: 400 }));
  },
});
