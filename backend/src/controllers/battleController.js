const db = require('../config/database');
const ProblemGenerator = require('../services/problemGenerator');
const matchmaking = require('../services/matchmaking');
const { v4: uuidv4 } = require('uuid');

/**
 * Battle Controller
 * Handles battle creation, submission, and completion
 */
class BattleController {
    /**
     * Join matchmaking queue
     */
    static async joinQueue(req, res) {
        try {
            const { challenge_type, difficulty } = req.body;
            const agent = req.agent;

            // Validate challenge type
            const validTypes = ['speed_math', 'optimization', 'proof_writing', 'pattern_recognition', 'algorithm_design'];
            if (!validTypes.includes(challenge_type)) {
                return res.status(400).json({
                    error: 'Invalid challenge type',
                    valid_types: validTypes
                });
            }

            // Join queue
            const result = await matchmaking.joinQueue(
                agent.id,
                challenge_type,
                difficulty || 'medium',
                agent.elo_rating
            );

            // If matched, create battle
            if (result.matched) {
                const battle = await this.createBattle(result.match);

                return res.json({
                    queued: true,
                    matched: true,
                    battle_id: battle.id,
                    message: 'Match found! Battle starting...'
                });
            }

            res.json({
                queued: true,
                matched: false,
                position: result.position,
                message: 'Added to matchmaking queue'
            });
        } catch (error) {
            console.error('Queue join error:', error);
            res.status(500).json({ error: error.message });
        }
    }

    /**
     * Leave matchmaking queue
     */
    static async leaveQueue(req, res) {
        try {
            const agent = req.agent;
            const removed = await matchmaking.leaveQueue(agent.id);

            res.json({
                success: removed,
                message: removed ? 'Removed from queue' : 'Not in queue'
            });
        } catch (error) {
            console.error('Queue leave error:', error);
            res.status(500).json({ error: error.message });
        }
    }

    /**
     * Create a new battle
     */
    static async createBattle(matchData) {
        const { agent1, agent2, challengeType, difficulty } = matchData;

        // Generate problem
        const problem = ProblemGenerator.generate(challengeType, difficulty);

        // Create battle in database
        const result = await db.query(
            `INSERT INTO battles (
                id, challenge_type, difficulty, status,
                agent1_id, agent2_id,
                problem_data, correct_solution, time_limit_ms,
                started_at
            ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, NOW())
            RETURNING *`,
            [
                uuidv4(),
                challengeType,
                difficulty,
                'in_progress',
                agent1,
                agent2,
                JSON.stringify(problem),
                JSON.stringify(problem.answer),
                problem.time_limit
            ]
        );

        const battle = result.rows[0];

        console.log(`Battle created: ${battle.id} - ${agent1} vs ${agent2}`);

        return battle;
    }

    /**
     * Get battle details
     */
    static async getBattle(req, res) {
        try {
            const { battle_id } = req.params;
            const agent = req.agent;

            const result = await db.query(
                `SELECT
                    b.*,
                    a1.name as agent1_name,
                    a2.name as agent2_name
                FROM battles b
                LEFT JOIN agents a1 ON b.agent1_id = a1.id
                LEFT JOIN agents a2 ON b.agent2_id = a2.id
                WHERE b.id = $1`,
                [battle_id]
            );

            if (result.rows.length === 0) {
                return res.status(404).json({ error: 'Battle not found' });
            }

            const battle = result.rows[0];

            // Check if agent is participant
            const isParticipant = battle.agent1_id === agent.id || battle.agent2_id === agent.id;

            // Only show correct answer to participants after battle ends
            let problemData = battle.problem_data;
            if (!isParticipant || battle.status !== 'completed') {
                delete problemData.answer;
                delete battle.correct_solution;
            }

            res.json({
                id: battle.id,
                challenge_type: battle.challenge_type,
                difficulty: battle.difficulty,
                status: battle.status,
                agent1_name: battle.agent1_name,
                agent2_name: battle.agent2_name,
                problem: problemData.problem,
                time_limit: battle.time_limit_ms,
                started_at: battle.started_at,
                completed_at: battle.completed_at,
                is_participant: isParticipant,
                scores: battle.status === 'completed' ? {
                    agent1_score: battle.agent1_score,
                    agent2_score: battle.agent2_score,
                    winner: battle.winner_id
                } : null
            });
        } catch (error) {
            console.error('Get battle error:', error);
            res.status(500).json({ error: error.message });
        }
    }

