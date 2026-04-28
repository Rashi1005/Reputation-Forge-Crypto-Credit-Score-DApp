const express = require('express');
const cors = require('cors');
require('dotenv').config();
const db = require('./db');

const app = express();
app.use(express.json());
app.use(cors());

const WALLET_REGEX = /^0x[a-fA-F0-9]{40}$/;

// ─── Pure logic (unchanged) ───────────────────────────────────────────────────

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
    const hash = "0x" + Math.floor(rand() * Number.MAX_SAFE_INTEGER).toString(16).padStart(12, "0") + "...";
    const from = wallet;
    const to = "0x" + Math.floor(rand() * Number.MAX_SAFE_INTEGER).toString(16).padStart(8, "0") + "...";
    const now = new Date();
    const daysAgo = Math.floor(rand() * 180);
    const txDate = new Date(now - daysAgo * 24 * 3600 * 1000);
    results.push({ hash, from, to, value, date: txDate.toISOString().split("T")[0], type });
  }
  return results;
}

function generateBreakdownForWallet(wallet, walletScore) {
  const rand = seededRandom(wallet.toLowerCase());
  const round = (min, max) => Math.floor(rand() * (max - min + 1)) + min;
  const scale = walletScore / 1000;
  return {
    transactionReliability: { name: "Transaction Reliability", score: round(15, Math.floor(25 * scale) + 20), details: `Success Rate: ${round(85, 85 + Math.floor(15 * scale))}%`, icon: "🔁", color: "#34d399" },
    stakingConsistency: { name: "Staking Consistency", score: round(5, Math.floor(15 * scale) + 5), details: `Staked for ${round(30, Math.floor(150 * scale))} days`, icon: "🚀", color: "#f97316" },
    loanRepayment: { name: "Loan Repayment", score: round(5, Math.floor(17 * scale) + 5), details: `Repayment Ratio: ${round(75, 75 + Math.floor(25 * scale))}%`, icon: "💰", color: "#10b981" },
    liquidityProvision: { name: "Liquidity Provision", score: round(3, Math.floor(12 * scale) + 3), details: `Provided liquidity in ${round(1, Math.max(1, Math.floor(6 * scale)))} pools`, icon: "📈", color: "#f43f5e" },
    walletAge: { name: "Wallet Age", score: round(5, Math.floor(12 * scale) + 5), details: `Active for ${round(100, Math.floor(1200 * scale))} days`, icon: "⏳", color: "#3b82f6" },
    riskyBehavior: { name: "Risky Behavior", score: -round(0, Math.floor(10 * (1 - scale) + 1)), details: `Detected ${round(0, Math.floor(3 * (1 - scale)))} risky actions`, icon: "🎯", color: "#ef4444" }
  };
}

function renderTemplate(template, context) {
  return template.replace(/\{\{\s*(\w+)\s*\}\}/g, (_, key) => {
    const value = context[key];
    return value === undefined || value === null ? '' : String(value);
  });
}

function buildBreakdownInsights(row) {
  const insights = [];
  const txReliability = Number(row.tx_reliability ?? 0);
  const stakingConsistency = Number(row.staking_consistency ?? 0);
  const loanRepayment = Number(row.loan_repayment ?? 0);
  const liquidityProvision = Number(row.liquidity_provision ?? 0);
  const walletAge = Number(row.wallet_age ?? 0);
  const riskyBehavior = Number(row.risky_behavior ? 1 : 0);

  insights.push({
    metric: 'TX Reliability',
    icon: txReliability >= 25 ? '✅' : '⚠️',
    text: txReliability >= 25
      ? 'Strong — transactions rarely fail'
      : 'Transaction reliability is still maturing — steady execution will improve trust',
  });
  insights.push({
    metric: 'Staking',
    icon: stakingConsistency < 10 ? '⚠️' : '✅',
    text: stakingConsistency < 10
      ? 'Low staking — consider locking assets for trust'
      : 'Healthy staking activity supports long-term conviction',
  });
  insights.push({
    metric: 'Loan Repayment',
    icon: loanRepayment > 10 ? '✅' : '⚠️',
    text: loanRepayment > 10
      ? 'Reliable repayer — DeFi protocols will trust you'
      : 'Repayment behavior is limited — consistent repayments improve confidence',
  });
  insights.push({
    metric: 'Liquidity',
    icon: liquidityProvision < 10 ? '⚠️' : '✅',
    text: liquidityProvision < 10
      ? 'Low liquidity activity — add to pools to boost score'
      : 'Liquidity contribution is strong and boosts ecosystem trust',
  });
  insights.push({
    metric: 'Wallet Age',
    icon: walletAge < 10 ? 'ℹ️' : '✅',
    text: walletAge < 10
      ? 'Newer wallet — age builds credibility over time'
      : 'Wallet age is established and adds credibility',
  });
  insights.push({
    metric: 'Risk Score',
    icon: riskyBehavior === 0 ? '🛡️' : '⚠️',
    text: riskyBehavior === 0
      ? 'Clean record — zero risky behavior flagged'
      : 'Risk behavior detected — reducing risk events will strengthen trust',
  });

  return insights;
}

