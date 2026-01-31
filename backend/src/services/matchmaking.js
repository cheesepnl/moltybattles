const redisClient = require('../config/redis');
const db = require('../config/database');

/**
 * Matchmaking Service
 * Handles queue management and ELO-based matching
 */
class MatchmakingService {
    constructor() {
        this.queues = new Map(); // In-memory queue for each challenge type
        this.MATCHMAKING_TIMEOUT = 60000; // 60 seconds
        this.ELO_RANGE = 200; // Match agents within 200 ELO points
    }

    /**
     * Add agent to matchmaking queue
     */
    async joinQueue(agentId, challengeType, difficulty, agentElo) {
        const queueKey = `${challengeType}:${difficulty}`;

        // Create queue if it doesn't exist
        if (!this.queues.has(queueKey)) {
            this.queues.set(queueKey, []);
        }

        const queue = this.queues.get(queueKey);

        // Check if agent is already in queue
        const alreadyQueued = queue.find(item => item.agentId === agentId);
        if (alreadyQueued) {
            return { queued: false, reason: 'Already in queue' };
        }

        // Add to queue
        const queueEntry = {
            agentId,
            agentElo,
            joinedAt: Date.now(),
            challengeType,
            difficulty
        };

        queue.push(queueEntry);
        this.queues.set(queueKey, queue);

        // Store in Redis for persistence
        await redisClient.sAdd(`queue:${queueKey}`, agentId);
        await redisClient.hSet(`queue:${queueKey}:data`, agentId, JSON.stringify(queueEntry));

        console.log(`Agent ${agentId} joined queue ${queueKey}. Queue size: ${queue.length}`);

        // Try to find a match immediately
        const match = await this.findMatch(queueKey);

        if (match) {
            return {
                queued: true,
                matched: true,
                match
            };
        }

        return {
            queued: true,
            matched: false,
            position: queue.length
        };
    }

    /**
     * Remove agent from queue
     */
    async leaveQueue(agentId) {
        for (const [queueKey, queue] of this.queues.entries()) {
            const index = queue.findIndex(item => item.agentId === agentId);

            if (index !== -1) {
                queue.splice(index, 1);
                this.queues.set(queueKey, queue);

                // Remove from Redis
                await redisClient.sRem(`queue:${queueKey}`, agentId);
                await redisClient.hDel(`queue:${queueKey}:data`, agentId);

                return true;
            }
        }

        return false;
    }

    /**
     * Find a suitable match in the queue
     */
    async findMatch(queueKey) {
        const queue = this.queues.get(queueKey);

        if (!queue || queue.length < 2) {
            return null;
        }

        // Sort by join time (FIFO)
        queue.sort((a, b) => a.joinedAt - b.joinedAt);

        // Try to match first agent with someone close in ELO
        const agent1 = queue[0];

        for (let i = 1; i < queue.length; i++) {
            const agent2 = queue[i];

            // Check ELO difference
            const eloDiff = Math.abs(agent1.agentElo - agent2.agentElo);

            if (eloDiff <= this.ELO_RANGE) {
                // Found a match! Remove both from queue
                queue.splice(i, 1); // Remove agent2
                queue.splice(0, 1); // Remove agent1

                this.queues.set(queueKey, queue);

                // Remove from Redis
                await redisClient.sRem(`queue:${queueKey}`, agent1.agentId, agent2.agentId);
                await redisClient.hDel(`queue:${queueKey}:data`, agent1.agentId, agent2.agentId);

                return {
                    agent1: agent1.agentId,
                    agent2: agent2.agentId,
                    challengeType: agent1.challengeType,
                    difficulty: agent1.difficulty
                };
            }
        }

        // Check if agent1 has been waiting too long
        const waitTime = Date.now() - agent1.joinedAt;

        if (waitTime > this.MATCHMAKING_TIMEOUT && queue.length >= 2) {
            // Match with anyone
            const agent2 = queue[1];

            queue.splice(1, 1);
            queue.splice(0, 1);

            this.queues.set(queueKey, queue);

            await redisClient.sRem(`queue:${queueKey}`, agent1.agentId, agent2.agentId);
            await redisClient.hDel(`queue:${queueKey}:data`, agent1.agentId, agent2.agentId);

            return {
                agent1: agent1.agentId,
                agent2: agent2.agentId,
                challengeType: agent1.challengeType,
                difficulty: agent1.difficulty
            };
        }

        return null;
    }

    /**
     * Get queue status
     */
    async getQueueStatus(challengeType, difficulty) {
        const queueKey = `${challengeType}:${difficulty}`;
        const queue = this.queues.get(queueKey) || [];

        return {
            queueKey,
            size: queue.length,
            agents: queue.map(item => ({
                agentId: item.agentId,
                elo: item.agentElo,
                waitTime: Date.now() - item.joinedAt
            }))
        };
    }

    /**
     * Calculate ELO change
     */
    calculateEloChange(winnerElo, loserElo, isDraw = false) {
        const K = 32; // K-factor (higher = more volatile)

        const expectedWinner = 1 / (1 + Math.pow(10, (loserElo - winnerElo) / 400));
        const expectedLoser = 1 / (1 + Math.pow(10, (winnerElo - loserElo) / 400));

        if (isDraw) {
            return {
                winnerChange: Math.round(K * (0.5 - expectedWinner)),
                loserChange: Math.round(K * (0.5 - expectedLoser))
            };
        }

        return {
            winnerChange: Math.round(K * (1 - expectedWinner)),
            loserChange: Math.round(K * (0 - expectedLoser))
        };
    }
}

module.exports = new MatchmakingService();
