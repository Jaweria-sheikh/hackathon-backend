const router = require('express').Router();
const c = require('../controllers/bookings');
const validate = require('../middleware/validate');
const { protect, allow } = require('../middleware/auth');

router.use(protect);
router.get('/', c.list);
router.post('/', allow('customer'), validate(c.createSchema), c.create);
router.get('/:id', c.getOne);
router.patch('/:id/status', validate(c.statusSchema), c.updateStatus);

module.exports = router;
