const { body, param, query, validationResult } = require('express-validator');
const { HTTP_STATUS } = require('../utils/constants');

const handleValidationErrors = (req, res, next) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(HTTP_STATUS.BAD_REQUEST).json({
      error: 'Invalid input',
      details: errors.array(),
    });
  }
  next();
};

const validateCreateEvent = [
  body('name')
    .trim()
    .notEmpty()
    .withMessage('Event name is required')
    .isLength({ max: 255 })
    .withMessage('Event name must be less than 255 characters'),
  body('totalTickets')
    .isInt({ min: 1 })
    .withMessage('Total tickets must be a positive integer'),
  handleValidationErrors,
];

const validateBookTicket = [
  body('eventId')
    .isInt({ min: 1 })
    .withMessage('Valid event ID is required'),
  body('userId')
    .trim()
    .notEmpty()
    .withMessage('User ID is required'),
  body('ticketCount')
    .isInt({ min: 1, max: 2 })
    .withMessage('Ticket count must be between 1 and 2'),
  handleValidationErrors,
];

const validateBookingId = [
  param('id').isInt({ min: 1 }).withMessage('Valid booking ID is required'),
  handleValidationErrors,
];

const validateEventId = [
  param('id').isInt({ min: 1 }).withMessage('Valid event ID is required'),
  handleValidationErrors,
];

module.exports = {
  validateCreateEvent,
  validateBookTicket,
  validateBookingId,
  validateEventId,
};
