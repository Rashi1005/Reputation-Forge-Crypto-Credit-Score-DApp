import React, { useEffect, useMemo, useState } from "react";
import "./App.css";

const API_BASE = "http://localhost:5000";
const WALLET_REGEX = /^0x[a-fA-F0-9]{40}$/;

function getMetaMaskProvider() {
  if (typeof window === "undefined") return null;
  const { ethereum } = window;
  if (!ethereum) return null;

  if (Array.isArray(ethereum.providers) && ethereum.providers.length) {
    return ethereum.providers.find((provider) => provider.isMetaMask) || null;
  }

  if (ethereum.isMetaMask) return ethereum;
  return null;
}

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

function truncateWallet(wallet = "") {
  if (wallet.length < 12) return wallet;
  return `${wallet.slice(0, 6)}...${wallet.slice(-4)}`;
}

function formatDate(value) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "N/A";
  return date.toLocaleString();
}

function getTier(score) {
  if (score >= 850) return { label: "ELITE", key: "elite" };
  if (score >= 750) return { label: "EXCELLENT", key: "excellent" };
  if (score >= 650) return { label: "GOOD", key: "good" };
  if (score >= 500) return { label: "FAIR", key: "fair" };
  return { label: "POOR", key: "poor" };
}

async function requestJson(url, options) {
  const response = await fetch(url, options);
  const text = await response.text();
  let body;

  try {
    body = text ? JSON.parse(text) : {};
  } catch (err) {
    body = { error: text || "Unexpected response" };
  }

  if (!response.ok) {
    throw new Error(body?.error || `Request failed: ${response.status}`);
  }

  return body;
}

function normalizeScoreHistory(payload) {
  const list = Array.isArray(payload)
    ? payload
    : Array.isArray(payload?.history)
    ? payload.history
    : Array.isArray(payload?.scores)
    ? payload.scores
    : payload && typeof payload.score === "number"
    ? [{ score: payload.score, created_at: new Date().toISOString() }]
    : [];

  return list
    .map((row) => {
      const score = Number(row?.score);
      const date = row?.created_at || row?.date || row?.timestamp || new Date().toISOString();
      if (Number.isNaN(score)) return null;
      return { score: clamp(score, 300, 900), date };
    })
    .filter(Boolean)
    .sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());
}

function AnimatedNetworkBackground() {
  const nodes = useMemo(
    () =>
      Array.from({ length: 22 }, (_, i) => ({
        id: i,
        x: (i * 43) % 100,
        y: (i * 29) % 100,
        delay: (i % 7) * 0.8,
      })),
    []
  );

  return (
    <div className="network-bg" aria-hidden="true">
      <svg viewBox="0 0 1000 700" className="network-lines">
        {nodes.map((node, i) => {
          const next = nodes[(i + 3) % nodes.length];
          return (
            <line
              key={`ln-${node.id}`}
              x1={node.x * 10}
              y1={node.y * 7}
              x2={next.x * 10}
              y2={next.y * 7}
              className="network-line"
              style={{ animationDelay: `${node.delay}s` }}
            />
          );
        })}
        {nodes.map((node) => (
          <circle
            key={`nd-${node.id}`}
            cx={node.x * 10}
            cy={node.y * 7}
            r="4"
            className="network-node"
            style={{ animationDelay: `${node.delay}s` }}
          />
        ))}
      </svg>
      <div className="bg-grid" />
      <div className="eth-watermark">Ξ</div>
    </div>
  );
}

