const express = require('express');
const router = express.Router();
const eventsRouter = require('./events');
const bookingsRouter = require('./bookings');

router.use('/events', eventsRouter);
router.use('/bookings', bookingsRouter);

module.exports = router;
