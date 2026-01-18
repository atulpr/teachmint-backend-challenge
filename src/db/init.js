const fs = require('fs');
const path = require('path');
const { query } = require('./index');
const logger = require('../utils/logger');

const initDB = async () => {
  try {
    const schemaPath = path.join(__dirname, 'schema.sql');
    const schema = fs.readFileSync(schemaPath, 'utf8');
    
    // Run the SQL to create tables
    await query(schema);
    
    logger.info('Database tables created');
    
    // Add some test events
    await seedData();
    
    if (require.main === module) {
      process.exit(0);
    }
  } catch (error) {
    logger.error('Could not set up database:', error);
    if (require.main === module) {
      process.exit(1);
    }
    throw error;
  }
};

const seedData = async () => {
  try {
    const { query } = require('./index');
    
    // Only seed if there are no events yet
    const result = await query('SELECT COUNT(*) FROM events');
    if (parseInt(result.rows[0].count) > 0) {
      logger.info('Events already exist, skipping seed');
      return;
    }
    
    // Add diverse events with different ticket counts
    const eventsResult = await query(`
      INSERT INTO events (name, total_tickets, available_tickets)
      VALUES 
        ('Summer Music Festival', 100, 100),
        ('Tech Conference 2024', 50, 50),
        ('Comedy Night', 200, 200),
        ('Rock Concert', 500, 500),
        ('Theater Show', 30, 30),
        ('Sports Championship', 1000, 1000),
        ('Art Exhibition', 75, 75),
        ('Food Festival', 300, 300)
      RETURNING id, name, available_tickets
    `);
    
    logger.info(`Added ${eventsResult.rows.length} sample events`);
    
    // Add some sample bookings to show the system in action
    const events = eventsResult.rows;
    
    // Book some tickets for different events and users
    const bookings = [
      // User alice has 2 tickets for event 1 (max limit)
      { eventId: events[0].id, userId: 'alice', ticketCount: 2 },
      // User bob has 1 ticket for event 1
      { eventId: events[0].id, userId: 'bob', ticketCount: 1 },
      // User charlie has 2 tickets for event 2
      { eventId: events[1].id, userId: 'charlie', ticketCount: 2 },
      // User diana has 1 ticket for event 3
      { eventId: events[2].id, userId: 'diana', ticketCount: 1 },
      // User eve has 2 tickets for event 3
      { eventId: events[2].id, userId: 'eve', ticketCount: 2 },
      // User frank has 1 ticket for event 4
      { eventId: events[3].id, userId: 'frank', ticketCount: 1 },
    ];
    
    for (const booking of bookings) {
      // Create booking
      await query(`
        INSERT INTO bookings (event_id, user_id, ticket_count, status)
        VALUES ($1, $2, $3, 'active')
      `, [booking.eventId, booking.userId, booking.ticketCount]);
      
      // Update available tickets
      await query(`
        UPDATE events
        SET available_tickets = available_tickets - $1
        WHERE id = $2
      `, [booking.ticketCount, booking.eventId]);
    }
    
    // Add one cancelled booking to show cancellation works
    const cancelledBooking = await query(`
      INSERT INTO bookings (event_id, user_id, ticket_count, status)
      VALUES ($1, $2, $3, 'cancelled')
      RETURNING id
    `, [events[0].id, 'grace', 1]);
    
    // Don't update available_tickets for cancelled booking since it was never active
    // (or you could simulate: it was booked then cancelled, so tickets were returned)
    
    logger.info(`Added ${bookings.length} sample bookings (1 cancelled)`);
    logger.info('Sample data ready for testing!');
  } catch (error) {
    logger.error('Could not add sample events:', error);
    // Don't crash if seeding fails
  }
};

module.exports = { initDB, seedData };
