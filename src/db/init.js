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
    
    await query(`
      INSERT INTO events (name, total_tickets, available_tickets)
      VALUES 
        ('Summer Music Festival', 100, 100),
        ('Tech Conference 2024', 50, 50),
        ('Comedy Night', 200, 200)
    `);
    
    logger.info('Added sample events');
  } catch (error) {
    logger.error('Could not add sample events:', error);
    // Don't crash if seeding fails
  }
};

module.exports = { initDB, seedData };
