const router = require('express').Router();
const c = require('../controllers/auth');
const validate = require('../middleware/validate');
const { protect } = require('../middleware/auth');

router.post('/register', validate(c.registerSchema), c.register);
router.post('/login', validate(c.loginSchema), c.login);
router.get('/me', protect, (req, res) => res.json({ user: req.user }));

module.exports = router;