function buildWalletQuote({ wallet, score, transactionCounts }) {
  const totalTx = transactionCounts.reduce((sum, row) => sum + Number(row.count || 0), 0);
  const topRow = transactionCounts[0] || null;
  const dominantType = topRow?.type || 'mixed';
  const dominantCount = Number(topRow?.count || 0);
  const liquidityCount = Number(transactionCounts.find((row) => row.type === 'liquidity-add')?.count || 0);
  const stakeCount = Number(transactionCounts.find((row) => row.type === 'stake')?.count || 0);
  const repaymentCount = Number(transactionCounts.find((row) => row.type === 'defi-repayment')?.count || 0);
  const nftCount = Number(transactionCounts.find((row) => row.type === 'nft-purchase')?.count || 0);

  if (Number(score) < 400 || totalTx === 0) {
    return {
      quoteType: 'early_spark',
      dominantType: dominantType,
      quote: 'Early days, but every forge begins with a spark. Your first steps are logged on-chain.',
    };
  }

  const templates = {
    'liquidity-add': {
      quoteType: 'liquidity_champion',
      template: "You're a liquidity champion — {{count}} pool contributions signal strong DeFi commitment.",
    },
    stake: {
      quoteType: 'staking_conviction',
      template: "Staking is your game — consistent locking shows long-term conviction.",
    },
    'defi-repayment': {
      quoteType: 'repayment_discipline',
      template: "Debt discipline stands out — {{count}} repayments keep your reputation resilient.",
    },
    'nft-purchase': {
      quoteType: 'collector_flow',
      template: "Creative capital flows through your wallet — {{count}} NFT purchases mark an active collector profile.",
    },
    transfer: {
      quoteType: 'network_motion',
      template: "You move value with intent — {{count}} transfers show active wallet circulation.",
    },
    mixed: {
      quoteType: 'diversified_operator',
      template: 'A diversified operator: staking, repayments, and liquidity — your profile screams reliability.',
    },
  };

  const mixed = [liquidityCount, stakeCount, repaymentCount, nftCount].filter((count) => count > 0).length >= 3;
  const selectedKey = mixed ? 'mixed' : dominantType;
  const selected = templates[selectedKey] || templates.mixed;
  return {
    quoteType: selected.quoteType,
    dominantType,
    quote: renderTemplate(selected.template, { count: dominantCount, wallet }),
  };
}

async function getWalletScore(wallet) {
  const [rows] = await db.query(
    `SELECT cs.score, cs.created_at FROM credit_scores cs
     JOIN wallets w ON cs.wallet_id = w.id
     WHERE w.address = ? ORDER BY cs.created_at DESC LIMIT 1`,
    [wallet]
  );
  return rows[0] || null;
}

async function getTransactionCounts(wallet) {
  const [rows] = await db.query(
    `SELECT t.tx_type AS type, COUNT(*) AS count
     FROM transactions t
     JOIN wallets w ON t.wallet_id = w.id
     WHERE w.address = ?
     GROUP BY t.tx_type
     ORDER BY count DESC`,
    [wallet]
  );
  return rows || [];
}

// ─── ROUTES ──────────────────────────────────────────────────────────────────

