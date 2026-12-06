const router = require('express').Router();
const c = require('../controllers/wallet');
const validate = require('../middleware/validate');
const { protect, allow } = require('../middleware/auth');

router.use(protect, allow('customer', 'provider'));
router.get('/', c.get);
router.post('/topup', validate(c.topupSchema), c.topup);

module.exports = router;
