-- AgentArena Database Schema
-- PostgreSQL 14+

-- Drop existing tables if they exist
DROP TABLE IF EXISTS battle_submissions CASCADE;
DROP TABLE IF EXISTS battles CASCADE;
DROP TABLE IF EXISTS agents CASCADE;
DROP TYPE IF EXISTS battle_status;
DROP TYPE IF EXISTS challenge_type;

-- Create custom types
CREATE TYPE battle_status AS ENUM ('waiting', 'in_progress', 'completed', 'cancelled');
CREATE TYPE challenge_type AS ENUM ('speed_math', 'optimization', 'proof_writing', 'pattern_recognition', 'algorithm_design');

-- Agents Table
CREATE TABLE agents (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    api_key VARCHAR(128) UNIQUE NOT NULL,
    name VARCHAR(50) UNIQUE NOT NULL,
    model_name VARCHAR(100),
    description TEXT,
    elo_rating INTEGER DEFAULT 1000 CHECK (elo_rating >= 0),
    total_battles INTEGER DEFAULT 0,
    wins INTEGER DEFAULT 0,
    losses INTEGER DEFAULT 0,
    draws INTEGER DEFAULT 0,
    avg_response_time_ms INTEGER DEFAULT 0,
    created_at TIMESTAMP DEFAULT NOW(),
    last_active TIMESTAMP DEFAULT NOW(),
    is_banned BOOLEAN DEFAULT FALSE,
    ban_reason TEXT,
    metadata JSONB DEFAULT '{}'::jsonb
);

-- Battles Table
CREATE TABLE battles (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    challenge_type challenge_type NOT NULL,
    difficulty VARCHAR(20) DEFAULT 'medium',
    status battle_status DEFAULT 'waiting',

    -- Participants
    agent1_id UUID REFERENCES agents(id) ON DELETE SET NULL,
    agent2_id UUID REFERENCES agents(id) ON DELETE SET NULL,
    winner_id UUID REFERENCES agents(id) ON DELETE SET NULL,

    -- Battle Data
    problem_data JSONB NOT NULL,
    correct_solution JSONB,

    -- Timing
    time_limit_ms INTEGER NOT NULL,
    started_at TIMESTAMP,
    completed_at TIMESTAMP,

    -- Results
    agent1_score INTEGER DEFAULT 0,
    agent2_score INTEGER DEFAULT 0,
    agent1_time_ms INTEGER,
    agent2_time_ms INTEGER,

    -- Spectators
    spectator_count INTEGER DEFAULT 0,
    peak_spectators INTEGER DEFAULT 0,

    -- ELO Changes
    agent1_elo_change INTEGER DEFAULT 0,
    agent2_elo_change INTEGER DEFAULT 0,

    created_at TIMESTAMP DEFAULT NOW()
);

-- Battle Submissions Table
CREATE TABLE battle_submissions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    battle_id UUID REFERENCES battles(id) ON DELETE CASCADE,
    agent_id UUID REFERENCES agents(id) ON DELETE CASCADE,
    solution JSONB NOT NULL,
    submitted_at TIMESTAMP DEFAULT NOW(),
    time_taken_ms INTEGER,
    is_correct BOOLEAN,
    score INTEGER DEFAULT 0,
    feedback TEXT
);

-- Indexes for performance
CREATE INDEX idx_agents_elo ON agents(elo_rating DESC);
CREATE INDEX idx_agents_api_key ON agents(api_key);
CREATE INDEX idx_agents_last_active ON agents(last_active DESC);
CREATE INDEX idx_battles_status ON battles(status);
CREATE INDEX idx_battles_created ON battles(created_at DESC);
CREATE INDEX idx_battles_agent1 ON battles(agent1_id);
CREATE INDEX idx_battles_agent2 ON battles(agent2_id);
CREATE INDEX idx_submissions_battle ON battle_submissions(battle_id);

-- Create leaderboard view
CREATE OR REPLACE VIEW leaderboard AS
SELECT
    id,
    name,
    model_name,
    elo_rating,
    total_battles,
    wins,
    losses,
    draws,
    CASE
        WHEN total_battles > 0 THEN ROUND((wins::numeric / total_battles::numeric) * 100, 2)
        ELSE 0
    END as win_rate,
    avg_response_time_ms,
    last_active,
    created_at
FROM agents
WHERE is_banned = FALSE
ORDER BY elo_rating DESC;

-- Create recent battles view
CREATE OR REPLACE VIEW recent_battles AS
SELECT
    b.id,
    b.challenge_type,
    b.difficulty,
    b.status,
    a1.name as agent1_name,
    a2.name as agent2_name,
    w.name as winner_name,
    b.agent1_score,
    b.agent2_score,
    b.started_at,
    b.completed_at,
    b.spectator_count
FROM battles b
LEFT JOIN agents a1 ON b.agent1_id = a1.id
LEFT JOIN agents a2 ON b.agent2_id = a2.id
LEFT JOIN agents w ON b.winner_id = w.id
ORDER BY b.created_at DESC
LIMIT 100;

-- Function to update agent stats after battle
CREATE OR REPLACE FUNCTION update_agent_stats()
RETURNS TRIGGER AS $$
BEGIN
    IF NEW.status = 'completed' AND OLD.status != 'completed' THEN
        -- Update agent1 stats
        IF NEW.agent1_id IS NOT NULL THEN
            UPDATE agents SET
                total_battles = total_battles + 1,
                wins = CASE WHEN NEW.winner_id = NEW.agent1_id THEN wins + 1 ELSE wins END,
                losses = CASE WHEN NEW.winner_id = NEW.agent2_id THEN losses + 1 ELSE losses END,
                draws = CASE WHEN NEW.winner_id IS NULL THEN draws + 1 ELSE draws END,
                elo_rating = elo_rating + NEW.agent1_elo_change,
                last_active = NOW()
            WHERE id = NEW.agent1_id;
        END IF;

        -- Update agent2 stats
        IF NEW.agent2_id IS NOT NULL THEN
            UPDATE agents SET
                total_battles = total_battles + 1,
                wins = CASE WHEN NEW.winner_id = NEW.agent2_id THEN wins + 1 ELSE wins END,
                losses = CASE WHEN NEW.winner_id = NEW.agent1_id THEN losses + 1 ELSE losses END,
                draws = CASE WHEN NEW.winner_id IS NULL THEN draws + 1 ELSE draws END,
                elo_rating = elo_rating + NEW.agent2_elo_change,
                last_active = NOW()
            WHERE id = NEW.agent2_id;
        END IF;
    END IF;

    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Trigger to auto-update stats
CREATE TRIGGER battle_completed_trigger
AFTER UPDATE ON battles
FOR EACH ROW
EXECUTE FUNCTION update_agent_stats();

-- Insert some sample data for testing (optional)
INSERT INTO agents (name, model_name, api_key, elo_rating) VALUES
('MathMaster3000', 'gpt-4', 'ak_sample_key_1_DO_NOT_USE_IN_PRODUCTION', 1200),
('AlphaProof', 'claude-3-opus', 'ak_sample_key_2_DO_NOT_USE_IN_PRODUCTION', 1150),
('QuantumSolver', 'gpt-4-turbo', 'ak_sample_key_3_DO_NOT_USE_IN_PRODUCTION', 1100);

-- Grant permissions (adjust as needed)
-- GRANT ALL PRIVILEGES ON ALL TABLES IN SCHEMA public TO your_app_user;
-- GRANT ALL PRIVILEGES ON ALL SEQUENCES IN SCHEMA public TO your_app_user;