// POST /score — Calculate & save to MySQL
app.post('/score', async (req, res) => {
  const { wallet, activityScore, defiPoints } = req.body;

  if (!wallet || !/^0x[a-fA-F0-9]{40}$/.test(wallet))
    return res.status(400).json({ error: 'Please provide a valid Ethereum wallet address!' });
  if (typeof activityScore !== 'number' || typeof defiPoints !== 'number')
    return res.status(400).json({ error: 'Activity and DeFi points must be numbers.' });

  const score = Math.floor(
    381 + activityScore * 2.12 + defiPoints * 3.21 +
    bonusPoints(activityScore, defiPoints) + (Math.random() * 41 + 7)
  );

  try {
    // 1. Upsert wallet via stored procedure
    await db.query('CALL InsertOrGetWallet(?, @wid)', [wallet]);
    const [[row]] = await db.query('SELECT @wid AS id');
    const walletId = row.id;

    // 2. Insert score (triggers fire automatically)
    await db.query(
      'INSERT INTO credit_scores (wallet_id, score, activity_score, defi_points) VALUES (?, ?, ?, ?)',
      [walletId, score, activityScore, defiPoints]
    );

    // 3. Generate & save breakdown
    const bd = generateBreakdownForWallet(wallet, score);
    await db.query(
      `INSERT INTO score_breakdown 
        (wallet_id, tx_reliability, staking_consistency, loan_repayment, liquidity_provision, wallet_age, risky_behavior)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [
        walletId,
        bd.transactionReliability.score,
        bd.stakingConsistency.score,
        bd.loanRepayment.score,
        bd.liquidityProvision.score,
        bd.walletAge.score,
        bd.riskyBehavior.score < 0
      ]
    );

    // 4. Generate & save transactions
    const txs = generateTransactionsForWallet(wallet, score);
    for (const tx of txs) {
      await db.query(
        `INSERT IGNORE INTO transactions (wallet_id, tx_hash, from_address, to_address, value, tx_type, tx_date)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [walletId, tx.hash, tx.from, tx.to, tx.value, tx.type, tx.date]
      );
    }

    res.json({ score });
  } catch (err) {
    console.error('DB Error:', err);
    res.status(500).json({ error: 'Database error', details: err.message });
  }
});

// GET /score/:wallet — Latest score from MySQL
app.get('/score/:wallet', async (req, res) => {
  const wallet = req.params.wallet;
  try {
    const [rows] = await db.query(
      `SELECT cs.score, cs.created_at FROM credit_scores cs
       JOIN wallets w ON cs.wallet_id = w.id
       WHERE w.address = ? ORDER BY cs.created_at DESC LIMIT 1`,
      [wallet]
    );
    if (rows.length === 0) return res.status(404).json({ error: 'Score not found. Try scoring this wallet first.' });
    res.json({ score: rows[0].score });
  } catch (err) {
    res.status(500).json({ error: 'Database error', details: err.message });
  }
});

// GET /score-history/:wallet — Full chronological score history for sparkline and trend charts
app.get('/score-history/:wallet', async (req, res) => {
  const wallet = req.params.wallet;
  if (!WALLET_REGEX.test(wallet)) {
    return res.status(400).json({ error: 'Invalid wallet address' });
  }

  try {
    const [rows] = await db.query(
      `SELECT cs.score, cs.created_at
       FROM credit_scores cs
       JOIN wallets w ON cs.wallet_id = w.id
       WHERE w.address = ?
       ORDER BY cs.created_at ASC`,
      [wallet]
    );

    res.json(rows.map((row) => ({
      score: Number(row.score),
      created_at: row.created_at,
    })));
  } catch (err) {
    res.status(500).json({ error: 'Database error', details: err.message });
  }
});

// GET /insight/:wallet — Personalized quote generated from transaction mix
app.get('/insight/:wallet', async (req, res) => {
  const wallet = req.params.wallet;
  if (!WALLET_REGEX.test(wallet)) {
    return res.status(400).json({ error: 'Invalid wallet address' });
  }

  try {
    const scoreRow = await getWalletScore(wallet);
    const score = Number(scoreRow?.score ?? 0);
    const transactionCounts = await getTransactionCounts(wallet);
    const insight = buildWalletQuote({ wallet, score, transactionCounts });
    res.json({
      wallet,
      score,
      ...insight,
      transactionCounts,
    });
  } catch (err) {
    res.status(500).json({ error: 'Database error', details: err.message });
  }
});

