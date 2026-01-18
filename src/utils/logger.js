const colors = {
  reset: '\x1b[0m',
  red: '\x1b[31m',
  green: '\x1b[32m',
  yellow: '\x1b[33m',
  blue: '\x1b[34m',
  gray: '\x1b[90m',
};

const getTimestamp = () => {
  return new Date().toISOString();
};

const logger = {
  info: (message, data) => {
    const timestamp = getTimestamp();
    console.log(`${colors.green}info${colors.reset} [${timestamp}] ${message}`, data || '');
  },

  error: (message, error) => {
    const timestamp = getTimestamp();
    if (error) {
      console.error(`${colors.red}error${colors.reset} [${timestamp}] ${message}`, error);
    } else {
      console.error(`${colors.red}error${colors.reset} [${timestamp}] ${message}`);
    }
  },

  debug: (message, data) => {
    if (process.env.NODE_ENV !== 'production') {
      const timestamp = getTimestamp();
      console.log(`${colors.gray}debug${colors.reset} [${timestamp}] ${message}`, data || '');
    }
  },
};

module.exports = logger;
