const router = require('express').Router();
router.get('/:trackingId', require('../controllers/bookings').track);
module.exports = router;
