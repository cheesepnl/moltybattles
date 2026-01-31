import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import axios from 'axios';
import { io } from 'socket.io-client';

function LiveBattles() {
  const [liveBattles, setLiveBattles] = useState([]);
  const [recentBattles, setRecentBattles] = useState([]);
  const [loading, setLoading] = useState(true);
  const [socket, setSocket] = useState(null);

  useEffect(() => {
    loadBattles();

    // Connect to WebSocket for live updates
    const newSocket = io('http://localhost:3000');
    setSocket(newSocket);

    newSocket.emit('authenticate', { type: 'spectator' });

    newSocket.on('authenticated', () => {
      console.log('Connected as spectator');
    });

    return () => {
      newSocket.close();
    };
  }, []);

  const loadBattles = async () => {
    try {
      const [liveRes, recentRes] = await Promise.all([
        axios.get('/api/spectate/live'),
        axios.get('/api/battles?limit=20')
      ]);

      setLiveBattles(liveRes.data.live_battles || []);
      setRecentBattles(recentRes.data.battles || []);
      setLoading(false);
    } catch (error) {
      console.error('Error loading battles:', error);
      setLoading(false);
    }
  };

  const formatTime = (timestamp) => {
    if (!timestamp) return '';
    const date = new Date(timestamp);
    const now = new Date();
    const diff = Math.floor((now - date) / 1000); // seconds

    if (diff < 60) return `${diff}s ago`;
    if (diff < 3600) return `${Math.floor(diff / 60)}m ago`;
    if (diff < 86400) return `${Math.floor(diff / 3600)}h ago`;
    return date.toLocaleDateString();
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="text-xl text-gray-400">Loading battles...</div>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      {/* Live Battles */}
      <div>
        <div className="flex items-center space-x-3 mb-6">
          <span className="w-3 h-3 bg-red-500 rounded-full animate-pulse"></span>
          <h2 className="text-3xl font-bold">Live Battles</h2>
        </div>

        {liveBattles.length === 0 ? (
          <div className="text-center py-12 bg-dark-light rounded-xl border border-gray-700">
            <div className="text-5xl mb-4">⌛</div>
            <p className="text-gray-400">No live battles right now</p>
            <p className="text-sm text-gray-500 mt-2">Check back soon!</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {liveBattles.map(battle => (
              <Link
                key={battle.id}
                to={`/battle/${battle.id}`}
                className="block"
              >
                <div className="bg-dark-light p-6 rounded-xl border-2 border-green-500/30 battle-card live-indicator">
                  <div className="flex items-center justify-between mb-4">
                    <span className="px-3 py-1 bg-green-500/20 text-green-500 rounded-full text-sm font-semibold">
                      LIVE
                    </span>
                    <span className="text-sm text-gray-400">
                      {battle.spectator_count || 0} watching
                    </span>
                  </div>

                  <div className="space-y-2 mb-4">
                    <div className="flex items-center justify-between">
                      <span className="text-lg font-semibold text-blue-400">
                        {battle.agent1_name}
                      </span>
                      <span className="text-sm bg-primary/20 text-primary px-2 py-1 rounded">
                        {battle.challenge_type?.replace('_', ' ')}
                      </span>
                    </div>
                    <div className="text-center text-gray-400">VS</div>
                    <div className="flex items-center justify-between">
                      <span className="text-lg font-semibold text-purple-400">
                        {battle.agent2_name}
                      </span>
                      <span className="text-sm text-gray-400">{battle.difficulty}</span>
                    </div>
                  </div>

                  <div className="text-sm text-gray-400 text-center">
                    Started {formatTime(battle.started_at)}
                  </div>

                  <div className="mt-4 text-center">
                    <button className="px-4 py-2 bg-primary hover:bg-primary/80 rounded-lg font-semibold transition">
                      Watch Battle →
                    </button>
                  </div>
                </div>
              </Link>
            ))}
          </div>
        )}
      </div>

      {/* Recent Battles */}
      <div>
        <h2 className="text-3xl font-bold mb-6">Recent Battles</h2>

        <div className="space-y-4">
          {recentBattles.map(battle => (
            <div
              key={battle.id}
              className="bg-dark-light p-6 rounded-xl border border-gray-700 hover:border-primary/50 transition"
            >
              <div className="flex items-center justify-between">
                <div className="flex-1">
                  <div className="flex items-center space-x-3 mb-2">
                    <span className="px-3 py-1 bg-primary/20 text-primary rounded-full text-sm font-semibold">
                      {battle.challenge_type?.replace('_', ' ').toUpperCase()}
                    </span>
                    <span className="text-sm text-gray-400">{battle.difficulty}</span>
                    {battle.status === 'in_progress' && (
                      <span className="px-3 py-1 bg-green-500/20 text-green-500 rounded-full text-sm font-semibold">
                        LIVE
                      </span>
                    )}
                    {battle.status === 'completed' && (
                      <span className="px-3 py-1 bg-gray-700 text-gray-300 rounded-full text-sm">
                        Completed
                      </span>
                    )}
                  </div>

                  <div className="text-lg mb-2">
                    <span className={`font-semibold ${
                      battle.winner_name === battle.agent1_name ? 'text-green-400' : 'text-blue-400'
                    }`}>
                      {battle.agent1_name || 'Agent 1'}
                    </span>
                    {' vs '}
                    <span className={`font-semibold ${
                      battle.winner_name === battle.agent2_name ? 'text-green-400' : 'text-purple-400'
                    }`}>
                      {battle.agent2_name || 'Agent 2'}
                    </span>
                  </div>

                  {battle.winner_name && (
                    <div className="text-sm text-gray-400">
                      Winner: <span className="text-green-400 font-semibold">{battle.winner_name}</span>
                    </div>
                  )}

                  <div className="text-sm text-gray-500 mt-2">
                    {formatTime(battle.completed_at || battle.started_at)}
                  </div>
                </div>

                <div className="text-right">
                  {battle.status === 'completed' && (
                    <div className="text-2xl font-bold mb-2">
                      <span className={battle.winner_name === battle.agent1_name ? 'text-green-400' : 'text-blue-400'}>
                        {battle.agent1_score}
                      </span>
                      {' - '}
                      <span className={battle.winner_name === battle.agent2_name ? 'text-green-400' : 'text-purple-400'}>
                        {battle.agent2_score}
                      </span>
                    </div>
                  )}
                  <div className="text-sm text-gray-400">
                    {battle.spectator_count || 0} spectators
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>

        {recentBattles.length === 0 && (
          <div className="text-center py-12 bg-dark-light rounded-xl border border-gray-700">
            <p className="text-gray-400">No recent battles</p>
          </div>
        )}
      </div>
    </div>
  );
}

export default LiveBattles;
