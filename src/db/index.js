const { Pool } = require('pg');
const config = require('../config');
const logger = require('../utils/logger');

// Just one database pool for the whole app
let pool = null;

const getPool = () => {
  if (pool) {
    return pool;
  }

  pool = new Pool({
    host: config.db.host,
    port: config.db.port,
    database: config.db.name,
    user: config.db.user,
    password: config.db.password,
    max: 20,
    idleTimeoutMillis: 30000,
    connectionTimeoutMillis: 2000,
  });

  pool.on('error', (err) => {
    logger.error('Database connection error:', err);
    process.exit(-1);
  });

  return pool;
};

const connectDB = async () => {
  try {
    const dbPool = getPool();
    const client = await dbPool.connect();
    const result = await client.query('SELECT NOW()');
    logger.info('Connected to database');
    client.release();
    return dbPool;
  } catch (error) {
    logger.error('Could not connect to database:', error);
    throw error;
  }
};

const query = async (text, params) => {
  const dbPool = getPool();
  const start = Date.now();
  try {
    const result = await dbPool.query(text, params);
    const duration = Date.now() - start;
    logger.debug(`Query took ${duration}ms`);
    return result;
  } catch (error) {
    logger.error('Query failed:', error.message);
    throw error;
  }
};

const getClient = async () => {
  const dbPool = getPool();
  const client = await dbPool.connect();
  
  // Warn if a client is held for too long
  const timeout = setTimeout(() => {
    logger.error('Database client checked out for over 5 seconds - might be leaking');
  }, 5000);
  
  const originalRelease = client.release.bind(client);
  client.release = () => {
    clearTimeout(timeout);
    return originalRelease();
  };
  
  return client;
};

// Create the pool when this module loads
const poolInstance = getPool();

module.exports = { pool: poolInstance, connectDB, query, getClient };