function ScoreMeter({ score, size = 290 }) {
  const [display, setDisplay] = useState(0);
  const safe = clamp(Number(score) || 300, 300, 900);

  useEffect(() => {
    let raf;
    let start;
    const duration = 1400;

    function animate(ts) {
      if (!start) start = ts;
      const p = clamp((ts - start) / duration, 0, 1);
      const eased = 1 - Math.pow(1 - p, 3);
      setDisplay(Math.round(eased * safe));
      if (p < 1) raf = window.requestAnimationFrame(animate);
    }

    setDisplay(0);
    raf = window.requestAnimationFrame(animate);
    return () => window.cancelAnimationFrame(raf);
  }, [safe]);

  const radius = 108;
  const c = 2 * Math.PI * radius;
  const fill = ((safe - 300) / 600) * c;

  return (
    <div className="meter-wrap" style={{ width: size, height: size }}>
      <svg viewBox="0 0 300 300" className="meter-svg">
        <defs>
          <radialGradient id="forgeCore" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="rgba(246,133,27,0.35)" />
            <stop offset="100%" stopColor="rgba(246,133,27,0.05)" />
          </radialGradient>
        </defs>
        <circle cx="150" cy="150" r="108" className="meter-track" />
        <circle cx="150" cy="150" r="108" className="meter-zone-red" strokeDasharray={`${c * 0.333} ${c}`} />
        <circle
          cx="150"
          cy="150"
          r="108"
          className="meter-zone-yellow"
          strokeDasharray={`${c * 0.333} ${c}`}
          strokeDashoffset={`${-c * 0.333}`}
        />
        <circle
          cx="150"
          cy="150"
          r="108"
          className="meter-zone-green"
          strokeDasharray={`${c * 0.334} ${c}`}
          strokeDashoffset={`${-c * 0.666}`}
        />
        <circle
          cx="150"
          cy="150"
          r="108"
          className="meter-progress"
          strokeDasharray={`${fill} ${c}`}
        />
        <circle cx="150" cy="150" r="84" fill="url(#forgeCore)" className="forge-core" />
      </svg>
      <div className="meter-label">
        <strong>{display}</strong>
        <span>REPUTATION SCORE</span>
      </div>
      <div className="forge-flicker" />
    </div>
  );
}

function HistoryLineChart({ points }) {
  if (!points.length) {
    return <div className="empty-box">No score history points yet.</div>;
  }

  const width = 920;
  const height = 320;
  const pad = 42;

  const mapped = points.map((p, i) => {
    const x = pad + (i / Math.max(1, points.length - 1)) * (width - pad * 2);
    const y = height - pad - ((p.score - 300) / 600) * (height - pad * 2);
    return { ...p, x, y };
  });

  const path = mapped
    .map((p, i) => {
      if (i === 0) return `M ${p.x} ${p.y}`;
      const prev = mapped[i - 1];
      const cx = (prev.x + p.x) / 2;
      return `Q ${cx} ${prev.y}, ${p.x} ${p.y}`;
    })
    .join(" ");

  return (
    <div className="chart-scroll">
      <svg viewBox={`0 0 ${width} ${height}`} className="neon-chart">
        <defs>
          <linearGradient id="lineShade" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="rgba(0,255,163,0.3)" />
            <stop offset="100%" stopColor="rgba(0,255,163,0.04)" />
          </linearGradient>
        </defs>
        {[300, 400, 500, 600, 700, 800, 900].map((y) => {
          const yp = height - pad - ((y - 300) / 600) * (height - pad * 2);
          return <line key={y} x1={pad} y1={yp} x2={width - pad} y2={yp} className="chart-grid-line" />;
        })}
        <path d={`${path} L ${mapped[mapped.length - 1].x} ${height - pad} L ${mapped[0].x} ${height - pad} Z`} fill="url(#lineShade)" />
        <path d={path} className="chart-main-line" />
        {mapped.map((p, i) => (
          <circle key={`${p.date}-${i}`} cx={p.x} cy={p.y} r="4.5" className="chart-point" />
        ))}
      </svg>
    </div>
  );
}

