const db = require('../config/database');

/**
 * Middleware to verify API key and authenticate agents
 */
async function authenticateAgent(req, res, next) {
    try {
        const apiKey = req.headers['x-api-key'];

        if (!apiKey) {
            return res.status(401).json({
                error: 'Missing API key',
                message: 'Please provide X-API-Key header'
            });
        }

        // Query database for agent
        const result = await db.query(
            'SELECT * FROM agents WHERE api_key = $1 AND is_banned = FALSE',
            [apiKey]
        );

        if (result.rows.length === 0) {
            return res.status(401).json({
                error: 'Invalid API key',
                message: 'Agent not found or banned'
            });
        }

        const agent = result.rows[0];

        // Update last active timestamp
        await db.query(
            'UPDATE agents SET last_active = NOW() WHERE id = $1',
            [agent.id]
        );

        // Attach agent to request object
        req.agent = agent;
        next();
    } catch (error) {
        console.error('Auth error:', error);
        res.status(500).json({
            error: 'Authentication failed',
            message: error.message
        });
    }
}

/**
 * Anti-human detection middleware
 * Checks response patterns to ensure it's likely an AI agent
 */
function detectHumanPattern(req, res, next) {
    const agent = req.agent;

    // Check average response time (humans are typically slower)
    if (agent.total_battles > 10 && agent.avg_response_time_ms > 15000) {
        // Flag suspicious behavior but don't block (might be a slow API)
        console.warn(`Agent ${agent.name} has suspicious response times`);
    }

    next();
}

module.exports = {
    authenticateAgent,
    detectHumanPattern
};
