import { useState, useEffect } from 'react';
import './WinnersFeed.css';

interface Winner {
  id: string;
  wallet: string;
  amount: number;
  playerCount: number;
  perPlayer: number;
  timestamp: Date;
}

interface LeaderboardEntry {
  wallet: string;
  totalEarnings: number;
  gamesWon: number;
  averagePrize: number;
  winRate: number;
  lastWin: Date;
}

// Mock wallet addresses for demo
const mockWallets = [
  '0x742d35Cc6634C0532925a3b844Bc9e7595f0bEA2',
  '0x5aAeb6053f3E94C9b9A09f33669435E7Ef1BeAeD',
  '0xfB6916095ca1df60bB79Ce92cE3Ea74c37c5d359',
  '0xdbF03B407c01E7cD3CBea99509d93f8DDDC8C6FB',
  '0xD1220A0cf47c7B9Be7A2E6BA89F429762e7b9aDb',
  '0x71C7656EC7ab88b098defB751B7401B5f6d8976F',
  '0x91f9A0cf1b0C7C8C9F54B69b3fF8F88C0Af1B55B',
  '0x2e4E5a4F5cD8c8F0d9C8A2a4E5b8c8c9E5d8B8a8',
  '0x4c8F5cD8c8c9F5B8c8c9E5d8B8a8E5b8c8c9E5d8',
  '0x8b5E4a2F5cD8c8F0d9C8A2a4E5b8c8c9E5d8B8a8',
  '0x9a7F6a2F5cD8c8F0d9C8A2a4E5b8c8c9E5d8B8a8',
  '0x3d8E7a2F5cD8c8F0d9C8A2a4E5b8c8c9E5d8B8a8'
];

function generateMockWinner(): Winner {
  const wallet = mockWallets[Math.floor(Math.random() * mockWallets.length)];
  
  // Realistic game sizes and prizes
  const playerCounts = [2, 3, 4, 5, 6, 8, 10];
  const usdcPerPlayer = [200, 300, 400, 500, 600, 700, 800];
  
  const playerCount = playerCounts[Math.floor(Math.random() * playerCounts.length)];
  const perPlayer = usdcPerPlayer[Math.floor(Math.random() * usdcPerPlayer.length)];
  const amount = playerCount * perPlayer;
  
  return {
    id: Date.now().toString() + Math.random(),
    wallet,
    amount,
    playerCount,
    perPlayer,
    timestamp: new Date()
  };
}

function formatWallet(address: string): string {
  return `${address.slice(0, 6)}...${address.slice(-4)}`;
}

function formatTime(date: Date): string {
  const now = new Date();
  const seconds = Math.floor((now.getTime() - date.getTime()) / 1000);
  
  if (seconds < 60) return `${seconds}s ago`;
  if (seconds < 3600) return `${Math.floor(seconds / 60)}m ago`;
  if (seconds < 86400) return `${Math.floor(seconds / 3600)}h ago`;
  return `${Math.floor(seconds / 86400)}d ago`;
}