function BreakdownRadar({ breakdown }) {
  const categories = [
    ["transactionReliability", "TX Reliability"],
    ["stakingConsistency", "Staking"],
    ["loanRepayment", "Loan Repayment"],
    ["liquidityProvision", "Liquidity"],
    ["walletAge", "Wallet Age"],
    ["riskyBehavior", "Risk Score"],
  ].map(([key, label]) => {
    const raw = Number(breakdown?.[key]?.score ?? 0);
    return {
      key,
      label,
      value: key === "riskyBehavior" ? clamp(Math.abs(raw), 0, 100) : clamp(raw, 0, 100),
    };
  });

  const cx = 220;
  const cy = 220;
  const r = 160;
  const rings = [0.2, 0.4, 0.6, 0.8, 1];

  const ringPoints = (scale) =>
    categories
      .map((_, i) => {
        const angle = -Math.PI / 2 + (i * 2 * Math.PI) / categories.length;
        return `${cx + Math.cos(angle) * r * scale},${cy + Math.sin(angle) * r * scale}`;
      })
      .join(" ");

  const valuePoints = categories
    .map((cat, i) => {
      const angle = -Math.PI / 2 + (i * 2 * Math.PI) / categories.length;
      const rr = (cat.value / 100) * r;
      return `${cx + Math.cos(angle) * rr},${cy + Math.sin(angle) * rr}`;
    })
    .join(" ");

  return (
    <div className="radar-area">
      <svg viewBox="0 0 440 440" className="radar-svg">
        {rings.map((ring) => (
          <polygon key={ring} points={ringPoints(ring)} className="radar-ring" />
        ))}
        {categories.map((cat, i) => {
          const angle = -Math.PI / 2 + (i * 2 * Math.PI) / categories.length;
          const x = cx + Math.cos(angle) * r;
          const y = cy + Math.sin(angle) * r;
          return <line key={`${cat.key}-axis`} x1={cx} y1={cy} x2={x} y2={y} className="radar-axis" />;
        })}
        <polygon points={valuePoints} className="radar-value" />
      </svg>
      <div className="factor-grid">
        {categories.map((cat) => (
          <div key={cat.key} className="factor-card">
            <span>{cat.label}</span>
            <strong>{cat.value}</strong>
          </div>
        ))}
      </div>
    </div>
  );
}

function LoginPanel({
  walletInput,
  setWalletInput,
  activityInput,
  setActivityInput,
  defiInput,
  setDefiInput,
  loading,
  error,
  metamaskError,
  metamaskConnecting,
  onConnect,
  onSubmit,
}) {
  return (
    <div className="login-shell">
      <aside className="login-visual glass-panel">
        <div className="brand-row">
          <span className="brand-dot">◆</span>
          <h1>Reputation Forge</h1>
        </div>
        <h2>
          Decentralized Trust.<br />
          Forged In Real Time.
        </h2>
        <p>
          Enter your wallet, connect MetaMask, and ignite your on-chain trust profile with AI-grade reputation intelligence.
        </p>
        <div className="visual-stats">
          <div><strong>2M+</strong><span>Wallet Signals</span></div>
          <div><strong>50K+</strong><span>Score Sessions</span></div>
          <div><strong>99.9%</strong><span>Integrity Trace</span></div>
        </div>
      </aside>

      <section className="login-form glass-panel">
        <h3>Enter Forge</h3>
        <p>Connect your wallet and set profile inputs to compute your reputation score.</p>
        <button type="button" className="btn-primary" onClick={onConnect} disabled={metamaskConnecting}>
          {metamaskConnecting ? "Connecting..." : "Connect MetaMask"}
        </button>
        {metamaskError ? <p className="err">{metamaskError}</p> : null}

        <label>Wallet Address</label>
        <input value={walletInput} onChange={(e) => setWalletInput(e.target.value)} placeholder="0x..." />

        <label>Activity Score (0-100)</label>
        <input
          type="number"
          min="0"
          max="100"
          value={activityInput}
          onChange={(e) => setActivityInput(e.target.value)}
          placeholder="0"
        />

        <label>DeFi Actions (0-100)</label>
        <input
          type="number"
          min="0"
          max="100"
          value={defiInput}
          onChange={(e) => setDefiInput(e.target.value)}
          placeholder="0"
        />

        {error ? <p className="err">{error}</p> : null}

        <button type="button" className="btn-forge" onClick={onSubmit} disabled={loading}>
          {loading ? "Forging..." : "Forge Reputation"}
        </button>
      </section>
    </div>
  );
}

