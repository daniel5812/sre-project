import app from './src/server.js';
import logger from './src/logger.js';

const PORT = process.env.PORT || 3000;

async function init() {
  try {
    app.listen(PORT, () => {
      logger.info(JSON.stringify({
        timestamp: new Date().toISOString(),
        message: 'API is running',
        port: PORT
      }));
    });
  } catch (error) {
    logger.error(JSON.stringify({
      timestamp: new Date().toISOString(),
      message: 'Failed to start API',
      error: error.message,
      stack: error.stack
    }));
    process.exit(1);
  }
}

init();