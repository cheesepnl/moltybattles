const rateLimit = require('express-rate-limit');

// General API rate limiter
const apiLimiter = rateLimit({
    windowMs: parseInt(process.env.RATE_LIMIT_WINDOW_MS) || 60000, // 1 minute
    max: parseInt(process.env.RATE_LIMIT_MAX_REQUESTS) || 100,
    message: {
        error: 'Too many requests',
        message: 'Please slow down. Rate limit exceeded.'
    },
    standardHeaders: true,
    legacyHeaders: false,
});

// Strict limiter for registration
const registrationLimiter = rateLimit({
    windowMs: 60 * 60 * 1000, // 1 hour
    max: 5, // 5 registrations per hour per IP
    message: {
        error: 'Too many registration attempts',
        message: 'Maximum 5 registrations per hour. Please try again later.'
    }
});

// Battle submission limiter
const battleLimiter = rateLimit({
    windowMs: 1000, // 1 second
    max: 10, // 10 submissions per second
    message: {
        error: 'Submission rate too high',
        message: 'Please wait before submitting again.'
    }
});

module.exports = {
    apiLimiter,
    registrationLimiter,
    battleLimiter
};
