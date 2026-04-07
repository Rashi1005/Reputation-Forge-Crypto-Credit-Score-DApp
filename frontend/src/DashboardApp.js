import React, { useEffect, useRef, useState } from "react";
import "./App.css";
import Modal from "./Modal";
import RadialScoreGauge from "./RadialScoreGauge";
import BreakdownCard from "./BreakdownCard";
import HistoricalChart from "./HistoricalChart";

export default function DashboardApp() {
  const [currentPage, setCurrentPage] = useState("form");
  const [wallet, setWallet] = useState("");
  const [connectedWallet, setConnectedWallet] = useState(null);
  const [activity, setActivity] = useState("");
  const [defi, setDefi] = useState("");
  const [score, setScore] = useState(null);
  const [animatedScore, setAnimatedScore] = useState(0);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [leaderboard, setLeaderboard] = useState([]);
  const [scoreBreakdown, setScoreBreakdown] = useState(null);
  const [historicalData, setHistoricalData] = useState([]);
  const [walletStats, setWalletStats] = useState(null);
  const [rankInfo, setRankInfo] = useState(null);
  const [transactions, setTransactions] = useState([]);
  const [onChainMetrics, setOnChainMetrics] = useState({
    totalTransactions: 0,
    stakingDays: 0,
    defiRepayments: 0,
  });
  const [showModal, setShowModal] = useState({ title: "", message: "" });
  const [showTxHistory, setShowTxHistory] = useState(false);
  const animationRef = useRef(null);

  async function connectWallet() {
    if (window.ethereum) {
      try {
        const accounts = await window.ethereum.request({ method: "eth_requestAccounts" });
        setConnectedWallet(accounts[0]);
        setWallet(accounts[0]);
        setError("");
      } catch {
        setError("Wallet connection rejected.");
      }
    } else {
      setShowModal({
        title: "MetaMask not detected",
        message: "Please install MetaMask to use this app.",
      });
    }
  }

  function closeModal() {
    setShowModal({ title: "", message: "" });
  }

  async function fetchLeaderboard() {
    try {
      const resp = await fetch("http://localhost:5000/leaderboard");
      setLeaderboard(await resp.json());
    } catch {}
  }

  function generateMockHistoricalScores() {
    const points = 12;
    let baseScore = 50 + Math.floor(Math.random() * 30);
    const history = [];
    for (let i = 0; i < points; i += 1) {
      baseScore += Math.floor(Math.random() * 21) - 10;
      baseScore = Math.max(0, Math.min(100, baseScore));
      const date = new Date();
      date.setMonth(date.getMonth() - (points - 1 - i));
      history.push({
        name: `${date.toLocaleString("default", { month: "short" })} ${date
          .getFullYear()
          .toString()
          .slice(-2)}`,
        score: baseScore,
      });
    }
    return history;
  }

  function mapTrendToChartData(trendRows) {
    if (!Array.isArray(trendRows) || trendRows.length === 0) return [];
    return trendRows.map((row) => ({
      name: row.month,
      score: Math.round(Number(row.avgScore ?? row.avg_score ?? 0)),
    }));
  }

  function getDaysSince(dateValue) {
    if (!dateValue) return 0;
    const parsed = new Date(dateValue);
    if (Number.isNaN(parsed.getTime())) return 0;
    const diffMs = Date.now() - parsed.getTime();
    return Math.max(0, Math.floor(diffMs / (1000 * 60 * 60 * 24)));
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");
    setScore(null);
    setAnimatedScore(0);
    setTransactions([]);
    setScoreBreakdown(null);
    setHistoricalData([]);
    setWalletStats(null);
    setRankInfo(null);
    setShowTxHistory(false);

    if (!/^0x[a-fA-F0-9]{40}$/.test(wallet)) {
      setError("Please enter a valid Ethereum wallet address (0x...)");
      return;
    }

    setLoading(true);
    try {
      const resp = await fetch("http://localhost:5000/score", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          wallet,
          activityScore: Number(activity),
          defiPoints: Number(defi),
        }),
      });
      const data = await resp.json();
      if (!resp.ok) {
        setError(data.error || "Something went wrong");
        setLoading(false);
        return;
      }
      setScore(data.score);

      const [breakdownResp, txResp, statsResp, rankResp, trendResp] = await Promise.all([
        fetch(`http://localhost:5000/breakdown/${wallet}`),
        fetch(`http://localhost:5000/transactions/${wallet}`),
        fetch(`http://localhost:5000/stats/${wallet}`),
        fetch(`http://localhost:5000/rank/${wallet}`),
        fetch(`http://localhost:5000/trend/${wallet}`),
      ]);

      const breakdownData = await breakdownResp.json();
      const txData = await txResp.json();
      setScoreBreakdown(breakdownData);
      setTransactions(txData);

      let stakingDays = 0;

      if (statsResp.ok) {
        const statsData = await statsResp.json();
        setWalletStats(statsData);
        stakingDays = getDaysSince(statsData.firstSeenDate);
      }

      setOnChainMetrics({
        totalTransactions: txData.length,
        stakingDays,
        defiRepayments: txData.filter((tx) => tx.type === "defi-repayment").length,
      });

      if (rankResp.ok) {
        setRankInfo(await rankResp.json());
      }

      if (trendResp.ok) {
        const trendRows = await trendResp.json();
        const chartData = mapTrendToChartData(trendRows);
        setHistoricalData(chartData.length > 0 ? chartData : generateMockHistoricalScores());
      } else {
        setHistoricalData(generateMockHistoricalScores());
      }

      fetchLeaderboard();
      setCurrentPage("dashboard");
    } catch (err) {
      setError("Could not connect to backend.");
    }
    setLoading(false);
  }

  useEffect(() => {
    if (score !== null) {
      let current = 0;
      const step = Math.max(1, Math.floor(score / 30));
      clearInterval(animationRef.current);
      animationRef.current = setInterval(() => {
        current += step;
        if (current >= score) {
          setAnimatedScore(score);
          clearInterval(animationRef.current);
        } else {
          setAnimatedScore(current);
        }
      }, 25);
      return () => clearInterval(animationRef.current);
    }
    return undefined;
  }, [score]);

  function handleGoBack() {
    setCurrentPage("form");
    setWallet("");
    setActivity("");
    setDefi("");
    setScore(null);
  }

  return (
    <div className="dashboard-root">
      <div className="credit-main">
        {currentPage === "form" && (
          <div className="form-page">
            <img src="/logo.svg" alt="Logo" className="brand-logo" />
            <h2 className="app-heading">Reputation Forge</h2>
            <p className="subtitle">Enter your wallet & stats to get your credit score</p>
            {!connectedWallet ? (
              <button className="btn-connect" onClick={connectWallet}>Connect MetaMask</button>
            ) : (
              <div className="connected-wallet">Connected: {connectedWallet}</div>
            )}
            <form onSubmit={handleSubmit}>
              <label>Ethereum Wallet Address</label>
              <input
                className="input-fancy"
                value={wallet}
                onChange={(e) => setWallet(e.target.value.slice(0, 42))}
                maxLength={42}
                required
              />
              <div
                style={{
                  fontSize: "0.97em",
                  color:
                    wallet.length === 42
                      ? "#20c991"
                      : wallet.length === 0
                      ? "#7b8196"
                      : wallet.length < 42
                      ? "#d49224"
                      : "#ee3e3e",
                  marginTop: "-6px",
                  marginBottom: "8px",
                  fontWeight: 500,
                }}
              >
                {wallet.length === 0
                  ? "Required: Enter a 42-character address starting with 0x"
                  : wallet.length < 42
                  ? `Address is too short (${wallet.length}/42)`
                  : wallet.length > 42
                  ? `Address is too long (${wallet.length}/42)`
                  : "✔ Address length correct"}
              </div>
              <label>DeFi Actions (last 30 days)</label>
              <input
                className="input-fancy"
                type="number"
                value={defi}
                onChange={(e) => setDefi(e.target.value)}
                required
              />
              <label>Activity Score (0-100)</label>
              <input
                className="input-fancy"
                type="number"
                value={activity}
                onChange={(e) => setActivity(e.target.value)}
                required
              />
              <button className="btn-score" type="submit" disabled={loading}>
                {loading ? "Calculating..." : "Get Crypto Credit Score"}
              </button>
            </form>
            {error && <div className="error-message">{error}</div>}
          </div>
        )}

        {currentPage === "dashboard" && (
          <div className="dashboard-page">
            <button className="btn-back" onClick={handleGoBack}>
              <span style={{ fontSize: "1.3em" }}>←</span> Back
            </button>
            <div className="radial-gauge">
              <RadialScoreGauge score={animatedScore} />
            </div>
            <h2 className="score-title">🏆 Reputation Score: {animatedScore}</h2>
            <div className="metrics-bar">
              <div>Total TXs: {onChainMetrics.totalTransactions}</div>
              <div>Staking: {onChainMetrics.stakingDays} days</div>
              <div>DeFi Repayments: {onChainMetrics.defiRepayments}</div>
            </div>

            {(walletStats || rankInfo) && (
              <div className="metrics-bar" style={{ marginTop: 12 }}>
                {walletStats && (
                  <>
                    <div>Highest: {walletStats.highestScoreEver}</div>
                    <div>Average: {Math.round(walletStats.averageScore)}</div>
                    <div>Attempts: {walletStats.totalAttempts}</div>
                  </>
                )}
                {rankInfo && (
                  <>
                    <div>Global Rank: #{rankInfo.rank}</div>
                    <div>Percentile: {rankInfo.percentile}%</div>
                  </>
                )}
              </div>
            )}

            <h3>Breakdown</h3>
            <div className="metric-cards">
              {scoreBreakdown &&
                Object.entries(scoreBreakdown).map(([key, item]) => (
                  <BreakdownCard
                    key={key}
                    icon={item.icon}
                    title={item.name}
                    score={item.score}
                    details={item.details}
                    color={item.color}
                  />
                ))}
            </div>
            <h3>Credit Score History</h3>
            <HistoricalChart data={historicalData} />

            <h3>Transaction History</h3>
            {!showTxHistory ? (
              <button
                className="btn-score"
                style={{ margin: "14px auto", display: "block" }}
                onClick={() => setShowTxHistory(true)}
              >
                Show Transaction History
              </button>
            ) : (
              <div className="tx-table-container" style={{ marginBottom: 22 }}>
                <table className="tx-table">
                  <thead>
                    <tr>
                      <th>Tx Hash</th>
                      <th>From</th>
                      <th>To</th>
                      <th>Value (ETH)</th>
                      <th>Date</th>
                      <th>Type</th>
                    </tr>
                  </thead>
                  <tbody>
                    {transactions.map((tx, idx) => (
                      <tr key={tx.hash + idx}>
                        <td>{tx.hash}</td>
                        <td>{tx.from}</td>
                        <td>{tx.to}</td>
                        <td>{tx.value}</td>
                        <td>{tx.date}</td>
                        <td>{tx.type}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                <button
                  className="btn-score"
                  style={{ margin: "18px auto 0 auto", display: "block", background: "#f5c743" }}
                  onClick={() => setShowTxHistory(false)}
                >
                  Hide Transaction History
                </button>
              </div>
            )}

            {leaderboard.length > 0 && (
              <section className="leaderboard-box">
                <h3>Top Reputation Scores</h3>
                <ol>
                  {leaderboard.map(({ wallet: listedWallet, score: listedScore }) => (
                    <li key={listedWallet}>
                      <code>
                        {listedWallet.slice(0, 6)}...{listedWallet.slice(-4)}
                      </code>{" "}
                      - {listedScore}
                    </li>
                  ))}
                </ol>
              </section>
            )}
          </div>
        )}

        <Modal title={showModal.title} message={showModal.message} onClose={closeModal} />
      </div>
    </div>
  );
}
