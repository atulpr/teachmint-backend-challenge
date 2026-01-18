const express = require('express');
const cors = require('cors');
const routes = require('./routes');
const errorHandler = require('./middlewares/error');
const logger = require('./utils/logger');

const app = express();

app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Log requests
app.use((req, res, next) => {
  logger.info(`${req.method} ${req.path}`);
  next();
});

app.use('/api', routes);

// Quick health check
app.get('/health', (req, res) => {
  res.json({ status: 'ok' });
});

// Handle errors (this needs to be last)
app.use(errorHandler);

module.exports = app;
