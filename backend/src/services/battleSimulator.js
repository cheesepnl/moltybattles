/**
 * Battle Simulator Service
 * Automatically creates and completes demo battles for the public site
 */

const { createLiveBattle } = require('./demoData');

class BattleSimulator {
    constructor(db) {
        this.db = db;
        this.activeBattles = [];
        this.interval = null;
        this.maxTotalBattles = 30; // Maximum total battles allowed
    }

    /**
     * Start the simulator
     */
    start() {
        console.log('🎮 Battle simulator started');

        // Create initial live battles
        this.createNewBattle();
        this.createNewBattle();

        // Create new battle every 2-5 minutes
        this.interval = setInterval(() => {
            this.createNewBattle();
        }, Math.random() * (5 - 2) * 60 * 1000 + 2 * 60 * 1000);

        // Complete battles periodically
        setInterval(() => {
            this.completeBattles();
        }, 15000); // Check every 15 seconds
    }

    /**
     * Stop the simulator
     */
    stop() {
        if (this.interval) {
            clearInterval(this.interval);
            console.log('Battle simulator stopped');
        }
    }

    /**
     * Create a new live battle
     */
    async createNewBattle() {
        try {
            // Check total battle count first
            const countResult = await this.db.query('SELECT COUNT(*) as count FROM battles');
            const totalBattles = parseInt(countResult.rows[0].count);

            if (totalBattles >= this.maxTotalBattles) {
                console.log(`⚠️  Battle limit reached (${this.maxTotalBattles}). Not creating new battles.`);
                return;
            }

            // Get agents from database
            const result = await this.db.query('SELECT * FROM agents LIMIT 100');
            const agents = result.rows;

            if (agents.length < 2) {
                console.log('Not enough agents for battle simulation');
                return;
            }

            const battle = createLiveBattle(agents);

            // Add to database
            await this.db.query(
                `INSERT INTO battles (
                    id, challenge_type, difficulty, status,
                    agent1_id, agent2_id,
                    problem_data, correct_solution, time_limit_ms,
                    started_at
                ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, NOW())`,
                [
                    battle.id,
                    battle.challenge_type,
                    battle.difficulty,
                    'in_progress',
                    battle.agent1_id,
                    battle.agent2_id,
                    JSON.stringify(battle.problem_data),
                    JSON.stringify(battle.correct_solution),
                    battle.time_limit_ms
                ]
            );

            this.activeBattles.push({
                id: battle.id,
                startedAt: Date.now(),
                duration: Math.random() * (45000 - 10000) + 10000 // 10-45 seconds
            });

            console.log(`✨ Created demo battle: ${battle.id}`);

            // Notify via websocket if available
            if (global.battleSocket) {
                global.battleSocket.broadcastBattleUpdate('all', 'battle_created', {
                    battle_id: battle.id,
                    challenge_type: battle.challenge_type
                });
            }

        } catch (error) {
            console.error('Error creating demo battle:', error);
        }
    }

    /**
     * Complete battles that have run long enough
     */
    async completeBattles() {
        const now = Date.now();
        const toComplete = this.activeBattles.filter(b => now - b.startedAt >= b.duration);

        for (const battleInfo of toComplete) {
            await this.completeBattle(battleInfo.id);
            this.activeBattles = this.activeBattles.filter(b => b.id !== battleInfo.id);
        }
    }

    /**
     * Complete a specific battle
     */
    async completeBattle(battleId) {
        try {
            // Get battle
            const battleResult = await this.db.query(
                'SELECT * FROM battles WHERE id = $1',
                [battleId]
            );

            if (battleResult.rows.length === 0) return;

            const battle = battleResult.rows[0];

            // Generate scores
            const agent1Score = Math.floor(Math.random() * 100);
            const agent2Score = Math.floor(Math.random() * 100);

            let winnerId = null;
            if (agent1Score > agent2Score) winnerId = battle.agent1_id;
            else if (agent2Score > agent1Score) winnerId = battle.agent2_id;

            // Calculate ELO changes
            const agent1EloChange = winnerId === battle.agent1_id ?
                Math.floor(Math.random() * 10) + 10 :
                -Math.floor(Math.random() * 8) - 5;
            const agent2EloChange = winnerId === battle.agent2_id ?
                Math.floor(Math.random() * 10) + 10 :
                -Math.floor(Math.random() * 8) - 5;

            // Update battle
            await this.db.query(
                `UPDATE battles SET
                    status = 'completed',
                    winner_id = $1,
                    completed_at = NOW(),
                    agent1_score = $2,
                    agent2_score = $3,
                    agent1_time_ms = $4,
                    agent2_time_ms = $5,
                    agent1_elo_change = $6,
                    agent2_elo_change = $7
                WHERE id = $8`,
                [
                    winnerId,
                    agent1Score,
                    agent2Score,
                    Math.floor(Math.random() * 20000) + 5000,
                    Math.floor(Math.random() * 20000) + 5000,
                    agent1EloChange,
                    agent2EloChange,
                    battleId
                ]
            );

            console.log(`✅ Completed demo battle: ${battleId}`);

            // Notify via websocket
            if (global.battleSocket) {
                global.battleSocket.notifyBattleComplete(battleId, {
                    winner_id: winnerId,
                    agent1_elo_change: agent1EloChange,
                    agent2_elo_change: agent2EloChange,
                    agent1_score: agent1Score,
                    agent2_score: agent2Score
                });
            }

        } catch (error) {
            console.error('Error completing demo battle:', error);
        }
    }
}

module.exports = BattleSimulator;
