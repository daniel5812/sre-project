import { Kafka } from 'kafkajs';
import log4js from 'log4js';

log4js.configure({
  appenders: {
    console: { type: 'stdout' }
  },
  categories: {
    default: { appenders: ['console'], level: 'info' }
  }
});

const logger = log4js.getLogger();

const KAFKA_BROKER = process.env.KAFKA_BROKER || 'kafka:29092';
const TOPIC = process.env.KAFKA_TOPIC || 'sre_mysql.appdb.items';

const kafka = new Kafka({
  clientId: 'cdc-consumer',
  brokers: [KAFKA_BROKER]
});

const consumer = kafka.consumer({ groupId: 'cdc-group' });


function getOperationName(op) {
  const operations = {
    'c': 'insert',
    'u': 'update',
    'd': 'delete',
    'r': 'snapshot'
  };
  return operations[op] || 'unknown';
}

async function consumeMessages() {
  await consumer.connect();
  await consumer.subscribe({ topic: TOPIC, fromBeginning: true });

  await consumer.run({
    eachMessage: async ({ topic, partition, message }) => {
        try {
        if (!message.value) {
            logger.info(JSON.stringify({
            timestamp: new Date().toISOString(),
            source: 'cdc',
            table: 'items',
            topic,
            partition,
            operation: 'tombstone',
            key: message.key ? message.key.toString() : null,
            offset: message.offset
            }));
            return;
        }

        const rawData = JSON.parse(message.value.toString());

        const data = rawData.payload || rawData;

        const op = data.op || 'unknown';
        const opName = getOperationName(op);

        logger.info(JSON.stringify({
            timestamp: new Date().toISOString(),
            source: 'cdc',
            table: 'items',
            topic,
            partition,
            operation: opName,
            op_code: op,
            key: message.key ? message.key.toString() : null,
            before: data.before || null,
            after: data.after || null,
            offset: message.offset
        }));
        } catch (error) {
        logger.error(JSON.stringify({
            timestamp: new Date().toISOString(),
            source: 'cdc',
            error: error.message,
            message: message.value ? message.value.toString() : null
        }));
        }
    }
  });
}

async function start() {
  try {
    logger.info(JSON.stringify({
    timestamp: new Date().toISOString(),
    message: 'CDC Consumer started',
    broker: KAFKA_BROKER,
    topic: TOPIC
    }));

    await consumeMessages();
  } catch (error) {
    logger.error(JSON.stringify({
      timestamp: new Date().toISOString(),
      message: 'CDC Consumer error',
      error: error.message,
      stack: error.stack
    }));
    process.exit(1);
  }
}

start();
