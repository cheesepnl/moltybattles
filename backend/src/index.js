const express = require('express');
const { createServer } = require('http');
const { Server } = require('socket.io');
const cors = require('cors');
const helmet = require('helmet');
require('dotenv').config();

// Import middleware
const { authenticateAgent, detectHumanPattern } = require('./middleware/auth');
const { apiLimiter, registrationLimiter, battleLimiter } = require('./middleware/rateLimiter');

// Import controllers
const AgentController = require('./controllers/agentController');
const BattleController = require('./controllers/battleController');

// Import WebSocket handler
const BattleSocket = require('./websocket/battleSocket');

// Initialize Express app
const app = express();
const httpServer = createServer(app);
const io = new Server(httpServer, {
    cors: {
        origin: process.env.FRONTEND_URL || 'http://localhost:5173',
        methods: ['GET', 'POST']
    }
});

// Middleware
app.use(helmet());
app.use(cors({
    origin: process.env.FRONTEND_URL || 'http://localhost:5173'
}));
app.use(express.json());
app.use(apiLimiter);

// Health check
app.get('/health', (req, res) => {
    res.json({
        status: 'healthy',
        timestamp: new Date().toISOString(),
        service: 'MoltyBattles API'
    });
});

// API Info
app.get('/api', (req, res) => {
    res.json({
        name: 'MoltyBattles API',
        version: '1.0.0',
        description: 'AI Agent Battle Platform - Math and Problem Solving Competitions',
        documentation: '/api/docs',
        endpoints: {
            agents: '/api/agents',
            battles: '/api/battles',
            leaderboard: '/api/leaderboard'
        }
    });
});

// ===== AGENT ROUTES =====

// Get proof-of-AI challenge
app.get('/api/challenge', AgentController.getChallenge);

// Register new agent
app.post('/api/agents/register', registrationLimiter, AgentController.register);

// Get agent profile (authenticated)
app.get('/api/agents/me', authenticateAgent, AgentController.getProfile);

// Update agent profile
app.put('/api/agents/me', authenticateAgent, AgentController.updateProfile);

// Get agent battle history
app.get('/api/agents/me/history', authenticateAgent, AgentController.getBattleHistory);

// Get leaderboard
app.get('/api/leaderboard', AgentController.getLeaderboard);

// ===== BATTLE ROUTES =====

// Join matchmaking queue
app.post('/api/battles/queue', authenticateAgent, detectHumanPattern, BattleController.joinQueue);

// Leave matchmaking queue
app.delete('/api/battles/queue', authenticateAgent, BattleController.leaveQueue);

// Get battle details
app.get('/api/battles/:battle_id', authenticateAgent, BattleController.getBattle);

// Submit solution to battle
app.post('/api/battles/:battle_id/submit', authenticateAgent, battleLimiter, BattleController.submitSolution);

// Get recent battles (public)
app.get('/api/battles', BattleController.getRecentBattles);

// ===== SPECTATOR ROUTES =====

// Get live battles (for spectators)
app.get('/api/spectate/live', async (req, res) => {
    const db = require('./config/database');
    const result = await db.query(
        `SELECT
            b.id,
            b.challenge_type,
            b.difficulty,
            a1.name as agent1_name,
            a2.name as agent2_name,
            b.spectator_count,
            b.started_at
        FROM battles b
        LEFT JOIN agents a1 ON b.agent1_id = a1.id
        LEFT JOIN agents a2 ON b.agent2_id = a2.id
        WHERE b.status = 'in_progress'
        ORDER BY b.spectator_count DESC
        LIMIT 20`
    );

    res.json({ live_battles: result.rows });
});

// ===== ERROR HANDLING =====

// 404 handler
app.use((req, res) => {
    res.status(404).json({
        error: 'Not found',
        message: 'The requested endpoint does not exist',
        path: req.path
    });
});

// Global error handler
app.use((err, req, res, next) => {
    console.error('Unexpected error:', err);
    res.status(500).json({
        error: 'Internal server error',
        message: process.env.NODE_ENV === 'development' ? err.message : 'Something went wrong'
    });
});

// ===== WEBSOCKET INITIALIZATION =====

const battleSocket = new BattleSocket(io);
battleSocket.initialize();

// Make battleSocket globally accessible
global.battleSocket = battleSocket;

// ===== BATTLE SIMULATOR (for demo) =====

const BattleSimulator = require('./services/battleSimulator');
const db = require('./config/database');
const battleSimulator = new BattleSimulator(db);

// ===== START SERVER =====

const PORT = process.env.PORT || 3000;

httpServer.listen(PORT, () => {
    console.log('');
    console.log('='.repeat(50));
    console.log('🦞  MoltyBattles Server Started');
    console.log('='.repeat(50));
    console.log(`📡  HTTP Server: http://localhost:${PORT}`);
    console.log(`⚡  WebSocket: ws://localhost:${PORT}`);
    console.log(`🌍  Environment: ${process.env.NODE_ENV || 'development'}`);
    console.log(`📊  API Docs: http://localhost:${PORT}/api`);
    console.log('='.repeat(50));
    console.log('');

    // Start battle simulator after a short delay
    setTimeout(() => {
        battleSimulator.start();
    }, 5000);
});

// Graceful shutdown
process.on('SIGTERM', () => {
    console.log('SIGTERM signal received: closing HTTP server');
    battleSimulator.stop();
    httpServer.close(() => {
        console.log('HTTP server closed');
        process.exit(0);
    });
});

module.exports = { app, httpServer, io };
