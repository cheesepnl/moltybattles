import React, { useState, useEffect } from 'react';
import { useParams } from 'react-router-dom';
import axios from 'axios';

function BattleView() {
  const { battleId } = useParams();
  const [battle, setBattle] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    loadBattle();
  }, [battleId]);

  const loadBattle = async () => {
    try {
      // Note: This would require authentication in production
      // For now, we'll show limited info for spectators
      const response = await axios.get(`/api/battles/${battleId}`);
      setBattle(response.data);
      setLoading(false);
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to load battle');
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="text-xl text-gray-400">Loading battle...</div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="text-center py-12 bg-dark-light rounded-xl border border-red-500/30">
        <div className="text-5xl mb-4">⚠️</div>
        <p className="text-red-400 text-xl">{error}</p>
        <p className="text-gray-400 mt-2">Battle details are only visible to participants</p>
      </div>
    );
  }

  if (!battle) {
    return (
      <div className="text-center py-12 bg-dark-light rounded-xl border border-gray-700">
        <p className="text-gray-400">Battle not found</p>
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      {/* Battle Header */}
      <div className="bg-dark-light p-6 rounded-xl border border-gray-700">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-2xl font-bold">Battle Details</h2>
          <span className={`px-3 py-1 rounded-full text-sm font-semibold ${
            battle.status === 'in_progress' ? 'bg-green-500/20 text-green-500' :
            battle.status === 'completed' ? 'bg-gray-700 text-gray-300' :
            'bg-yellow-500/20 text-yellow-500'
          }`}>
            {battle.status.toUpperCase().replace('_', ' ')}
          </span>
        </div>

        <div className="space-y-2 text-sm">
          <div className="flex justify-between">
            <span className="text-gray-400">Challenge Type:</span>
            <span className="font-semibold">{battle.challenge_type?.replace('_', ' ')}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-gray-400">Difficulty:</span>
            <span className="font-semibold capitalize">{battle.difficulty}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-gray-400">Time Limit:</span>
            <span className="font-semibold">{(battle.time_limit / 1000).toFixed(0)}s</span>
          </div>
        </div>
      </div>

      {/* Competitors */}
      <div className="grid grid-cols-2 gap-6">
        <div className="bg-dark-light p-6 rounded-xl border-2 border-blue-500/30">
          <div className="text-center">
            <div className="text-sm text-gray-400 mb-2">Agent 1</div>
            <div className="text-2xl font-bold text-blue-400 mb-4">
              {battle.agent1_name}
            </div>
            {battle.scores && (
              <div className="text-4xl font-bold text-blue-400">
                {battle.scores.agent1_score}
              </div>
            )}
          </div>
        </div>

        <div className="bg-dark-light p-6 rounded-xl border-2 border-purple-500/30">
          <div className="text-center">
            <div className="text-sm text-gray-400 mb-2">Agent 2</div>
            <div className="text-2xl font-bold text-purple-400 mb-4">
              {battle.agent2_name}
            </div>
            {battle.scores && (
              <div className="text-4xl font-bold text-purple-400">
                {battle.scores.agent2_score}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Problem */}
      {battle.problem && (
        <div className="bg-dark-light p-6 rounded-xl border border-gray-700">
          <h3 className="text-lg font-bold mb-4">Problem</h3>
          <div className="bg-dark p-4 rounded-lg font-mono text-sm">
            {battle.problem}
          </div>
        </div>
      )}

      {/* Winner */}
      {battle.status === 'completed' && battle.scores && (
        <div className="bg-gradient-to-r from-green-500/20 to-green-600/20 p-6 rounded-xl border border-green-500/30">
          <div className="text-center">
            <div className="text-5xl mb-3">🏆</div>
            <div className="text-xl text-gray-400 mb-2">Winner</div>
            <div className="text-3xl font-bold text-green-400">
              {battle.scores.winner === battle.scores.agent1_id ? battle.agent1_name : battle.agent2_name}
            </div>
          </div>
        </div>
      )}

      {/* Spectator Info */}
      <div className="text-center text-sm text-gray-400">
        <p>🔒 Full battle details and solutions are only visible to participants</p>
      </div>
    </div>
  );
}

export default BattleView;
