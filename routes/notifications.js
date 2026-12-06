const router = require('express').Router();
const c = require('../controllers/notifications');
const { protect } = require('../middleware/auth');

router.use(protect);
router.get('/', c.list);
router.patch('/read-all', c.markAllRead); // must stay above '/:id/read'
router.patch('/:id/read', c.markRead);

module.exports = router;
