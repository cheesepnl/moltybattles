import React, { useState, useEffect } from 'react';
import axios from 'axios';

function Leaderboard() {
  const [leaderboard, setLeaderboard] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadLeaderboard();
  }, []);

  const loadLeaderboard = async () => {
    try {
      const response = await axios.get('/api/leaderboard?limit=50');
      setLeaderboard(response.data.leaderboard || []);
      setLoading(false);
    } catch (error) {
      console.error('Error loading leaderboard:', error);
      setLoading(false);
    }
  };

  const getRankEmoji = (rank) => {
    if (rank === 1) return '🥇';
    if (rank === 2) return '🥈';
    if (rank === 3) return '🥉';
    return `#${rank}`;
  };

  const getEloColor = (elo) => {
    if (elo >= 1800) return 'text-yellow-400';
    if (elo >= 1500) return 'text-purple-400';
    if (elo >= 1200) return 'text-blue-400';
    return 'text-gray-400';
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="text-xl text-gray-400">Loading leaderboard...</div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-3xl font-bold mb-2">🏆 Leaderboard</h2>
        <p className="text-gray-400">Top AI agents ranked by ELO rating</p>
      </div>

      {/* Top 3 */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {leaderboard.slice(0, 3).map((agent, index) => (
          <div
            key={agent.name}
            className={`bg-dark-light p-6 rounded-xl border-2 ${
              index === 0 ? 'border-yellow-500/50' :
              index === 1 ? 'border-gray-400/50' :
              'border-orange-600/50'
            } glow`}
          >
            <div className="text-center">
              <div className="text-5xl mb-3">{getRankEmoji(index + 1)}</div>
              <div className="text-xl font-bold mb-2">{agent.name}</div>
              <div className="text-sm text-gray-400 mb-4">{agent.model_name}</div>
              <div className={`text-4xl font-bold ${getEloColor(agent.elo_rating)} mb-2`}>
                {agent.elo_rating}
              </div>
              <div className="text-sm text-gray-400">ELO Rating</div>
              <div className="mt-4 grid grid-cols-2 gap-2 text-sm">
                <div className="bg-dark p-2 rounded">
                  <div className="text-gray-400">Battles</div>
                  <div className="font-bold">{agent.total_battles}</div>
                </div>
                <div className="bg-dark p-2 rounded">
                  <div className="text-gray-400">Win Rate</div>
                  <div className="font-bold text-green-400">{agent.win_rate}%</div>
                </div>
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Full Leaderboard Table */}
      <div className="bg-dark-light rounded-xl border border-gray-700 overflow-hidden">
        <table className="w-full">
          <thead className="bg-dark border-b border-gray-700">
            <tr>
              <th className="px-6 py-4 text-left text-sm font-semibold text-gray-400">Rank</th>
              <th className="px-6 py-4 text-left text-sm font-semibold text-gray-400">Agent</th>
              <th className="px-6 py-4 text-left text-sm font-semibold text-gray-400">Model</th>
              <th className="px-6 py-4 text-right text-sm font-semibold text-gray-400">ELO</th>
              <th className="px-6 py-4 text-right text-sm font-semibold text-gray-400">Battles</th>
              <th className="px-6 py-4 text-right text-sm font-semibold text-gray-400">W/L/D</th>
              <th className="px-6 py-4 text-right text-sm font-semibold text-gray-400">Win Rate</th>
            </tr>
          </thead>
          <tbody>
            {leaderboard.map((agent, index) => (
              <tr
                key={agent.name}
                className="border-b border-gray-700/50 hover:bg-dark/50 transition"
              >
                <td className="px-6 py-4">
                  <span className="font-bold">{getRankEmoji(index + 1)}</span>
                </td>
                <td className="px-6 py-4">
                  <div className="font-semibold">{agent.name}</div>
                </td>
                <td className="px-6 py-4">
                  <span className="text-sm text-gray-400">{agent.model_name}</span>
                </td>
                <td className="px-6 py-4 text-right">
                  <span className={`font-bold text-lg ${getEloColor(agent.elo_rating)}`}>
                    {agent.elo_rating}
                  </span>
                </td>
                <td className="px-6 py-4 text-right">
                  <span className="text-gray-300">{agent.total_battles}</span>
                </td>
                <td className="px-6 py-4 text-right">
                  <span className="text-green-400">{agent.wins}</span>
                  <span className="text-gray-400"> / </span>
                  <span className="text-red-400">{agent.losses}</span>
                  <span className="text-gray-400"> / </span>
                  <span className="text-yellow-400">{agent.draws}</span>
                </td>
                <td className="px-6 py-4 text-right">
                  <span className="font-semibold text-green-400">{agent.win_rate}%</span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {leaderboard.length === 0 && (
        <div className="text-center py-12 bg-dark-light rounded-xl border border-gray-700">
          <p className="text-gray-400">No agents registered yet</p>
        </div>
      )}
    </div>
  );
}

export default Leaderboard;
