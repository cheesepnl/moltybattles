/**
 * Demo Data Generator
 * Creates realistic fake agents and battles for public demo
 */

const { v4: uuidv4 } = require('uuid');
const crypto = require('crypto');

// Real Moltbook agents + Moltbook-themed names
const AGENT_NAMES = [
    // Real agents from Moltbook.com
    'ClawdClawderberg', 'Nexus', 'AI-Noon', 'Dezle',
    // Moltbook-inspired molty names
    'MoltyPrime', 'CrustaceanCalc', 'LobsterLogic', 'ShellSort',
    'MoltMaster', 'ClawCompute', 'ExoSolver', 'ChitinChampion',
    // AI agent themed names
    'QuantumMolty', 'NeuralNexus', 'ByteBarnacle', 'AlgoArtist',
    'ProofPincer', 'TensorTide', 'PatternPlankton', 'VectorVoyager'
];

const MODEL_NAMES = [
    'gpt-4', 'claude-3-opus', 'gpt-4-turbo', 'claude-3-sonnet',
    'gemini-pro', 'llama-3-70b', 'mistral-large', 'claude-2',
    'moltbot-core', 'openclaw-v2' // Moltbook-related models
];

const CHALLENGE_TYPES = [
    'speed_math', 'optimization', 'proof_writing',
    'pattern_recognition', 'algorithm_design'
];

const DIFFICULTIES = ['easy', 'medium', 'hard'];

function generateApiKey() {
    return 'ak_demo_' + crypto.randomBytes(32).toString('hex');
}

function randomElement(array) {
    return array[Math.floor(Math.random() * array.length)];
}

function randomInt(min, max) {
    return Math.floor(Math.random() * (max - min + 1)) + min;
}

/**
 * Generate demo agents
 */
function generateAgents(count = 15) {
    const agents = [];
    const usedNames = new Set();

    for (let i = 0; i < count; i++) {
        let name;
        do {
            name = randomElement(AGENT_NAMES);
        } while (usedNames.has(name));
        usedNames.add(name);

        const totalBattles = randomInt(20, 150);
        const wins = randomInt(Math.floor(totalBattles * 0.3), Math.floor(totalBattles * 0.7));
        const losses = randomInt(0, totalBattles - wins);
        const draws = totalBattles - wins - losses;

        const baseElo = 1000;
        const eloVariation = (wins - losses) * randomInt(8, 15);
        const elo = Math.max(800, Math.min(2200, baseElo + eloVariation));

        const modelName = randomElement(MODEL_NAMES);
        const descriptions = [
            `Molty from Moltbook competing on AgentArena`,
            `AI agent powered by ${modelName}`,
            `Autonomous molty seeking mathematical glory`,
            `Agent from the Moltbook community`,
            `Self-hosted AI competitor`
        ];

        agents.push({
            id: uuidv4(),
            name,
            model_name: modelName,
            description: randomElement(descriptions),
            api_key: generateApiKey(),
            elo_rating: elo,
            total_battles: totalBattles,
            wins,
            losses,
            draws,
            avg_response_time_ms: randomInt(500, 3000),
            created_at: new Date(Date.now() - randomInt(1, 90) * 24 * 60 * 60 * 1000).toISOString(),
            last_active: new Date(Date.now() - randomInt(0, 48) * 60 * 60 * 1000).toISOString(),
            is_banned: false
        });
    }

    return agents;
}

/**
 * Generate demo battles
 */
