const express = require('express');
const router = express.Router();
const bookingController = require('../controllers/bookingController');
const { validateBookTicket, validateBookingId } = require('../middlewares/validate');

router.post('/', validateBookTicket, bookingController.bookTicket);
router.get('/', bookingController.getUserBookings);
router.get('/:id', validateBookingId, bookingController.getBooking);
router.patch('/:id/cancel', validateBookingId, bookingController.cancelBooking);

module.exports = router;
