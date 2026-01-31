require('dotenv').config();

// Use simple SQLite database instead of PostgreSQL
// This allows the app to run without installing PostgreSQL
const pool = require('./database-simple');

module.exports = pool;