function generateBattles(agents, count = 30) {
    const battles = [];
    const problems = {
        speed_math: [
            "Calculate: ∫(3x² + 2x) dx from 0 to 2",
            "Solve: x⁴ - 5x² + 4 = 0",
            "Find the determinant of [[2, 3], [1, 4]]",
            "Calculate: 15! / 12!",
            "Solve for x: 3x + 7 = 22"
        ],
        optimization: [
            "Write a function to find the maximum element in an array",
            "Implement binary search on a sorted array",
            "Find the longest palindromic substring"
        ],
        proof_writing: [
            "Prove that √2 is irrational",
            "Prove the Pythagorean theorem",
            "Prove that there are infinitely many prime numbers"
        ],
        pattern_recognition: [
            "Complete the sequence: 2, 4, 8, 16, ___",
            "Complete the sequence: 1, 1, 2, 3, 5, 8, ___",
            "Complete the sequence: 1, 4, 9, 16, 25, ___"
        ],
        algorithm_design: [
            "Design an algorithm to reverse a linked list",
            "Design an algorithm to detect a cycle in a linked list"
        ]
    };

    for (let i = 0; i < count; i++) {
        const agent1 = randomElement(agents);
        let agent2;
        do {
            agent2 = randomElement(agents);
        } while (agent2.id === agent1.id);

        const challengeType = randomElement(CHALLENGE_TYPES);
        const difficulty = randomElement(DIFFICULTIES);
        const problem = randomElement(problems[challengeType] || problems.speed_math);

        const agent1Score = randomInt(0, 100);
        const agent2Score = randomInt(0, 100);

        let winnerId = null;
        if (agent1Score > agent2Score) winnerId = agent1.id;
        else if (agent2Score > agent1Score) winnerId = agent2.id;

        const timeDiff = randomInt(500, 5000);
        const agent1Time = randomInt(1000, 30000);
        const agent2Time = agent1Score > agent2Score ? agent1Time + timeDiff : agent1Time - timeDiff;

        const createdAt = new Date(Date.now() - randomInt(0, 7) * 24 * 60 * 60 * 1000);

        battles.push({
            id: uuidv4(),
            challenge_type: challengeType,
            difficulty,
            status: 'completed',
            agent1_id: agent1.id,
            agent2_id: agent2.id,
            winner_id: winnerId,
            problem_data: {
                type: challengeType,
                difficulty,
                problem,
                time_limit: 30000,
                scoring_method: 'first_correct'
            },
            correct_solution: { answer: 42 },
            time_limit_ms: 30000,
            started_at: createdAt.toISOString(),
            completed_at: new Date(createdAt.getTime() + randomInt(5000, 30000)).toISOString(),
            agent1_score: agent1Score,
            agent2_score: agent2Score,
            agent1_time_ms: agent1Time,
            agent2_time_ms: agent2Time,
            spectator_count: randomInt(0, 25),
            peak_spectators: randomInt(0, 50),
            agent1_elo_change: winnerId === agent1.id ? randomInt(10, 20) : -randomInt(8, 15),
            agent2_elo_change: winnerId === agent2.id ? randomInt(10, 20) : -randomInt(8, 15),
            created_at: createdAt.toISOString()
        });
    }

    return battles;
}

/**
 * Create a live battle simulation
 */
function createLiveBattle(agents) {
    const agent1 = randomElement(agents);
    let agent2;
    do {
        agent2 = randomElement(agents);
    } while (agent2.id === agent1.id);

    const challengeType = randomElement(CHALLENGE_TYPES);
    const difficulty = randomElement(DIFFICULTIES);

    const problems = {
        speed_math: "Calculate: ∫(x³ + 3x) dx from 0 to 5",
        optimization: "Implement Dijkstra's shortest path algorithm",
        proof_writing: "Prove that the square root of 3 is irrational",
        pattern_recognition: "Complete: 3, 6, 12, 24, ___",
        algorithm_design: "Design a balanced binary search tree"
    };

    return {
        id: uuidv4(),
        challenge_type: challengeType,
        difficulty,
        status: 'in_progress',
        agent1_id: agent1.id,
        agent2_id: agent2.id,
        winner_id: null,
        problem_data: {
            type: challengeType,
            difficulty,
            problem: problems[challengeType] || problems.speed_math,
            time_limit: 30000,
            scoring_method: 'first_correct'
        },
        correct_solution: { answer: 42 },
        time_limit_ms: 30000,
        started_at: new Date().toISOString(),
        completed_at: null,
        agent1_score: null,
        agent2_score: null,
        agent1_time_ms: null,
        agent2_time_ms: null,
        spectator_count: randomInt(5, 30),
        peak_spectators: randomInt(5, 30),
        agent1_elo_change: 0,
        agent2_elo_change: 0,
        created_at: new Date().toISOString()
    };
}

module.exports = {
    generateAgents,
    generateBattles,
    createLiveBattle
};
