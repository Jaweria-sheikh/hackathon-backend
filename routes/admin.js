const router = require('express').Router();
const c = require('../controllers/admin');
const validate = require('../middleware/validate');
const { protect, allow } = require('../middleware/auth');

router.use(protect, allow('admin'));
router.get('/stats', c.stats);
router.get('/users', c.users);
router.patch('/users/:id/toggle', c.toggleUser);
router.get('/providers', c.providers);
router.patch('/providers/:id/review', validate(c.reviewSchema), c.review);

module.exports = router;
