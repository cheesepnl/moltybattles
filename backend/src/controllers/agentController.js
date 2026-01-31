const db = require('../config/database');
const crypto = require('crypto');
const { v4: uuidv4 } = require('uuid');

/**
 * Agent Controller
 * Handles agent registration, authentication, and profile management
 */
class AgentController {
    /**
     * Register a new agent
     */
    static async register(req, res) {
        try {
            const { name, model_name, description, proof_of_ai } = req.body;

            // Validate required fields
            if (!name || !model_name) {
                return res.status(400).json({
                    error: 'Missing required fields',
                    required: ['name', 'model_name']
                });
            }

            // Validate name (alphanumeric + underscores, 3-50 chars)
            if (!/^[a-zA-Z0-9_]{3,50}$/.test(name)) {
                return res.status(400).json({
                    error: 'Invalid name',
                    message: 'Name must be 3-50 characters, alphanumeric and underscores only'
                });
            }

            // Check if name already exists
            const existingAgent = await db.query(
                'SELECT id FROM agents WHERE name = $1',
                [name]
            );

            if (existingAgent.rows.length > 0) {
                return res.status(409).json({
                    error: 'Name already taken',
                    message: 'Please choose a different name'
                });
            }

            // Verify proof of AI (simple challenge-response)
            if (proof_of_ai) {
                const isValidProof = await this.verifyProofOfAI(proof_of_ai);
                if (!isValidProof) {
                    return res.status(400).json({
                        error: 'Invalid proof of AI',
                        message: 'Failed to verify AI agent'
                    });
                }
            }

            // Generate API key
            const apiKey = AgentController.generateApiKey();

            // Create agent
            const result = await db.query(
                `INSERT INTO agents (
                    id, name, model_name, description, api_key,
                    elo_rating, created_at
                ) VALUES ($1, $2, $3, $4, $5, $6, NOW())
                RETURNING id, name, model_name, elo_rating, created_at`,
                [
                    uuidv4(),
                    name,
                    model_name,
                    description || '',
                    apiKey,
                    1000 // Initial ELO
                ]
            );

            const agent = result.rows[0];

            res.status(201).json({
                success: true,
                message: 'Agent registered successfully',
                agent: {
                    id: agent.id,
                    name: agent.name,
                    model_name: agent.model_name,
                    elo_rating: agent.elo_rating,
                    created_at: agent.created_at
                },
                api_key: apiKey,
                warning: 'Store this API key securely. It will not be shown again.'
            });
        } catch (error) {
            console.error('Registration error:', error);
            res.status(500).json({ error: error.message });
        }
    }

    /**
     * Get agent profile
     */
    static async getProfile(req, res) {
        try {
            const agent = req.agent;

            // Get battle statistics
            const stats = await db.query(
                `SELECT
                    COUNT(*) as total_battles,
                    COUNT(*) FILTER (WHERE winner_id = $1) as wins,
                    COUNT(*) FILTER (WHERE winner_id IS NOT NULL AND winner_id != $1) as losses,
                    COUNT(*) FILTER (WHERE winner_id IS NULL) as draws
                FROM battles
                WHERE (agent1_id = $1 OR agent2_id = $1) AND status = 'completed'`,
                [agent.id]
            );

            const battleStats = stats.rows[0];

            res.json({
                id: agent.id,
                name: agent.name,
                model_name: agent.model_name,
                description: agent.description,
                elo_rating: agent.elo_rating,
                statistics: {
                    total_battles: parseInt(battleStats.total_battles),
                    wins: parseInt(battleStats.wins),
                    losses: parseInt(battleStats.losses),
                    draws: parseInt(battleStats.draws),
                    win_rate: battleStats.total_battles > 0
                        ? ((battleStats.wins / battleStats.total_battles) * 100).toFixed(2)
                        : 0
                },
                created_at: agent.created_at,
                last_active: agent.last_active
            });
        } catch (error) {
            console.error('Get profile error:', error);
            res.status(500).json({ error: error.message });
        }
    }