function App() {
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [activeTab, setActiveTab] = useState("overview");

  const [walletInput, setWalletInput] = useState("");
  const [activityInput, setActivityInput] = useState("");
  const [defiInput, setDefiInput] = useState("");

  const [activeWallet, setActiveWallet] = useState("");
  const [currentScore, setCurrentScore] = useState(null);
  const [scoreHistory, setScoreHistory] = useState([]);
  const [leaderboard, setLeaderboard] = useState([]);
  const [transactions, setTransactions] = useState([]);
  const [breakdown, setBreakdown] = useState({});
  const [auditRows, setAuditRows] = useState([]);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [metamaskError, setMetamaskError] = useState("");
  const [metamaskConnecting, setMetamaskConnecting] = useState(false);

  const [compareA, setCompareA] = useState({ wallet: "", activity: "", defi: "", score: null, breakdown: null, loading: false, error: "" });
  const [compareB, setCompareB] = useState({ wallet: "", activity: "", defi: "", score: null, breakdown: null, loading: false, error: "" });

  useEffect(() => {
    const provider = getMetaMaskProvider();
    if (!provider || !provider.request) return undefined;

    let mounted = true;

    provider
      .request({ method: "eth_accounts" })
      .then((accounts) => {
        if (!mounted) return;
        if (Array.isArray(accounts) && accounts[0]) {
          setWalletInput(accounts[0]);
          setMetamaskError("");
        }
      })
      .catch(() => {
        if (mounted) {
          setMetamaskError("");
        }
      });

    function onAccountsChanged(accounts) {
      if (!mounted) return;
      if (Array.isArray(accounts) && accounts[0]) {
        setWalletInput(accounts[0]);
        setMetamaskError("");
        return;
      }
      setWalletInput("");
      setMetamaskError("No account selected in MetaMask");
    }

    provider.on?.("accountsChanged", onAccountsChanged);

    return () => {
      mounted = false;
      provider.removeListener?.("accountsChanged", onAccountsChanged);
    };
  }, []);

  const tier = getTier(Number(currentScore || 300));

  const stats = useMemo(() => {
    if (!scoreHistory.length) {
      return {
        highestScore: "N/A",
        avgScore: "N/A",
        attempts: 0,
        firstSeen: "N/A",
        rank: "N/A",
        percentile: "N/A",
      };
    }

    const highest = Math.max(...scoreHistory.map((h) => h.score));
    const avg = Math.round(scoreHistory.reduce((s, h) => s + h.score, 0) / scoreHistory.length);
    const firstSeen = formatDate(scoreHistory[0].date);

    const ranked = [...leaderboard].sort((a, b) => Number(b.score || 0) - Number(a.score || 0));
    const idx = ranked.findIndex((r) => String(r.wallet || "").toLowerCase() === String(activeWallet || "").toLowerCase());

    return {
      highestScore: highest,
      avgScore: avg,
      attempts: scoreHistory.length,
      firstSeen,
      rank: idx >= 0 ? idx + 1 : "N/A",
      percentile: idx >= 0 && ranked.length > 1 ? Math.round((1 - idx / (ranked.length - 1)) * 100) : "N/A",
    };
  }, [scoreHistory, leaderboard, activeWallet]);

  async function hydrateWalletData(wallet, scoreFallback) {
    const [scoreRes, leaderboardRes, txRes, breakdownRes] = await Promise.allSettled([
      requestJson(`${API_BASE}/score/${wallet}`),
      requestJson(`${API_BASE}/leaderboard`),
      requestJson(`${API_BASE}/transactions/${wallet}`),
      requestJson(`${API_BASE}/breakdown/${wallet}`),
    ]);

    let nextHistory = [];
    if (scoreRes.status === "fulfilled") {
      nextHistory = normalizeScoreHistory(scoreRes.value);
    }
    if (!nextHistory.length && typeof scoreFallback === "number") {
      nextHistory = [{ score: clamp(scoreFallback, 300, 900), date: new Date().toISOString() }];
    }

    setScoreHistory(nextHistory);
    setCurrentScore(nextHistory.length ? nextHistory[nextHistory.length - 1].score : scoreFallback ?? null);

    setLeaderboard(leaderboardRes.status === "fulfilled" && Array.isArray(leaderboardRes.value) ? leaderboardRes.value : []);
    setTransactions(txRes.status === "fulfilled" && Array.isArray(txRes.value) ? txRes.value : []);
    setBreakdown(breakdownRes.status === "fulfilled" ? breakdownRes.value || {} : {});
  }

  async function handleConnectMetamask() {
    setMetamaskError("");
    const provider = getMetaMaskProvider();
    if (!provider || !provider.request) {
      setMetamaskError("MetaMask not detected");
      return;
    }

    try {
      setMetamaskConnecting(true);
      const accounts = await provider.request({ method: "eth_requestAccounts" });
      if (accounts?.[0]) {
        setWalletInput(accounts[0]);
        setMetamaskError("");
      } else {
        setMetamaskError("No account returned from MetaMask");
      }
    } catch (err) {
      if (err?.code === 4001) {
        setMetamaskError("MetaMask connection request was rejected");
      } else if (err?.code === -32002) {
        setMetamaskError("MetaMask request already pending. Open MetaMask and approve it.");
      } else {
        setMetamaskError(err?.message || "Failed to connect MetaMask");
      }
    } finally {
      setMetamaskConnecting(false);
    }
  }

  async function handleForgeScore() {
    setError("");

    const wallet = walletInput.trim();
    const activity = Number(activityInput);
    const defi = Number(defiInput);

    if (!WALLET_REGEX.test(wallet)) {
      setError("Enter a valid Ethereum wallet address");
      return;
    }
    if (Number.isNaN(activity) || activity < 0 || activity > 100) {
      setError("Activity score must be between 0 and 100");
      return;
    }
    if (Number.isNaN(defi) || defi < 0 || defi > 100) {
      setError("DeFi actions must be between 0 and 100");
      return;
    }

    setLoading(true);
    try {
      const response = await requestJson(`${API_BASE}/score`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ wallet, activityScore: activity, defiPoints: defi }),
      });

      const score = Number(response?.score || 300);
      setActiveWallet(wallet);
      setCurrentScore(score);
      setAuditRows((prev) => [
        {
          id: `AUD-${Date.now()}`,
          action: "POST /score",
          score,
          time: new Date().toISOString(),
        },
        ...prev,
      ]);

      await hydrateWalletData(wallet, score);
      setIsAuthenticated(true);
      setActiveTab("overview");
    } catch (err) {
      setError(err.message || "Score request failed");
    } finally {
      setLoading(false);
    }
  }

  async function handleCompare(which) {
    const state = which === "A" ? compareA : compareB;
    const setState = which === "A" ? setCompareA : setCompareB;
    const wallet = state.wallet.trim();
    const activity = Number(state.activity);
    const defi = Number(state.defi);

    if (!WALLET_REGEX.test(wallet)) {
      setState((prev) => ({ ...prev, error: "Invalid wallet" }));
      return;
    }
    if (Number.isNaN(activity) || activity < 0 || activity > 100 || Number.isNaN(defi) || defi < 0 || defi > 100) {
      setState((prev) => ({ ...prev, error: "Inputs must be 0-100" }));
      return;
    }

    setState((prev) => ({ ...prev, loading: true, error: "" }));
    try {
      const scoreResponse = await requestJson(`${API_BASE}/score`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ wallet, activityScore: activity, defiPoints: defi }),
      });
      const bdResponse = await requestJson(`${API_BASE}/breakdown/${wallet}`);
      setState((prev) => ({
        ...prev,
        loading: false,
        score: Number(scoreResponse?.score || 0),
        breakdown: bdResponse,
      }));

      setAuditRows((prev) => [
        {
          id: `AUD-${Date.now()}-${which}`,
          action: `COMPARE ${which}`,
          score: Number(scoreResponse?.score || 0),
          time: new Date().toISOString(),
        },
        ...prev,
      ]);
    } catch (err) {
      setState((prev) => ({ ...prev, loading: false, error: err.message || "Compare failed" }));
    }
  }

  if (!isAuthenticated) {
    return (
      <div className="app-root">
        <AnimatedNetworkBackground />
        <LoginPanel
          walletInput={walletInput}
          setWalletInput={setWalletInput}
          activityInput={activityInput}
          setActivityInput={setActivityInput}
          defiInput={defiInput}
          setDefiInput={setDefiInput}
          loading={loading}
          error={error}
          metamaskError={metamaskError}
          metamaskConnecting={metamaskConnecting}
          onConnect={handleConnectMetamask}
          onSubmit={handleForgeScore}
        />
      </div>
    );
  }

  const maxLb = Math.max(900, ...leaderboard.map((r) => Number(r?.score || 0)));

  return (
    <div className="app-root">
      <AnimatedNetworkBackground />

      <div className="dashboard-shell">
        <aside className="sidebar glass-panel">
          <div className="side-brand">
            <span>🔥</span>
            <div>
              <h2>Reputation Forge</h2>
              <p>{truncateWallet(activeWallet)}</p>
            </div>
          </div>

          <nav className="side-nav">
            {[
              ["overview", "Overview"],
              ["history", "History"],
              ["breakdown", "Breakdown"],
              ["transactions", "Transactions"],
              ["leaderboard", "Leaderboard"],
              ["compare", "Compare"],
            ].map(([key, label]) => (
              <button
                key={key}
                type="button"
                className={`nav-item ${activeTab === key ? "active" : ""}`}
                onClick={() => setActiveTab(key)}
              >
                {label}
              </button>
            ))}
          </nav>
        </aside>

        <main className="dashboard-main">
          <header className="topbar glass-panel">
            <div>
              <h1>{activeTab.charAt(0).toUpperCase() + activeTab.slice(1)} Dashboard</h1>
              <p>Powerful decentralized scoring and reputation intelligence.</p>
            </div>
            <div className="wallet-chip">Wallet: {truncateWallet(activeWallet)}</div>
          </header>

          {activeTab === "overview" && (
            <section className="panel-grid">
              <article className="glass-panel center-panel">
                <ScoreMeter score={currentScore || 300} />
                <span className={`tier-pill ${tier.key}`}>{tier.label}</span>
              </article>

              <article className="glass-panel stat-grid">
                <div><span>Highest Score</span><strong>{stats.highestScore}</strong></div>
                <div><span>Average Score</span><strong>{stats.avgScore}</strong></div>
                <div><span>Total Attempts</span><strong>{stats.attempts}</strong></div>
                <div><span>First Seen</span><strong>{stats.firstSeen}</strong></div>
                <div><span>Global Rank</span><strong>{stats.rank}</strong></div>
                <div><span>Percentile</span><strong>{stats.percentile}</strong></div>
              </article>
            </section>
          )}

          {activeTab === "history" && (
            <section className="glass-panel">
              <h2>Score History Over Time</h2>
              <HistoryLineChart points={scoreHistory} />
            </section>
          )}

          {activeTab === "breakdown" && (
            <section className="glass-panel">
              <h2>Breakdown Radar</h2>
              <BreakdownRadar breakdown={breakdown} />
            </section>
          )}

          {activeTab === "transactions" && (
            <section className="glass-panel">
              <h2>Transactions + Audit Log</h2>
              <div className="table-wrap">
                <table>
                  <thead>
                    <tr><th>Hash</th><th>Type</th><th>Value</th><th>Date</th></tr>
                  </thead>
                  <tbody>
                    {transactions.length ? (
                      transactions.map((tx, i) => (
                        <tr key={`${tx.hash}-${i}`}>
                          <td>{tx.hash}</td>
                          <td>{tx.type}</td>
                          <td>{tx.value}</td>
                          <td>{formatDate(tx.date)}</td>
                        </tr>
                      ))
                    ) : (
                      <tr><td colSpan="4">No transactions found</td></tr>
                    )}
                  </tbody>
                </table>
              </div>

              <div className="table-wrap">
                <table>
                  <thead>
                    <tr><th>ID</th><th>Action</th><th>Score</th><th>Time</th></tr>
                  </thead>
                  <tbody>
                    {auditRows.length ? (
                      auditRows.map((row) => (
                        <tr key={row.id}>
                          <td>{row.id}</td>
                          <td>{row.action}</td>
                          <td>{row.score}</td>
                          <td>{formatDate(row.time)}</td>
                        </tr>
                      ))
                    ) : (
                      <tr><td colSpan="4">No audit rows yet</td></tr>
                    )}
                  </tbody>
                </table>
              </div>
            </section>
          )}

          {activeTab === "leaderboard" && (
            <section className="glass-panel">
              <h2>Leaderboard</h2>
              <div className="table-wrap">
                <table>
                  <thead>
                    <tr><th>Rank</th><th>Wallet</th><th>Score</th><th>Strength</th></tr>
                  </thead>
                  <tbody>
                    {leaderboard.length ? (
                      leaderboard
                        .slice()
                        .sort((a, b) => Number(b.score || 0) - Number(a.score || 0))
                        .map((row, i) => {
                          const score = Number(row?.score || 0);
                          const width = clamp((score / maxLb) * 100, 0, 100);
                          const label = i === 0 ? "👑 #1" : i === 1 ? "🥈 #2" : i === 2 ? "🥉 #3" : `#${i + 1}`;
                          return (
                            <tr key={`${row.wallet}-${i}`}>
                              <td>{label}</td>
                              <td>{truncateWallet(row.wallet)}</td>
                              <td>{score}</td>
                              <td>
                                <div className="strength-bar"><div className="strength-fill" style={{ width: `${width}%` }} /></div>
                              </td>
                            </tr>
                          );
                        })
                    ) : (
                      <tr><td colSpan="4">No leaderboard rows</td></tr>
                    )}
                  </tbody>
                </table>
              </div>
            </section>
          )}

          {activeTab === "compare" && (
            <section className="compare-grid">
              {[
                ["A", compareA, setCompareA],
                ["B", compareB, setCompareB],
              ].map(([key, state, setState]) => (
                <article key={key} className="glass-panel compare-card">
                  <h2>Wallet {key}</h2>
                  <input value={state.wallet} onChange={(e) => setState((p) => ({ ...p, wallet: e.target.value }))} placeholder="Wallet address" />
                  <div className="mini-input-row">
                    <input
                      type="number"
                      min="0"
                      max="100"
                      value={state.activity}
                      onChange={(e) => setState((p) => ({ ...p, activity: e.target.value }))}
                      placeholder="Activity"
                    />
                    <input
                      type="number"
                      min="0"
                      max="100"
                      value={state.defi}
                      onChange={(e) => setState((p) => ({ ...p, defi: e.target.value }))}
                      placeholder="DeFi"
                    />
                  </div>
                  {state.error ? <p className="err">{state.error}</p> : null}
                  <button className="btn-primary" type="button" onClick={() => handleCompare(key)} disabled={state.loading}>
                    {state.loading ? "Calculating..." : `Calculate ${key}`}
                  </button>

                  {typeof state.score === "number" ? (
                    <>
                      <ScoreMeter score={state.score} size={220} />
                      <div className="mini-factors">
                        {["transactionReliability", "stakingConsistency", "loanRepayment", "liquidityProvision", "walletAge", "riskyBehavior"].map((k) => (
                          <div key={`${key}-${k}`}>
                            <span>{k}</span>
                            <strong>{Number(state.breakdown?.[k]?.score ?? 0)}</strong>
                          </div>
                        ))}
                      </div>
                    </>
                  ) : null}
                </article>
              ))}
            </section>
          )}
        </main>
      </div>
    </div>
  );
}

export default App;
