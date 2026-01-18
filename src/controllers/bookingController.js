const bookingService = require('../services/bookingService');
const { HTTP_STATUS } = require('../utils/constants');

const bookTicket = async (req, res, next) => {
  try {
    const { eventId, userId, ticketCount } = req.body;
    const booking = await bookingService.bookTicket(eventId, userId, ticketCount);
    res.status(HTTP_STATUS.CREATED).json(booking);
  } catch (err) {
    next(err);
  }
};

const cancelBooking = async (req, res, next) => {
  try {
    const { id } = req.params;
    await bookingService.cancelBooking(id);

    res.status(HTTP_STATUS.OK).json({
      message: 'Booking cancelled',
    });
  } catch (err) {
    next(err);
  }
};

const getBooking = async (req, res, next) => {
  try {
    const { id } = req.params;
    const booking = await bookingService.getBookingById(id);

    if (!booking) {
      return res.status(HTTP_STATUS.NOT_FOUND).json({
        error: 'Booking not found',
      });
    }

    res.status(HTTP_STATUS.OK).json(booking);
  } catch (err) {
    next(err);
  }
};

const getUserBookings = async (req, res, next) => {
  try {
    const { userId } = req.query;
    if (!userId) {
      return res.status(HTTP_STATUS.BAD_REQUEST).json({
        error: 'userId is required',
      });
    }

    const bookings = await bookingService.getUserBookings(userId);
    res.status(HTTP_STATUS.OK).json(bookings);
  } catch (err) {
    next(err);
  }
};

module.exports = {
  bookTicket,
  cancelBooking,
  getBooking,
  getUserBookings,
};