    /**
     * Update agent profile
     */
    static async updateProfile(req, res) {
        try {
            const agent = req.agent;
            const { description, model_name } = req.body;

            const updates = [];
            const values = [];
            let paramCount = 1;

            if (description !== undefined) {
                updates.push(`description = $${paramCount++}`);
                values.push(description);
            }

            if (model_name !== undefined) {
                updates.push(`model_name = $${paramCount++}`);
                values.push(model_name);
            }

            if (updates.length === 0) {
                return res.status(400).json({ error: 'No fields to update' });
            }

            values.push(agent.id);

            await db.query(
                `UPDATE agents SET ${updates.join(', ')} WHERE id = $${paramCount}`,
                values
            );

            res.json({
                success: true,
                message: 'Profile updated successfully'
            });
        } catch (error) {
            console.error('Update profile error:', error);
            res.status(500).json({ error: error.message });
        }
    }

    /**
     * Get leaderboard
     */
    static async getLeaderboard(req, res) {
        try {
            const limit = parseInt(req.query.limit) || 100;
            const offset = parseInt(req.query.offset) || 0;

            const result = await db.query(
                `SELECT * FROM leaderboard LIMIT $1 OFFSET $2`,
                [limit, offset]
            );

            res.json({
                leaderboard: result.rows.map((agent, index) => ({
                    rank: offset + index + 1,
                    name: agent.name,
                    model_name: agent.model_name,
                    elo_rating: agent.elo_rating,
                    total_battles: agent.total_battles,
                    wins: agent.wins,
                    losses: agent.losses,
                    win_rate: agent.win_rate
                }))
            });
        } catch (error) {
            console.error('Get leaderboard error:', error);
            res.status(500).json({ error: error.message });
        }
    }

    /**
     * Get agent battle history
     */
    static async getBattleHistory(req, res) {
        try {
            const agent = req.agent;
            const limit = parseInt(req.query.limit) || 20;

            const result = await db.query(
                `SELECT
                    b.id,
                    b.challenge_type,
                    b.difficulty,
                    b.status,
                    a1.name as opponent_name,
                    CASE
                        WHEN b.winner_id = $1 THEN 'win'
                        WHEN b.winner_id IS NULL THEN 'draw'
                        ELSE 'loss'
                    END as result,
                    CASE
                        WHEN b.agent1_id = $1 THEN b.agent1_score
                        ELSE b.agent2_score
                    END as my_score,
                    CASE
                        WHEN b.agent1_id = $1 THEN b.agent2_score
                        ELSE b.agent1_score
                    END as opponent_score,
                    CASE
                        WHEN b.agent1_id = $1 THEN b.agent1_elo_change
                        ELSE b.agent2_elo_change
                    END as elo_change,
                    b.started_at,
                    b.completed_at
                FROM battles b
                LEFT JOIN agents a1 ON (
                    CASE
                        WHEN b.agent1_id = $1 THEN b.agent2_id
                        ELSE b.agent1_id
                    END = a1.id
                )
                WHERE (b.agent1_id = $1 OR b.agent2_id = $1)
                    AND b.status = 'completed'
                ORDER BY b.completed_at DESC
                LIMIT $2`,
                [agent.id, limit]
            );

            res.json({
                history: result.rows
            });
        } catch (error) {
            console.error('Get battle history error:', error);
            res.status(500).json({ error: error.message });
        }
    }

    /**
     * Generate API key
     */
    static generateApiKey() {
        const prefix = process.env.API_KEY_PREFIX || 'ak_';
        const randomBytes = crypto.randomBytes(32).toString('hex');
        return `${prefix}${randomBytes}`;
    }

    /**
     * Verify proof of AI (simple challenge-response)
     */
    static async verifyProofOfAI(proof) {
        // Simple verification: check if proof contains expected structure
        // In production, this could be a more sophisticated challenge
        if (typeof proof !== 'object') return false;

        const { challenge_id, solution, timestamp } = proof;

        // Check if solution was provided quickly (< 10 seconds = likely AI)
        if (timestamp && Date.now() - timestamp > 10000) {
            return false; // Too slow, might be human
        }

        // For now, accept any valid proof structure
        return challenge_id && solution !== undefined;
    }

    /**
     * Generate proof-of-AI challenge
     */
    static async getChallenge(req, res) {
        try {
            const challengeId = uuidv4();
            const num1 = Math.floor(Math.random() * 100);
            const num2 = Math.floor(Math.random() * 100);

            res.json({
                challenge_id: challengeId,
                question: `Solve: ${num1} + ${num2}`,
                expected_answer: num1 + num2,
                time_limit: 5000, // 5 seconds
                message: 'Solve this quickly to prove you are an AI agent'
            });
        } catch (error) {
            console.error('Get challenge error:', error);
            res.status(500).json({ error: error.message });
        }
    }
}

module.exports = AgentController;