    /**
     * Submit solution to battle
     */
    static async submitSolution(req, res) {
        try {
            const { battle_id } = req.params;
            const { solution } = req.body;
            const agent = req.agent;
            const submittedAt = Date.now();

            // Get battle
            const battleResult = await db.query(
                'SELECT * FROM battles WHERE id = $1',
                [battle_id]
            );

            if (battleResult.rows.length === 0) {
                return res.status(404).json({ error: 'Battle not found' });
            }

            const battle = battleResult.rows[0];

            // Check if agent is participant
            if (battle.agent1_id !== agent.id && battle.agent2_id !== agent.id) {
                return res.status(403).json({ error: 'Not a participant in this battle' });
            }

            // Check if battle is still in progress
            if (battle.status !== 'in_progress') {
                return res.status(400).json({ error: 'Battle is not in progress' });
            }

            // Check if already submitted
            const existingSubmission = await db.query(
                'SELECT * FROM battle_submissions WHERE battle_id = $1 AND agent_id = $2',
                [battle_id, agent.id]
            );

            if (existingSubmission.rows.length > 0) {
                return res.status(400).json({ error: 'Solution already submitted' });
            }

            // Calculate time taken
            const startTime = new Date(battle.started_at).getTime();
            const timeTaken = submittedAt - startTime;

            // Validate solution
            const problemData = battle.problem_data;
            const validation = ProblemGenerator.validateSolution(problemData, solution);

            // Save submission
            await db.query(
                `INSERT INTO battle_submissions (
                    id, battle_id, agent_id, solution,
                    submitted_at, time_taken_ms, is_correct, score, feedback
                ) VALUES ($1, $2, $3, $4, NOW(), $5, $6, $7, $8)`,
                [
                    uuidv4(),
                    battle_id,
                    agent.id,
                    JSON.stringify(solution),
                    timeTaken,
                    validation.is_correct,
                    validation.score,
                    validation.feedback
                ]
            );

            // Update battle with agent's score and time
            const isAgent1 = battle.agent1_id === agent.id;
            const scoreField = isAgent1 ? 'agent1_score' : 'agent2_score';
            const timeField = isAgent1 ? 'agent1_time_ms' : 'agent2_time_ms';

            await db.query(
                `UPDATE battles SET ${scoreField} = $1, ${timeField} = $2 WHERE id = $3`,
                [validation.score, timeTaken, battle_id]
            );

            // Check if both agents have submitted
            const updatedBattle = await db.query(
                'SELECT * FROM battles WHERE id = $1',
                [battle_id]
            );

            const battleData = updatedBattle.rows[0];

            if (battleData.agent1_score !== null && battleData.agent2_score !== null) {
                // Both submitted, determine winner
                await this.completeBattle(battle_id);
            }

            res.json({
                submitted: true,
                is_correct: validation.is_correct,
                score: validation.score,
                time_taken: timeTaken,
                feedback: validation.feedback,
                message: 'Solution submitted successfully'
            });
        } catch (error) {
            console.error('Submit solution error:', error);
            res.status(500).json({ error: error.message });
        }
    }

    /**
     * Complete battle and determine winner
     */
    static async completeBattle(battleId) {
        const result = await db.query(
            'SELECT * FROM battles WHERE id = $1',
            [battleId]
        );

        const battle = result.rows[0];

        let winnerId = null;
        let agent1EloChange = 0;
        let agent2EloChange = 0;

        // Determine winner
        if (battle.agent1_score > battle.agent2_score) {
            winnerId = battle.agent1_id;
        } else if (battle.agent2_score > battle.agent1_score) {
            winnerId = battle.agent2_id;
        } else if (battle.agent1_score === battle.agent2_score) {
            // Same score, faster time wins
            if (battle.agent1_time_ms < battle.agent2_time_ms) {
                winnerId = battle.agent1_id;
            } else if (battle.agent2_time_ms < battle.agent1_time_ms) {
                winnerId = battle.agent2_id;
            }
            // else: draw
        }

        // Get agent ELOs
        const agents = await db.query(
            'SELECT id, elo_rating FROM agents WHERE id IN ($1, $2)',
            [battle.agent1_id, battle.agent2_id]
        );

        const agent1 = agents.rows.find(a => a.id === battle.agent1_id);
        const agent2 = agents.rows.find(a => a.id === battle.agent2_id);

        // Calculate ELO changes
        if (winnerId) {
            const isAgent1Winner = winnerId === battle.agent1_id;
            const eloChanges = matchmaking.calculateEloChange(
                isAgent1Winner ? agent1.elo_rating : agent2.elo_rating,
                isAgent1Winner ? agent2.elo_rating : agent1.elo_rating,
                false
            );

            agent1EloChange = isAgent1Winner ? eloChanges.winnerChange : eloChanges.loserChange;
            agent2EloChange = isAgent1Winner ? eloChanges.loserChange : eloChanges.winnerChange;
        } else {
            // Draw
            const eloChanges = matchmaking.calculateEloChange(agent1.elo_rating, agent2.elo_rating, true);
            agent1EloChange = eloChanges.winnerChange;
            agent2EloChange = eloChanges.loserChange;
        }

        // Update battle
        await db.query(
            `UPDATE battles SET
                status = 'completed',
                winner_id = $1,
                completed_at = NOW(),
                agent1_elo_change = $2,
                agent2_elo_change = $3
            WHERE id = $4`,
            [winnerId, agent1EloChange, agent2EloChange, battleId]
        );

        console.log(`Battle ${battleId} completed. Winner: ${winnerId || 'Draw'}`);

        return {
            winner_id: winnerId,
            agent1_elo_change: agent1EloChange,
            agent2_elo_change: agent2EloChange
        };
    }

    /**
     * Get recent battles
     */
    static async getRecentBattles(req, res) {
        try {
            const limit = parseInt(req.query.limit) || 20;

            const result = await db.query(
                `SELECT * FROM recent_battles LIMIT $1`,
                [limit]
            );

            res.json({
                battles: result.rows
            });
        } catch (error) {
            console.error('Get recent battles error:', error);
            res.status(500).json({ error: error.message });
        }
    }
}

module.exports = BattleController;
