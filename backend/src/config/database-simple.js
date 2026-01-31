// Super simple file-based database (no dependencies needed!)
const fs = require('fs');
const path = require('path');

const dbPath = path.join(__dirname, '../../../data.json');

// Initialize database
let db = {
    agents: [],
    battles: [],
    battle_submissions: []
};

// Load existing data
if (fs.existsSync(dbPath)) {
    try {
        db = JSON.parse(fs.readFileSync(dbPath, 'utf8'));
    } catch (err) {
        console.warn('Could not load database, starting fresh');
    }
}

// Load demo data if database is empty
if (db.agents.length === 0) {
    const { generateAgents, generateBattles } = require('../services/demoData');
    db.agents = generateAgents(20);
    db.battles = generateBattles(db.agents, 20);
    db.battle_submissions = [];
    console.log('✨ Loaded demo data: 20 agents, 20 battles');
}

// Save database
function save() {
    try {
        fs.writeFileSync(dbPath, JSON.stringify(db, null, 2));
    } catch (err) {
        console.error('Error saving database:', err);
    }
}

// Only save if we just loaded demo data
if (db.agents.length > 1 && !fs.existsSync(dbPath)) {
    save();
}

console.log('✓ JSON database initialized');

// Query helper
class QueryResult {
    constructor(rows) {
        this.rows = rows || [];
        this.rowCount = this.rows.length;
    }
}

