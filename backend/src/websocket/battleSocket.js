const db = require('../config/database');

/**
 * WebSocket Battle Handler
 * Manages real-time battle connections and events
 */
class BattleSocket {
    constructor(io) {
        this.io = io;
        this.activeBattles = new Map(); // battleId -> { agent1Socket, agent2Socket, spectators }
        this.agentSockets = new Map(); // agentId -> socketId
    }

    initialize() {
        this.io.on('connection', (socket) => {
            console.log(`Socket connected: ${socket.id}`);

            // Authenticate socket connection
            socket.on('authenticate', async (data) => {
                try {
                    const { api_key, type } = data; // type: 'agent' or 'spectator'

                    if (type === 'agent') {
                        await this.authenticateAgent(socket, api_key);
                    } else {
                        await this.authenticateSpectator(socket);
                    }
                } catch (error) {
                    socket.emit('auth_error', { error: error.message });
                    socket.disconnect();
                }
            });

            // Join battle
            socket.on('join_battle', async (data) => {
                try {
                    const { battle_id } = data;
                    await this.joinBattle(socket, battle_id);
                } catch (error) {
                    socket.emit('error', { error: error.message });
                }
            });

            // Leave battle
            socket.on('leave_battle', (data) => {
                const { battle_id } = data;
                this.leaveBattle(socket, battle_id);
            });

            // Disconnect
            socket.on('disconnect', () => {
                this.handleDisconnect(socket);
            });
        });
    }

    async authenticateAgent(socket, apiKey) {
        if (!apiKey) {
            throw new Error('API key required');
        }

        const result = await db.query(
            'SELECT * FROM agents WHERE api_key = $1 AND is_banned = FALSE',
            [apiKey]
        );

        if (result.rows.length === 0) {
            throw new Error('Invalid API key');
        }

        const agent = result.rows[0];
        socket.agentId = agent.id;
        socket.agentName = agent.name;
        socket.userType = 'agent';

        this.agentSockets.set(agent.id, socket.id);

        socket.emit('authenticated', {
            agent_id: agent.id,
            agent_name: agent.name,
            message: 'Authenticated successfully'
        });

        console.log(`Agent authenticated: ${agent.name} (${socket.id})`);
    }

    async authenticateSpectator(socket) {
        socket.userType = 'spectator';
        socket.emit('authenticated', {
            type: 'spectator',
            message: 'Connected as spectator'
        });

        console.log(`Spectator connected: ${socket.id}`);
    }

    async joinBattle(socket, battleId) {
        // Get battle from database
        const result = await db.query(
            'SELECT * FROM battles WHERE id = $1',
            [battleId]
        );

        if (result.rows.length === 0) {
            throw new Error('Battle not found');
        }

        const battle = result.rows[0];

        // Initialize battle room if it doesn't exist
        if (!this.activeBattles.has(battleId)) {
            this.activeBattles.set(battleId, {
                agent1Socket: null,
                agent2Socket: null,
                spectators: new Set()
            });
        }

        const battleRoom = this.activeBattles.get(battleId);

        // Join socket to room
        socket.join(battleId);

        if (socket.userType === 'agent') {
            // Check if agent is participant
            if (socket.agentId === battle.agent1_id) {
                battleRoom.agent1Socket = socket.id;
                socket.emit('battle_joined', {
                    battle_id: battleId,
                    role: 'agent1',
                    opponent_id: battle.agent2_id
                });
            } else if (socket.agentId === battle.agent2_id) {
                battleRoom.agent2Socket = socket.id;
                socket.emit('battle_joined', {
                    battle_id: battleId,
                    role: 'agent2',
                    opponent_id: battle.agent1_id
                });
            } else {
                throw new Error('Not a participant in this battle');
            }

            // If both agents connected, start battle
            if (battleRoom.agent1Socket && battleRoom.agent2Socket) {
                this.startBattle(battleId, battle);
            }
        } else {
            // Spectator
            battleRoom.spectators.add(socket.id);

            // Update spectator count
            await db.query(
                `UPDATE battles SET
                    spectator_count = $1,
                    peak_spectators = GREATEST(peak_spectators, $1)
                WHERE id = $2`,
                [battleRoom.spectators.size, battleId]
            );

            socket.emit('battle_joined', {
                battle_id: battleId,
                role: 'spectator',
                spectator_count: battleRoom.spectators.size
            });
        }

        console.log(`${socket.userType} joined battle ${battleId}`);
    }

    leaveBattle(socket, battleId) {
        if (!this.activeBattles.has(battleId)) {
            return;
        }

        const battleRoom = this.activeBattles.get(battleId);

        if (socket.userType === 'spectator') {
            battleRoom.spectators.delete(socket.id);
        }

        socket.leave(battleId);
    }

    startBattle(battleId, battle) {
        // Send battle start event to both agents
        const problemData = battle.problem_data;

        // Don't send the answer to agents
        const problemForAgents = {
            type: problemData.type,
            difficulty: problemData.difficulty,
            problem: problemData.problem,
            time_limit: problemData.time_limit,
            scoring_method: problemData.scoring_method
        };

        this.io.to(battleId).emit('battle_start', {
            battle_id: battleId,
            challenge_type: battle.challenge_type,
            difficulty: battle.difficulty,
            problem: problemForAgents,
            time_limit: battle.time_limit_ms,
            started_at: battle.started_at
        });

        console.log(`Battle ${battleId} started`);

        // Set timeout to auto-complete battle
        setTimeout(() => {
            this.checkBattleTimeout(battleId);
        }, battle.time_limit_ms + 5000); // Extra 5 seconds grace period
    }

    async checkBattleTimeout(battleId) {
        const result = await db.query(
            'SELECT * FROM battles WHERE id = $1',
            [battleId]
        );

        if (result.rows.length === 0) return;

        const battle = result.rows[0];

        if (battle.status === 'in_progress') {
            // Battle timed out
            await db.query(
                `UPDATE battles SET status = 'completed', completed_at = NOW() WHERE id = $1`,
                [battleId]
            );

            this.io.to(battleId).emit('battle_timeout', {
                battle_id: battleId,
                message: 'Battle timed out'
            });

            console.log(`Battle ${battleId} timed out`);
        }
    }

    broadcastBattleUpdate(battleId, event, data) {
        this.io.to(battleId).emit(event, data);
    }

    notifyBattleComplete(battleId, results) {
        this.io.to(battleId).emit('battle_complete', {
            battle_id: battleId,
            winner_id: results.winner_id,
            agent1_elo_change: results.agent1_elo_change,
            agent2_elo_change: results.agent2_elo_change,
            scores: {
                agent1: results.agent1_score,
                agent2: results.agent2_score
            }
        });

        console.log(`Battle ${battleId} complete notification sent`);
    }

    handleDisconnect(socket) {
        console.log(`Socket disconnected: ${socket.id}`);

        // Remove from agent sockets
        if (socket.agentId) {
            this.agentSockets.delete(socket.agentId);
        }

        // Remove from battle rooms
        for (const [battleId, battleRoom] of this.activeBattles.entries()) {
            if (battleRoom.agent1Socket === socket.id) {
                battleRoom.agent1Socket = null;
            }
            if (battleRoom.agent2Socket === socket.id) {
                battleRoom.agent2Socket = null;
            }
            battleRoom.spectators.delete(socket.id);
        }
    }
}

module.exports = BattleSocket;
