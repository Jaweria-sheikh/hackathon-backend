const router = require('express').Router();
const c = require('../controllers/services');
const validate = require('../middleware/validate');
const { protect, allow } = require('../middleware/auth');

router.get('/', c.list);
router.get('/all', protect, allow('admin'), c.listAll); // must stay above '/:id'
router.get('/:id', c.getOne);
router.post('/', protect, allow('admin'), validate(c.serviceSchema), c.create);
router.put('/:id', protect, allow('admin'), validate(c.serviceSchema), c.update);

module.exports = router;
