const express = require('express');
const cors = require('cors');
require('dotenv').config();
const app = express();
app.use(express.json());
app.use(cors());
const scores = {};

function bonusPoints(activity, defi) {
  if (activity > 30 && defi > 40) return 67;
  if (activity > 15 && defi > 15) return 32;
  return 0;
}

function seededRandom(seed) {
  let h = 0;
  for (let i = 0; i < seed.length; i++) {
    h = seed.charCodeAt(i) + ((h << 5) - h);
    h &= h;
  }
  return () => {
    h += 0x6D2B79F5;
    let t = Math.imul(h ^ (h >>> 15), 1 | h);
    t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

//  Generate Transactions
function generateTransactionsForWallet(wallet, walletScore) {
  const rand = seededRandom(wallet.toLowerCase());
  const types = ["transfer", "defi-repayment", "stake", "nft-purchase", "liquidity-add"];

  const minTx = walletScore > 800 ? 8 : walletScore > 600 ? 6 : 4;
  const maxTx = walletScore > 800 ? 12 : walletScore > 600 ? 10 : 7;
  const txCount = minTx + Math.floor(rand() * (maxTx - minTx + 1));

  const results = [];
  for (let i = 0; i < txCount; i++) {
    const type = types[Math.floor(rand() * types.length)];
    const baseValue = walletScore / 1000 * 5;
    const value = (baseValue + rand() * 2).toFixed(3);

    const hash = "0x" + Math.floor(rand() * Number.MAX_SAFE_INTEGER)
      .toString(16)
      .padStart(12, "0") + "...";
    const from = wallet;
    const to = "0x" + Math.floor(rand() * Number.MAX_SAFE_INTEGER)
      .toString(16)
      .padStart(8, "0") + "...";

    const now = new Date();
    const daysAgo = Math.floor(rand() * 180);
    const txDate = new Date(now - daysAgo * 24 * 3600 * 1000);

    results.push({hash, from, to, value,
      date: txDate.toISOString().split("T")[0],type
    });
  }
  return results;
}

// Generate Breakdown 
function generateBreakdownForWallet(wallet, walletScore) {
  const rand = seededRandom(wallet.toLowerCase());
  const round = (min, max) => Math.floor(rand() * (max - min + 1)) + min;
  const scale = walletScore / 1000; 

  return {
    transactionReliability: {
      name: "Transaction Reliability",
      score: round(15, Math.floor(25 * scale) + 20),
      details: `Success Rate: ${round(85, 85 + Math.floor(15 * scale))}%`,
      icon: "🔁",
      color: "#34d399"
    },
    stakingConsistency: {
      name: "Staking Consistency",
      score: round(5, Math.floor(15 * scale) + 5),
      details: `Staked for ${round(30, Math.floor(150 * scale))} days`,
      icon: "🚀",
      color: "#f97316"
    },
    loanRepayment: {
      name: "Loan Repayment",
      score: round(5, Math.floor(17 * scale) + 5),
      details: `Repayment Ratio: ${round(75, 75 + Math.floor(25 * scale))}%`,
      icon: "💰",
      color: "#10b981"
    },
    liquidityProvision: {
      name: "Liquidity Provision",
      score: round(3, Math.floor(12 * scale) + 3),
      details: `Provided liquidity in ${round(1, Math.max(1, Math.floor(6 * scale)))} pools`,
      icon: "📈",
      color: "#f43f5e"
    },
    walletAge: {
      name: "Wallet Age",
      score: round(5, Math.floor(12 * scale) + 5),
      details: `Active for ${round(100, Math.floor(1200 * scale))} days`,
      icon: "⏳",
      color: "#3b82f6"
    },
    riskyBehavior: {
      name: "Risky Behavior",
      score: -round(0, Math.floor(10 * (1 - scale) + 1)),
      details: `Detected ${round(0, Math.floor(3 * (1 - scale)))} risky actions`,
      icon: "🎯",
      color: "#ef4444"
    }
  };
}

// POST Score 
app.post('/score', (req, res) => {
  const { wallet, activityScore, defiPoints } = req.body;
  if (!wallet || !/^0x[a-fA-F0-9]{40}$/.test(wallet)) {
    return res.status(400).json({ error: 'Please provide a valid Ethereum wallet address!' });
  }
  if (typeof activityScore !== 'number' || typeof defiPoints !== 'number') {
    return res.status(400).json({ error: 'Activity and DeFi points must be numbers.' });
  }

  const base = 381;
  const score = Math.floor(
    base +
    activityScore * 2.12 +
    defiPoints * 3.21 +
    bonusPoints(activityScore, defiPoints) +
    (Math.random() * 41 + 7)
  );

  scores[wallet] = score;

  // Warm‑load and store TX + breakdown
  scores[`${wallet}_tx`] = generateTransactionsForWallet(wallet, score);
  scores[`${wallet}_bd`] = generateBreakdownForWallet(wallet, score);

  res.json({ score });
});

// GET Score
app.get('/score/:wallet', (req, res) => {
  const val = scores[req.params.wallet];
  if (val !== undefined) return res.json({ score: val });
  res.status(404).json({ error: 'Score not found. Try scoring this wallet first.' });
});

// Leaderboard 
app.get('/leaderboard', (req, res) => {
  const leaderboard = Object.entries(scores)
    .filter(([k]) => !k.includes('_')) 
    .map(([wallet, score]) => ({ wallet, score }))
    .sort((a, b) => b.score - a.score)
    .slice(0, 5);
  res.json(leaderboard);
});

// Transactions
app.get('/transactions/:wallet', (req, res) => {
  const wallet = req.params.wallet;
  if (!/^0x[a-fA-F0-9]{40}$/.test(wallet)) {
    return res.status(400).json({ error: 'Invalid wallet address' });
  }
  if (scores[`${wallet}_tx`]) return res.json(scores[`${wallet}_tx`]);
  const walletScore = scores[wallet] || 500;
  const txs = generateTransactionsForWallet(wallet, walletScore);
  return res.json(txs);
});

// Breakdown 
app.get('/breakdown/:wallet', (req, res) => {
  const wallet = req.params.wallet;
  if (!/^0x[a-fA-F0-9]{40}$/.test(wallet)) {
    return res.status(400).json({ error: 'Invalid wallet address' });
  }
  if (scores[`${wallet}_bd`]) return res.json(scores[`${wallet}_bd`]);
  const walletScore = scores[wallet] || 500;
  const bd = generateBreakdownForWallet(wallet, walletScore);
  return res.json(bd);
});

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => console.log(`Backend running on port ${PORT}`));
