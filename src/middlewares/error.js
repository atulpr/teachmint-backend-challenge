const logger = require('../utils/logger');
const { HTTP_STATUS } = require('../utils/constants');

const errorHandler = (err, req, res, next) => {
  logger.error('Request failed:', {
    message: err.message,
    path: req.path,
    method: req.method,
  });

  // Handle specific errors we know about
  if (err.message === 'Event not found') {
    return res.status(HTTP_STATUS.NOT_FOUND).json({
      error: 'Event not found',
    });
  }

  if (err.message === 'Booking not found') {
    return res.status(HTTP_STATUS.NOT_FOUND).json({
      error: 'Booking not found',
    });
  }

  // Booking conflicts
  if (
    err.message.includes('You can only book') ||
    err.message.includes('Only') ||
    err.message.includes('ticket(s) left') ||
    err.message === 'This booking is already cancelled'
  ) {
    return res.status(HTTP_STATUS.CONFLICT).json({
      error: err.message,
    });
  }

  // Generic error
  res.status(HTTP_STATUS.INTERNAL_SERVER_ERROR).json({
    error: 'Something went wrong',
    ...(process.env.NODE_ENV === 'development' && { message: err.message }),
  });
};

module.exports = errorHandler;
