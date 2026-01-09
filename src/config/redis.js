const redis = require('redis');

const client = redis.createClient({
    url: process.env.REDIS_URL
});

client.on('error', (err) => console.log('Redis Client Error', err));
client.on('connect', () => console.log('Redis Client Connected'));

// We need to connect explicitly in v4+
(async () => {
    try {
        await client.connect();
    } catch (err) {
        console.error('Failed to connect to Redis', err);
    }
})();

module.exports = client;