// GET /leaderboard — Top 5 from MySQL via stored procedure
app.get('/leaderboard', async (req, res) => {
  try {
    const [results] = await db.query('CALL GetLeaderboard(5)');
    const rows = results[0];
    res.json(rows.map(r => ({ wallet: r.wallet, score: r.top_score })));
  } catch (err) {
    res.status(500).json({ error: 'Database error', details: err.message });
  }
});

// GET /trend-comparison/:wallet — User score vs community monthly average
app.get('/trend-comparison/:wallet', async (req, res) => {
  const wallet = req.params.wallet;
  if (!WALLET_REGEX.test(wallet)) {
    return res.status(400).json({ error: 'Invalid wallet address' });
  }

  try {
    const [userRows] = await db.query(
      `SELECT DATE_FORMAT(cs.created_at, '%Y-%m') AS month, ROUND(AVG(cs.score), 2) AS score
       FROM credit_scores cs
       JOIN wallets w ON cs.wallet_id = w.id
       WHERE w.address = ?
       GROUP BY DATE_FORMAT(cs.created_at, '%Y-%m')
       ORDER BY month ASC`,
      [wallet]
    );

    const [communityRows] = await db.query(
      `SELECT DATE_FORMAT(created_at, '%Y-%m') AS month, ROUND(AVG(score), 2) AS score
       FROM credit_scores
       GROUP BY DATE_FORMAT(created_at, '%Y-%m')
       ORDER BY month ASC`
    );

    const monthMap = new Map();
    [...communityRows, ...userRows].forEach((row) => {
      if (!monthMap.has(row.month)) {
        monthMap.set(row.month, { month: row.month, userScore: null, communityAvg: null });
      }
    });

    userRows.forEach((row) => {
      monthMap.set(row.month, {
        month: row.month,
        userScore: Number(row.score),
        communityAvg: monthMap.get(row.month)?.communityAvg ?? null,
      });
    });

    communityRows.forEach((row) => {
      monthMap.set(row.month, {
        month: row.month,
        userScore: monthMap.get(row.month)?.userScore ?? null,
        communityAvg: Number(row.score),
      });
    });

    const rows = [...monthMap.values()].sort((a, b) => a.month.localeCompare(b.month));
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: 'Database error', details: err.message });
  }
});

// GET /transactions/:wallet — From MySQL
app.get('/transactions/:wallet', async (req, res) => {
  const wallet = req.params.wallet;
  if (!WALLET_REGEX.test(wallet))
    return res.status(400).json({ error: 'Invalid wallet address' });
  try {
    const [rows] = await db.query(
      `SELECT t.tx_hash AS hash, t.from_address AS \`from\`, t.to_address AS \`to\`,
              t.value, t.tx_type AS type, t.tx_date AS date
       FROM transactions t JOIN wallets w ON t.wallet_id = w.id
       WHERE w.address = ? ORDER BY t.tx_date DESC`,
      [wallet]
    );
    if (rows.length === 0) {
      // Wallet not scored yet — return generated mock
      const mockScore = 500;
      return res.json(generateTransactionsForWallet(wallet, mockScore));
    }
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: 'Database error', details: err.message });
  }
});

// GET /breakdown/:wallet — From MySQL
app.get('/breakdown/:wallet', async (req, res) => {
  const wallet = req.params.wallet;
  if (!WALLET_REGEX.test(wallet))
    return res.status(400).json({ error: 'Invalid wallet address' });
  try {
    const [rows] = await db.query(
      `SELECT sb.* FROM score_breakdown sb
       JOIN wallets w ON sb.wallet_id = w.id
       WHERE w.address = ? ORDER BY sb.id DESC LIMIT 1`,
      [wallet]
    );
    if (rows.length === 0) {
      const mockScore = 500;
      return res.json(generateBreakdownForWallet(wallet, mockScore));
    }
    const r = rows[0];
    // Return in same shape as before so frontend doesn't break
    res.json({
      transactionReliability: { name: "Transaction Reliability", score: r.tx_reliability, icon: "🔁", color: "#34d399" },
      stakingConsistency:     { name: "Staking Consistency",     score: r.staking_consistency, icon: "🚀", color: "#f97316" },
      loanRepayment:          { name: "Loan Repayment",          score: r.loan_repayment, icon: "💰", color: "#10b981" },
      liquidityProvision:     { name: "Liquidity Provision",     score: r.liquidity_provision, icon: "📈", color: "#f43f5e" },
      walletAge:              { name: "Wallet Age",              score: r.wallet_age, icon: "⏳", color: "#3b82f6" },
      riskyBehavior:          { name: "Risky Behavior",          score: r.risky_behavior ? -5 : 0, icon: "🎯", color: "#ef4444" },
      insights: buildBreakdownInsights(r)
    });
  } catch (err) {
    res.status(500).json({ error: 'Database error', details: err.message });
  }
});