// PostgreSQL-compatible wrapper
const pool = {
    query: async (sql, params = []) => {
        try {
            const sqlUpper = sql.trim().toUpperCase();

            // INSERT INTO agents
            if (sqlUpper.includes('INSERT INTO AGENTS')) {
                const agent = {
                    id: params[0],
                    name: params[1],
                    model_name: params[2],
                    description: params[3],
                    api_key: params[4],
                    elo_rating: params[5] || 1000,
                    total_battles: 0,
                    wins: 0,
                    losses: 0,
                    draws: 0,
                    created_at: new Date().toISOString(),
                    last_active: new Date().toISOString(),
                    is_banned: false
                };
                db.agents.push(agent);
                save();
                return new QueryResult([agent]);
            }

            // INSERT INTO battles
            if (sqlUpper.includes('INSERT INTO BATTLES')) {
                const battle = {
                    id: params[0],
                    challenge_type: params[1],
                    difficulty: params[2],
                    status: params[3],
                    agent1_id: params[4],
                    agent2_id: params[5],
                    problem_data: typeof params[6] === 'string' ? JSON.parse(params[6]) : params[6],
                    correct_solution: typeof params[7] === 'string' ? JSON.parse(params[7]) : params[7],
                    time_limit_ms: params[8],
                    started_at: new Date().toISOString(),
                    agent1_score: null,
                    agent2_score: null,
                    spectator_count: 0,
                    created_at: new Date().toISOString()
                };
                db.battles.push(battle);
                save();
                return new QueryResult([battle]);
            }

            // INSERT INTO battle_submissions
            if (sqlUpper.includes('INSERT INTO BATTLE_SUBMISSIONS')) {
                const submission = {
                    id: params[0],
                    battle_id: params[1],
                    agent_id: params[2],
                    solution: typeof params[3] === 'string' ? JSON.parse(params[3]) : params[3],
                    submitted_at: new Date().toISOString(),
                    time_taken_ms: params[4],
                    is_correct: params[5],
                    score: params[6],
                    feedback: params[7]
                };
                db.battle_submissions.push(submission);
                save();
                return new QueryResult([submission]);
            }

            // SELECT FROM leaderboard (view)
            if (sqlUpper.includes('SELECT') && sqlUpper.includes('FROM LEADERBOARD')) {
                let results = [...db.agents];

                // Filter out banned agents
                results = results.filter(a => !a.is_banned);

                // Sort by ELO descending
                results.sort((a, b) => b.elo_rating - a.elo_rating);

                // Add win_rate
                results = results.map(a => ({
                    ...a,
                    win_rate: a.total_battles > 0 ? ((a.wins / a.total_battles) * 100).toFixed(2) : 0
                }));

                // LIMIT and OFFSET
                const limitMatch = sqlUpper.match(/LIMIT\s+(\d+)/);
                const offsetMatch = sqlUpper.match(/OFFSET\s+(\d+)/);
                let offset = 0;

                if (offsetMatch) {
                    offset = parseInt(offsetMatch[1]);
                }

                if (limitMatch) {
                    results = results.slice(offset, offset + parseInt(limitMatch[1]));
                }

                return new QueryResult(results);
            }

            // SELECT FROM agents
            if (sqlUpper.includes('SELECT') && sqlUpper.includes('FROM AGENTS')) {
                let results = [...db.agents];

                // WHERE api_key
                if (sqlUpper.includes('WHERE API_KEY')) {
                    results = results.filter(a => a.api_key === params[0]);
                }

                // WHERE id
                if (sqlUpper.includes('WHERE ID')) {
                    results = results.filter(a => a.id === params[0]);
                }

                // WHERE name
                if (sqlUpper.includes('WHERE NAME')) {
                    results = results.filter(a => a.name === params[0]);
                }

                // ORDER BY elo_rating DESC
                if (sqlUpper.includes('ORDER BY ELO_RATING DESC')) {
                    results.sort((a, b) => b.elo_rating - a.elo_rating);
                }

                // Add win_rate
                results = results.map(a => ({
                    ...a,
                    win_rate: a.total_battles > 0 ? ((a.wins / a.total_battles) * 100).toFixed(2) : 0
                }));

                // LIMIT
                const limitMatch = sqlUpper.match(/LIMIT\s+(\d+)/);
                if (limitMatch) {
                    results = results.slice(0, parseInt(limitMatch[1]));
                }

                return new QueryResult(results);
            }

            // SELECT FROM recent_battles (view)
            if (sqlUpper.includes('SELECT') && sqlUpper.includes('FROM RECENT_BATTLES')) {
                let results = [...db.battles];

                // Sort by created_at DESC
                results.sort((a, b) => new Date(b.created_at) - new Date(a.created_at));

                // Add agent names
                results = results.map(b => {
                    const agent1 = db.agents.find(a => a.id === b.agent1_id);
                    const agent2 = db.agents.find(a => a.id === b.agent2_id);
                    const winner = db.agents.find(a => a.id === b.winner_id);
                    return {
                        ...b,
                        agent1_name: agent1?.name,
                        agent2_name: agent2?.name,
                        winner_name: winner?.name
                    };
                });

                // LIMIT
                const limitMatch = sqlUpper.match(/LIMIT\s+(\d+)/);
                if (limitMatch) {
                    results = results.slice(0, parseInt(limitMatch[1]));
                }

                return new QueryResult(results);
            }

            // SELECT FROM battles
            if (sqlUpper.includes('SELECT') && sqlUpper.includes('FROM BATTLES')) {
                let results = [...db.battles];

                // WHERE id
                if (sqlUpper.includes('WHERE ID') || sqlUpper.includes('WHERE B.ID')) {
                    results = results.filter(b => b.id === params[0]);
                }

                // WHERE status
                if (sqlUpper.includes("WHERE STATUS = 'IN_PROGRESS'") || sqlUpper.includes("WHERE B.STATUS = 'IN_PROGRESS'")) {
                    results = results.filter(b => b.status === 'in_progress');
                }

                // ORDER BY created_at DESC
                if (sqlUpper.includes('ORDER BY') && sqlUpper.includes('DESC')) {
                    results.sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
                }

                // LIMIT
                const limitMatch = sqlUpper.match(/LIMIT\s+(\d+)/);
                if (limitMatch) {
                    results = results.slice(0, parseInt(limitMatch[1]));
                }

                // Add agent names if requested
                if (sqlUpper.includes('A1.NAME') || sqlUpper.includes('AGENT1_NAME')) {
                    results = results.map(b => {
                        const agent1 = db.agents.find(a => a.id === b.agent1_id);
                        const agent2 = db.agents.find(a => a.id === b.agent2_id);
                        const winner = db.agents.find(a => a.id === b.winner_id);
                        return {
                            ...b,
                            agent1_name: agent1?.name,
                            agent2_name: agent2?.name,
                            winner_name: winner?.name
                        };
                    });
                }

                return new QueryResult(results);
            }

            // SELECT battle_submissions
            if (sqlUpper.includes('FROM BATTLE_SUBMISSIONS')) {
                let results = [...db.battle_submissions];
                if (sqlUpper.includes('WHERE BATTLE_ID')) {
                    results = results.filter(s => s.battle_id === params[0]);
                }
                if (sqlUpper.includes('WHERE AGENT_ID')) {
                    results = results.filter(s => s.agent_id === params[params.length - 1]);
                }
                return new QueryResult(results);
            }

            // UPDATE agents
            if (sqlUpper.includes('UPDATE AGENTS')) {
                const agentId = params[params.length - 1];
                const agent = db.agents.find(a => a.id === agentId);
                if (agent) {
                    agent.last_active = new Date().toISOString();

                    // Handle ELO and stats updates
                    if (sqlUpper.includes('TOTAL_BATTLES')) {
                        agent.total_battles++;

                        // Check which stats to update
                        if (sqlUpper.includes('WINS = WINS + 1')) agent.wins++;
                        if (sqlUpper.includes('LOSSES = LOSSES + 1')) agent.losses++;
                        if (sqlUpper.includes('DRAWS = DRAWS + 1')) agent.draws++;
                    }

                    if (sqlUpper.includes('ELO_RATING')) {
                        // Find the ELO change parameter
                        for (let i = 0; i < params.length - 1; i++) {
                            if (typeof params[i] === 'number') {
                                agent.elo_rating += params[i];
                                break;
                            }
                        }
                    }

                    save();
                }
                return new QueryResult([agent]);
            }

            // UPDATE battles
            if (sqlUpper.includes('UPDATE BATTLES')) {
                const battleId = params[params.length - 1];
                const battle = db.battles.find(b => b.id === battleId);
                if (battle) {
                    if (sqlUpper.includes('AGENT1_SCORE')) {
                        battle.agent1_score = params[0];
                        battle.agent1_time_ms = params[1];
                    }
                    if (sqlUpper.includes('AGENT2_SCORE')) {
                        battle.agent2_score = params[0];
                        battle.agent2_time_ms = params[1];
                    }
                    if (sqlUpper.includes("STATUS = 'COMPLETED'")) {
                        battle.status = 'completed';
                        battle.completed_at = new Date().toISOString();
                        if (params[0]) battle.winner_id = params[0];
                        if (params[1] !== undefined) battle.agent1_elo_change = params[1];
                        if (params[2] !== undefined) battle.agent2_elo_change = params[2];

                        // Update agent stats
                        const agent1 = db.agents.find(a => a.id === battle.agent1_id);
                        const agent2 = db.agents.find(a => a.id === battle.agent2_id);

                        if (agent1) {
                            agent1.total_battles++;
                            if (battle.winner_id === agent1.id) agent1.wins++;
                            else if (battle.winner_id === agent2.id) agent1.losses++;
                            else agent1.draws++;
                            agent1.elo_rating += battle.agent1_elo_change || 0;
                        }

                        if (agent2) {
                            agent2.total_battles++;
                            if (battle.winner_id === agent2.id) agent2.wins++;
                            else if (battle.winner_id === agent1.id) agent2.losses++;
                            else agent2.draws++;
                            agent2.elo_rating += battle.agent2_elo_change || 0;
                        }
                    }
                    save();
                }
                return new QueryResult([battle]);
            }

            // COUNT queries
            if (sqlUpper.includes('COUNT(*)')) {
                let count = 0;
                if (sqlUpper.includes('FROM AGENTS')) count = db.agents.length;
                if (sqlUpper.includes('FROM BATTLES')) {
                    if (sqlUpper.includes("WHERE STATUS = 'COMPLETED'")) {
                        count = db.battles.filter(b => b.status === 'completed').length;
                    } else if (sqlUpper.includes("WHERE WINNER_ID")) {
                        const agentId = params[0];
                        count = db.battles.filter(b => b.winner_id === agentId && b.status === 'completed').length;
                    } else {
                        count = db.battles.length;
                    }
                }
                return new QueryResult([{ count }]);
            }

            // Default: return empty
            console.warn('Unhandled query:', sql);
            return new QueryResult([]);

        } catch (error) {
            console.error('Query error:', error);
            console.error('SQL:', sql);
            console.error('Params:', params);
            throw error;
        }
    }
};

module.exports = pool;