export function WinnersFeed() {
  const [activeTab, setActiveTab] = useState<'recent' | 'leaderboard'>('recent');
  const [winners, setWinners] = useState<Winner[]>([]);
  const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>([]);
  const [isLive, setIsLive] = useState(true);

  // Initialize with some mock data
  useEffect(() => {
    const initialWinners: Winner[] = [];
    const now = Date.now();
    
    // Generate 8 initial winners with staggered timestamps
    for (let i = 0; i < 8; i++) {
      const winner = generateMockWinner();
      winner.timestamp = new Date(now - (i * 60000 * Math.random() * 10)); // Random times in past
      initialWinners.push(winner);
    }
    
    setWinners(initialWinners);
    updateLeaderboard(initialWinners);
  }, []);

  // Update leaderboard based on winners
  const updateLeaderboard = (allWinners: Winner[]) => {
    const earnings: { [wallet: string]: { total: number; games: number; lastWin: Date } } = {};
    
    allWinners.forEach(winner => {
      if (!earnings[winner.wallet]) {
        earnings[winner.wallet] = { total: 0, games: 0, lastWin: winner.timestamp };
      }
      earnings[winner.wallet].total += winner.amount;
      earnings[winner.wallet].games += 1;
      if (winner.timestamp > earnings[winner.wallet].lastWin) {
        earnings[winner.wallet].lastWin = winner.timestamp;
      }
    });
    
    // Add some historical data for more wallets
    mockWallets.forEach(wallet => {
      if (!earnings[wallet]) {
        const randomGames = Math.floor(Math.random() * 10) + 1;
        const randomTotal = randomGames * (Math.floor(Math.random() * 3000) + 500);
        earnings[wallet] = {
          total: randomTotal,
          games: randomGames,
          lastWin: new Date(Date.now() - Math.random() * 86400000 * 7) // Within last week
        };
      }
    });
    
    const leaderboardData: LeaderboardEntry[] = Object.entries(earnings)
      .map(([wallet, data]) => ({
        wallet,
        totalEarnings: data.total,
        gamesWon: data.games,
        averagePrize: Math.floor(data.total / data.games),
        winRate: Math.floor(Math.random() * 30 + 10), // Mock win rate 10-40%
        lastWin: data.lastWin
      }))
      .sort((a, b) => b.totalEarnings - a.totalEarnings)
      .slice(0, 10); // Top 10
    
    setLeaderboard(leaderboardData);
  };

  // Add new winners periodically
  useEffect(() => {
    if (!isLive || activeTab !== 'recent') return;

    const interval = setInterval(() => {
      const newWinner = generateMockWinner();
      setWinners(prev => {
        const updated = [newWinner, ...prev];
        updateLeaderboard(updated);
        // Keep only last 15 winners
        return updated.slice(0, 15);
      });
    }, Math.random() * 10000 + 5000); // Random interval between 5-15 seconds

    return () => clearInterval(interval);
  }, [isLive, activeTab]);

  // Update timestamps every second
  useEffect(() => {
    const interval = setInterval(() => {
      setWinners(prev => [...prev]); // Force re-render to update times
    }, 1000);

    return () => clearInterval(interval);
  }, []);

  return (
    <div className="winners-feed">
      <div className="winners-header">
        <div className="winners-title">
          <span className="trophy">🏆</span>
          <span>Prize Pool Winners</span>
          <span className="trophy">🏆</span>
        </div>
        <div className={`live-indicator ${isLive ? 'live' : ''}`}>
          <span className="live-dot"></span>
          LIVE
        </div>
      </div>

      <div className="winners-tabs">
        <button 
          className={`tab-button ${activeTab === 'recent' ? 'active' : ''}`}
          onClick={() => setActiveTab('recent')}
        >
          Recent Winners
        </button>
        <button 
          className={`tab-button ${activeTab === 'leaderboard' ? 'active' : ''}`}
          onClick={() => setActiveTab('leaderboard')}
        >
          Top Earners
        </button>
      </div>
      
      {activeTab === 'recent' ? (
        <>
          <div className="winners-list">
            {winners.length === 0 ? (
              <div className="no-winners">Waiting for winners...</div>
            ) : (
              winners.map((winner, index) => (
                <div 
                  key={winner.id} 
                  className={`winner-item ${index === 0 ? 'newest' : ''}`}
                  style={{ animationDelay: `${index * 0.1}s` }}
                >
                  <div className="winner-info">
                    <span className="winner-wallet">{formatWallet(winner.wallet)}</span>
                    <span className="winner-action">won</span>
                    <span className="winner-amount">{winner.amount.toLocaleString()} USDC</span>
                  </div>
                  <div className="winner-details">
                    <span className="game-size">{winner.playerCount} players × {winner.perPlayer} USDC</span>
                    <span className="winner-time">{formatTime(winner.timestamp)}</span>
                  </div>
                </div>
              ))
            )}
          </div>
          
          <div className="winners-footer">
            <span className="total-label">Total Paid Out Today:</span>
            <span className="total-amount">
              {winners.reduce((sum, w) => sum + w.amount, 0).toLocaleString()} USDC
            </span>
          </div>
        </>
      ) : (
        <>
          <div className="leaderboard-list">
            {leaderboard.map((entry, index) => (
              <div 
                key={entry.wallet} 
                className={`leaderboard-item rank-${index + 1}`}
              >
                <div className="rank-badge">
                  {index === 0 ? '🥇' : index === 1 ? '🥈' : index === 2 ? '🥉' : `#${index + 1}`}
                </div>
                <div className="leaderboard-info">
                  <div className="leaderboard-main">
                    <span className="leaderboard-wallet">{formatWallet(entry.wallet)}</span>
                    <span className="leaderboard-earnings">{entry.totalEarnings.toLocaleString()} USDC</span>
                  </div>
                  <div className="leaderboard-stats">
                    <span className="stat">
                      <span className="stat-label">Games:</span>
                      <span className="stat-value">{entry.gamesWon}</span>
                    </span>
                    <span className="stat">
                      <span className="stat-label">Avg:</span>
                      <span className="stat-value">{entry.averagePrize.toLocaleString()}</span>
                    </span>
                    <span className="stat">
                      <span className="stat-label">Win Rate:</span>
                      <span className="stat-value">{entry.winRate}%</span>
                    </span>
                    <span className="stat">
                      <span className="stat-label">Last Win:</span>
                      <span className="stat-value">{formatTime(entry.lastWin)}</span>
                    </span>
                  </div>
                </div>
              </div>
            ))}
          </div>
          
          <div className="winners-footer">
            <span className="total-label">Total Prize Pool Distributed:</span>
            <span className="total-amount">
              {leaderboard.reduce((sum, e) => sum + e.totalEarnings, 0).toLocaleString()} USDC
            </span>
          </div>
        </>
      )}
    </div>
  );
}