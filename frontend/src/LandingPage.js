import React from "react";
import { Link } from "react-router-dom";
import "./LandingPage.css";

const features = [
  {
    icon: "🔗",
    title: "On-Chain Analysis",
    text: "Score any Ethereum wallet using real transaction history.",
  },
  {
    icon: "📊",
    title: "Score Breakdown Radar",
    text: "Visualize TX Reliability, Staking, Liquidity, Loan Repayment & more.",
  },
  {
    icon: "🏆",
    title: "Global Leaderboard",
    text: "See where you rank among all scored wallets worldwide.",
  },
  {
    icon: "🔍",
    title: "Compare Wallets",
    text: "Side-by-side wallet comparison to spot the stronger DeFi player.",
  },
  {
    icon: "📜",
    title: "Audit Log",
    text: "Full scoring history per wallet - total transparency.",
  },
  {
    icon: "🦊",
    title: "MetaMask Connect",
    text: "One-click wallet connection to auto-fill your address.",
  },
];

export default function LandingPage() {
  return (
    <div className="landing-page">
      <div className="floating-shape shape-a" />
      <div className="floating-shape shape-b" />
      <div className="floating-shape shape-c" />
      <div className="floating-shape shape-d" />
      <div className="floating-shape shape-e" />
      <header className="landing-navbar">
        <div className="brand-wrap">
          <span className="brand-glyph">◆</span>
          <span className="brand-text">Reputation Forge</span>
        </div>
        <nav className="nav-links">
          <a href="#features">Features</a>
          <a href="#how-it-works">How It Works</a>
          <a href="#leaderboard">Leaderboard</a>
          <a href="#about">About</a>
        </nav>
        <Link to="/app" className="btn-nav-launch">
          Launch App →
        </Link>
      </header>

      <main>
        <section className="hero-section" id="about">
          <p className="hero-tag">Decentralized Credit Intelligence</p>
          <h1>
            <span>Your On-Chain Reputation,</span>
            <span className="hero-accent">Forged in the Blockchain.</span>
          </h1>
          <p className="hero-subtext">
            Analyze any wallet&apos;s credit score. Track history, compare rankings, and build DeFi
            trust - powered by real on-chain data.
          </p>
          <div className="hero-actions">
            <Link to="/app" className="btn-launch-primary">
              Launch App →
            </Link>
            <a className="btn-launch-secondary" href="#leaderboard">
              View Leaderboard
            </a>
          </div>
        </section>

        <section className="stats-bar" aria-label="platform statistics">
          <article>
            <h3>10,000+</h3>
            <p>Wallets Scored</p>
          </article>
          <article>
            <h3>Top 1%</h3>
            <p>Tracked</p>
          </article>
          <article>
            <h3>3</h3>
            <p>Score Tiers</p>
          </article>
          <article>
            <h3>Live</h3>
            <p>Real-Time Data</p>
          </article>
        </section>

        <section className="features-section" id="features">
          <p className="section-eyebrow">Why Reputation Forge</p>
          <h2>Everything for DeFi Trust &amp; Transparency</h2>
          <p className="section-subtext">
            Built for serious on-chain participants who need verifiable, data-backed reputation.
          </p>
          <div className="feature-grid">
            {features.map((feature) => (
              <article key={feature.title} className="feature-card">
                <span className="feature-icon">{feature.icon}</span>
                <h3>{feature.title}</h3>
                <p>{feature.text}</p>
              </article>
            ))}
          </div>
        </section>

        <section className="steps-section" id="how-it-works">
          <p className="section-eyebrow">How It Works</p>
          <h2>Three Steps to Your Reputation Score</h2>
          <div className="step-line">
            <article>
              <div className="step-index">1</div>
              <h3>Enter or Connect Wallet</h3>
              <p>Paste any Ethereum address or connect MetaMask with one click.</p>
            </article>
            <article>
              <div className="step-index">2</div>
              <h3>We Analyze On-Chain Data</h3>
              <p>Our engine processes transactions, staking, liquidity, and more in real time.</p>
            </article>
            <article>
              <div className="step-index">3</div>
              <h3>Get Your Score</h3>
              <p>Receive a 0-1000 reputation score, tier, radar breakdown, and global rank.</p>
            </article>
          </div>
        </section>

        <section className="cta-banner" id="leaderboard">
          <h2>Ready to forge your reputation?</h2>
          <p>Join thousands of DeFi users who trust Reputation Forge for on-chain credit intelligence.</p>
          <Link to="/app" className="btn-launch-primary">
            Get Your Score →
          </Link>
        </section>
      </main>

      <footer className="site-footer">
        <div className="brand-wrap">
          <span className="brand-glyph">◆</span>
          <span className="brand-text">Reputation Forge</span>
        </div>
        <p>© 2026 Reputation Forge</p>
        <div className="footer-links">
          <a href="/privacy">Privacy</a>
          <a href="/terms">Terms</a>
          <a href="/contact">Contact</a>
        </div>
      </footer>
    </div>
  );
}
