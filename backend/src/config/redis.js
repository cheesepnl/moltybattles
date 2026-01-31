require('dotenv').config();

// Use simple in-memory Redis replacement
// This allows the app to run without installing Redis
const redisClient = require('./redis-simple');

module.exports = redisClient;
