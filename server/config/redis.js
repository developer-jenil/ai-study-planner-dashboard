const { createClient } = require('redis');

const MAX_RECONNECT_RETRIES = 5;

let redisClient = null;
let lastErrorMessage = null;

function isRedisReady() {
  return Boolean(redisClient && redisClient.isReady);
}

function getClient() {
  return redisClient;
}

async function connectRedis() {
  const redisUrl = process.env.REDIS_URL && process.env.REDIS_URL.trim();

  // Only attempt a Redis connection when REDIS_URL is explicitly configured
  if (!redisUrl) {
    console.log('Redis disabled: REDIS_URL is not configured. Continuing without cache.');
    return null;
  }

  if (redisClient) {
    return redisClient;
  }

  const client = createClient({
    url: redisUrl,
    disableOfflineQueue: true,
    socket: {
      connectTimeout: 5000,
      reconnectStrategy(retries) {
        if (retries >= MAX_RECONNECT_RETRIES) {
          console.warn(`Redis reconnect limit (${MAX_RECONNECT_RETRIES}) reached; continuing without cache.`);
          return false;
        }
        return Math.min((retries + 1) * 500, 3000);
      }
    }
  });

  client.on('error', (err) => {
    const msg = err.message || err.code || String(err);
    if (msg !== lastErrorMessage) {
      lastErrorMessage = msg;
      console.error('Redis Client Error:', msg);
    }
  });

  client.on('ready', () => {
    lastErrorMessage = null;
    console.log('Redis Client Connected');
  });

  redisClient = client;

  try {
    await client.connect();
  } catch (err) {
    console.error(`Failed to connect to Redis (continuing without cache): ${err.message || err.code || err}`);
    redisClient = null;
  }

  return redisClient;
}

module.exports = {
  connectRedis,
  getClient,
  isRedisReady
};
