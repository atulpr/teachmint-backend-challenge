const { getClient } = require('../db');
const { BOOKING_STATUS, MAX_TICKETS_PER_USER } = require('../utils/constants');
const logger = require('../utils/logger');

const bookTicket = async (eventId, userId, ticketCount) => {
  const client = await getClient();

  try {
    await client.query('BEGIN');

    // Lock the event row so no one else can book at the same time
    const eventQuery = await client.query(
      `SELECT id, name, total_tickets, available_tickets
       FROM events
       WHERE id = $1
       FOR UPDATE`,
      [eventId]
    );

    if (eventQuery.rows.length === 0) {
      await client.query('ROLLBACK');
      client.release();
      throw new Error('Event not found');
    }

    const event = eventQuery.rows[0];

    // See how many tickets this user already has for this event
    const userBookings = await client.query(
      `SELECT ticket_count
       FROM bookings
       WHERE event_id = $1 AND user_id = $2 AND status = $3`,
      [eventId, userId, BOOKING_STATUS.ACTIVE]
    );

    const currentTickets = userBookings.rows.reduce(
      (total, row) => total + parseInt(row.ticket_count),
      0
    );

    // Can't book more than 2 tickets per event
    if (currentTickets + ticketCount > MAX_TICKETS_PER_USER) {
      await client.query('ROLLBACK');
      client.release();
      throw new Error(
        `You can only book ${MAX_TICKETS_PER_USER} tickets per event. You already have ${currentTickets} ticket(s).`
      );
    }

    // Make sure there are enough tickets left
    const availableTickets = parseInt(event.available_tickets);
    if (availableTickets < ticketCount) {
      await client.query('ROLLBACK');
      client.release();
      throw new Error(
        `Only ${availableTickets} ticket(s) left for this event.`
      );
    }

    // Create the booking
    const newBooking = await client.query(
      `INSERT INTO bookings (event_id, user_id, ticket_count, status)
       VALUES ($1, $2, $3, $4)
       RETURNING id, event_id as "eventId", user_id as "userId", ticket_count as "ticketCount", status, created_at as "createdAt", updated_at as "updatedAt"`,
      [eventId, userId, ticketCount, BOOKING_STATUS.ACTIVE]
    );

    const booking = newBooking.rows[0];

    // Reduce the available tickets
    await client.query(
      `UPDATE events
       SET available_tickets = available_tickets - $1
       WHERE id = $2`,
      [ticketCount, eventId]
    );

    await client.query('COMMIT');
    client.release();

    logger.info(`Booking ${booking.id} created - ${userId} booked ${ticketCount} ticket(s)`);

    return booking;
  } catch (error) {
    await client.query('ROLLBACK').catch(() => {});
    client.release();
    logger.error('Failed to book ticket:', error.message);
    throw error;
  }
};

const cancelBooking = async (bookingId) => {
  const client = await getClient();

  try {
    await client.query('BEGIN');

    // Get the booking and lock it
    const bookingQuery = await client.query(
      `SELECT id, event_id, user_id, ticket_count, status
       FROM bookings
       WHERE id = $1
       FOR UPDATE`,
      [bookingId]
    );

    if (bookingQuery.rows.length === 0) {
      await client.query('ROLLBACK');
      client.release();
      throw new Error('Booking not found');
    }

    const booking = bookingQuery.rows[0];

    if (booking.status === BOOKING_STATUS.CANCELLED) {
      await client.query('ROLLBACK');
      client.release();
      throw new Error('This booking is already cancelled');
    }

    // Lock the event so we can update ticket counts safely
    await client.query(
      `SELECT id FROM events WHERE id = $1 FOR UPDATE`,
      [booking.event_id]
    );

    // Mark booking as cancelled
    await client.query(
      `UPDATE bookings
       SET status = $1
       WHERE id = $2`,
      [BOOKING_STATUS.CANCELLED, bookingId]
    );

    // Put the tickets back
    await client.query(
      `UPDATE events
       SET available_tickets = available_tickets + $1
       WHERE id = $2`,
      [booking.ticket_count, booking.event_id]
    );

    await client.query('COMMIT');
    client.release();

    logger.info(`Booking ${bookingId} cancelled - ${booking.ticket_count} ticket(s) returned`);

    return {
      id: booking.id,
      eventId: booking.event_id,
      userId: booking.user_id,
      ticketCount: parseInt(booking.ticket_count),
      status: BOOKING_STATUS.CANCELLED,
    };
  } catch (error) {
    await client.query('ROLLBACK').catch(() => {});
    client.release();
    logger.error('Failed to cancel booking:', error.message);
    throw error;
  }
};

const getBookingById = async (id) => {
  try {
    const { query } = require('../db');
    
    const result = await query(
      `SELECT 
        b.id, 
        b.event_id as "eventId", 
        b.user_id as "userId", 
        b.ticket_count as "ticketCount", 
        b.status, 
        b.created_at as "createdAt", 
        b.updated_at as "updatedAt",
        e.id as "eventId",
        e.name as "eventName"
       FROM bookings b
       LEFT JOIN events e ON b.event_id = e.id
       WHERE b.id = $1`,
      [id]
    );

    if (result.rows.length === 0) {
      return null;
    }

    const row = result.rows[0];
    return {
      id: row.id,
      eventId: row.eventId,
      userId: row.userId,
      ticketCount: parseInt(row.ticketCount),
      status: row.status,
      createdAt: row.createdAt,
      updatedAt: row.updatedAt,
      event: row.eventName ? {
        id: row.eventId,
        name: row.eventName,
      } : null,
    };
  } catch (error) {
    logger.error(`Could not fetch booking ${id}:`, error);
    throw error;
  }
};

const getUserBookings = async (userId) => {
  try {
    const { query } = require('../db');
    
    const result = await query(
      `SELECT 
        b.id, 
        b.event_id as "eventId", 
        b.user_id as "userId", 
        b.ticket_count as "ticketCount", 
        b.status, 
        b.created_at as "createdAt", 
        b.updated_at as "updatedAt",
        e.id as "eventId",
        e.name as "eventName"
       FROM bookings b
       LEFT JOIN events e ON b.event_id = e.id
       WHERE b.user_id = $1 AND b.status = $2
       ORDER BY b.created_at DESC`,
      [userId, BOOKING_STATUS.ACTIVE]
    );

    return result.rows.map((row) => ({
      id: row.id,
      eventId: row.eventId,
      userId: row.userId,
      ticketCount: parseInt(row.ticketCount),
      status: row.status,
      createdAt: row.createdAt,
      updatedAt: row.updatedAt,
      event: row.eventName ? {
        id: row.eventId,
        name: row.eventName,
      } : null,
    }));
  } catch (error) {
    logger.error(`Could not fetch bookings for user ${userId}:`, error);
    throw error;
  }
};

module.exports = {
  bookTicket,
  cancelBooking,
  getBookingById,
  getUserBookings,
};
