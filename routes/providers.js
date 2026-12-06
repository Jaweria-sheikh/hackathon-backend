const router = require('express').Router();
const c = require('../controllers/providers');
const upload = require('../middleware/upload');
const { protect, allow } = require('../middleware/auth');

router.get('/', c.list);
router.get('/me', protect, allow('provider'), c.me);
router.post(
  '/apply', protect, allow('provider'),
  upload.fields([{ name: 'cnicFile', maxCount: 1 }, { name: 'certificate', maxCount: 1 }, { name: 'photo', maxCount: 1 }]),
  c.apply
);

module.exports = router;
