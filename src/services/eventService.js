const { query } = require('../db');
const logger = require('../utils/logger');

const createEvent = async (name, totalTickets) => {
  try {
    const result = await query(
      `INSERT INTO events (name, total_tickets, available_tickets)
       VALUES ($1, $2, $2)
       RETURNING id, name, total_tickets as "totalTickets", available_tickets as "availableTickets", created_at as "createdAt", updated_at as "updatedAt"`,
      [name, totalTickets]
    );

    const event = result.rows[0];
    logger.info(`Created event "${event.name}" with ${totalTickets} tickets`);
    return event;
  } catch (error) {
    logger.error('Failed to create event:', error);
    throw error;
  }
};

const getEventById = async (id) => {
  try {
    const result = await query(
      `SELECT id, name, total_tickets as "totalTickets", available_tickets as "availableTickets", created_at as "createdAt", updated_at as "updatedAt"
       FROM events
       WHERE id = $1`,
      [id]
    );

    return result.rows[0] || null;
  } catch (error) {
    logger.error(`Could not fetch event ${id}:`, error);
    throw error;
  }
};

module.exports = {
  createEvent,
  getEventById,
};