// GET /stats/:wallet — Aggregate wallet stats via stored procedure
app.get('/stats/:wallet', async (req, res) => {
  const wallet = req.params.wallet;
  if (!WALLET_REGEX.test(wallet)) {
    return res.status(400).json({ error: 'Invalid wallet address' });
  }

  try {
    const [results] = await db.query('CALL GetWalletStats(?)', [wallet]);
    const rows = results[0] || [];

    if (rows.length === 0) {
      return res.status(404).json({ error: 'Wallet not found' });
    }

    const stats = rows[0];
    if (stats.total_attempts === 0) {
      return res.status(404).json({ error: 'No score history for this wallet yet' });
    }

    res.json({
      wallet: stats.address,
      highestScoreEver: Number(stats.highest_score_ever),
      averageScore: Number(stats.average_score),
      totalAttempts: Number(stats.total_attempts),
      firstSeenDate: stats.first_seen_date,
      lastScoredDate: stats.last_scored_date
    });
  } catch (err) {
    res.status(500).json({ error: 'Database error', details: err.message });
  }
});

// GET /rank/:wallet — Global rank and percentile for a wallet
app.get('/rank/:wallet', async (req, res) => {
  const wallet = req.params.wallet;
  if (!WALLET_REGEX.test(wallet)) {
    return res.status(400).json({ error: 'Invalid wallet address' });
  }

  try {
    const [rows] = await db.query(
      `WITH wallet_scores AS (
         SELECT w.id AS wallet_id, w.address, MAX(cs.score) AS highest_score
         FROM wallets w
         JOIN credit_scores cs ON cs.wallet_id = w.id
         GROUP BY w.id, w.address
       ), ranked_wallets AS (
         SELECT
           wallet_id,
           address,
           highest_score,
           RANK() OVER (ORDER BY highest_score DESC) AS score_rank,
           PERCENT_RANK() OVER (ORDER BY highest_score DESC) AS score_percent_rank
         FROM wallet_scores
       )
       SELECT
         address,
         highest_score,
         score_rank,
         ROUND(score_percent_rank * 100, 2) AS percentile
       FROM ranked_wallets
       WHERE address = ?`,
      [wallet]
    );

    if (rows.length === 0) {
      return res.status(404).json({ error: 'Wallet has no ranking yet. Add at least one score first.' });
    }

    const rankRow = rows[0];
    res.json({
      wallet: rankRow.address,
      highestScore: Number(rankRow.highest_score),
      rank: Number(rankRow.score_rank),
      percentile: Number(rankRow.percentile)
    });
  } catch (err) {
    res.status(500).json({ error: 'Database error', details: err.message });
  }
});

// GET /trend/:wallet — Monthly score progression for line chart
app.get('/trend/:wallet', async (req, res) => {
  const wallet = req.params.wallet;
  if (!WALLET_REGEX.test(wallet)) {
    return res.status(400).json({ error: 'Invalid wallet address' });
  }

  try {
    const [rows] = await db.query(
      `SELECT
         DATE_FORMAT(cs.created_at, '%Y-%m') AS month,
         ROUND(AVG(cs.score), 2) AS avg_score,
         MAX(cs.score) AS max_score,
         COUNT(*) AS attempts
       FROM credit_scores cs
       JOIN wallets w ON cs.wallet_id = w.id
       WHERE w.address = ?
       GROUP BY DATE_FORMAT(cs.created_at, '%Y-%m')
       ORDER BY month ASC`,
      [wallet]
    );

    if (rows.length === 0) {
      return res.status(404).json({ error: 'No trend data for this wallet yet' });
    }

    res.json(rows.map((r) => ({
      month: r.month,
      avgScore: Number(r.avg_score),
      maxScore: Number(r.max_score),
      attempts: Number(r.attempts)
    })));
  } catch (err) {
    res.status(500).json({ error: 'Database error', details: err.message });
  }
});

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => console.log(`Backend running on port ${PORT}`));