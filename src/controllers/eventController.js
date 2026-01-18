const eventService = require('../services/eventService');
const { HTTP_STATUS } = require('../utils/constants');

const createEvent = async (req, res, next) => {
  try {
    const { name, totalTickets } = req.body;
    const event = await eventService.createEvent(name, totalTickets);
    res.status(HTTP_STATUS.CREATED).json(event);
  } catch (err) {
    next(err);
  }
};

const getEvent = async (req, res, next) => {
  try {
    const { id } = req.params;
    const event = await eventService.getEventById(id);

    if (!event) {
      return res.status(HTTP_STATUS.NOT_FOUND).json({
        error: 'Event not found',
      });
    }

    res.status(HTTP_STATUS.OK).json(event);
  } catch (err) {
    next(err);
  }
};

module.exports = {
  createEvent,
  getEvent,
};
