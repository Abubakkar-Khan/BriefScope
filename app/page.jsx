"use client";

import { useMemo, useState } from "react";

const sampleTopics = ["semiconductor supply chain", "climate tech funding", "Pakistan economy"];
const sourceNames = ["Global News", "Market Coverage", "Tech Signals", "Public Discussion"];

function toDateInput(date) {
  return date.toISOString().slice(0, 10);
}

function dateDefaults() {
  const today = new Date();
  const weekAgo = new Date();
  weekAgo.setDate(today.getDate() - 7);
  return {
    from: toDateInput(weekAgo),
    to: toDateInput(today)
  };
}

function formatDate(value) {
  return value ? value.slice(0, 10) : "Unknown date";
}

function uniqueProviders(articles = []) {
  return new Set(articles.map((article) => article.provider).filter(Boolean)).size;
}

function latestDate(articles = []) {
  const dates = articles.map((article) => article.publishedAt).filter(Boolean).sort().reverse();
  return dates[0] ? formatDate(dates[0]) : "Live";
}

function displayEngine(provider) {
  return provider ? "Active" : "Ready";
}

export default function Home() {
  const defaults = useMemo(() => dateDefaults(), []);
  const [topic, setTopic] = useState("");
  const [from, setFrom] = useState(defaults.from);
  const [to, setTo] = useState(defaults.to);
  const [brief, setBrief] = useState(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function submitBrief(event) {
    event.preventDefault();
    setLoading(true);
    setError("");

    try {
      const params = new URLSearchParams({ topic: topic.trim(), from, to });
      const response = await fetch(`/api/brief?${params}`);
      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Could not generate this brief.");
      }

      setBrief(data);
    } catch (requestError) {
      setBrief(null);
      setError(requestError.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="shell">
      <header className="masthead">
        <a className="brand" href="/" aria-label="BriefScope home">
          <span className="brand-mark" />
          <span>BriefScope</span>
        </a>
        <nav className="top-nav" aria-label="Primary">
          <a href="#briefing">Briefing</a>
          <a href="#sources">Sources</a>
        </nav>
        <div className="status-pill">{loading ? "Scanning" : displayEngine(brief?.aiProvider)}</div>
      </header>

      <section className="hero" id="briefing" aria-labelledby="pageTitle">
        <div className="hero-copy">
          <p className="eyebrow">Research briefing platform</p>
          <h1 id="pageTitle">Market-moving news, organized into a clear brief.</h1>
          <p className="hero-text">
            BriefScope scans open news signals, ranks the strongest developments, and turns them into a concise briefing with direct source links for teams that need context fast.
          </p>

          <div className="hero-metrics" aria-label="BriefScope coverage metrics">
            <div>
              <span>4</span>
              <p>Public feeds</p>
            </div>
            <div>
              <span>18</span>
              <p>Ranked sources</p>
            </div>
            <div>
              <span>24/7</span>
              <p>Source scanning</p>
            </div>
          </div>
        </div>

        <form className="brief-form" onSubmit={submitBrief}>
          <div className="form-head">
            <span>Generate brief</span>
            <strong>{loading ? "Live scan" : "On demand"}</strong>
          </div>

          <label className="topic-field">
            <span>Topic</span>
            <input
              value={topic}
              onChange={(event) => setTopic(event.target.value)}
              type="search"
              placeholder="e.g. Nvidia, COP climate talks, Pakistan economy"
              autoComplete="off"
              required
            />
          </label>

          <div className="sample-row" aria-label="Example topics">
            {sampleTopics.map((sample) => (
              <button key={sample} type="button" onClick={() => setTopic(sample)}>
                {sample}
              </button>
            ))}
          </div>

          <div className="date-grid">
            <label>
              <span>From</span>
              <input value={from} onChange={(event) => setFrom(event.target.value)} type="date" required />
            </label>
            <label>
              <span>To</span>
              <input value={to} onChange={(event) => setTo(event.target.value)} type="date" required />
            </label>
          </div>

          <button className="submit-button" type="submit" disabled={loading}>
            <span>{loading ? "Building Brief" : "Generate Brief"}</span>
            <span aria-hidden="true">-&gt;</span>
          </button>
        </form>
      </section>

      <section className="signal-stage" aria-label="Live intelligence preview">
        <div className="signal-map">
          <div className="map-head">
            <span>Signal density</span>
            <strong>Market pulse</strong>
          </div>
          <div className="pulse-grid" aria-hidden="true">
            {Array.from({ length: 48 }).map((_, index) => (
              <span key={index} className={`pulse-cell cell-${index % 7}`} />
            ))}
          </div>
        </div>
        <div className="terminal-panel">
          <div className="terminal-row active">
            <span>01</span>
            <p>Collect public headlines across global news and specialist feeds.</p>
          </div>
          <div className="terminal-row">
            <span>02</span>
            <p>Rank stories by relevance, recency, and source diversity.</p>
          </div>
          <div className="terminal-row">
            <span>03</span>
            <p>Produce a cited summary, timeline, and decision-ready key points.</p>
          </div>
        </div>
      </section>

      <section className="source-strip" id="sources" aria-label="Connected public sources">
        {sourceNames.map((source) => (
          <div key={source}>
            <span>{source}</span>
            <p>Connected</p>
          </div>
        ))}
      </section>

      {error ? (
        <section className="empty-state error">
          <span className="index-number">!</span>
          <p>{error}</p>
        </section>
      ) : null}

      {brief ? (
        <section className="output" aria-live="polite">
          <div className="brief-stats">
            <div>
              <span>{brief.sourceCount}</span>
              <p>Sources reviewed</p>
            </div>
            <div>
              <span>{uniqueProviders(brief.articles)}</span>
              <p>Feed types</p>
            </div>
            <div>
              <span>{latestDate(brief.articles)}</span>
              <p>Latest signal</p>
            </div>
            <div>
              <span>{displayEngine(brief.aiProvider)}</span>
              <p>Briefing mode</p>
            </div>
          </div>

          <div className="summary-panel">
            <div className="panel-heading">
              <p className="eyebrow">Brief</p>
              <span>{brief.from} to {brief.to}</span>
            </div>
            <h2>{brief.headline}</h2>
            <p>{brief.summary}</p>
          </div>

          <div className="insight-grid">
            <section className="insight-block">
              <h3>Key Points</h3>
              <ul>
                {(brief.keyPoints || []).map((point) => <li key={point}>{point}</li>)}
              </ul>
            </section>
            <section className="insight-block">
              <h3>Timeline</h3>
              <ol>
                {(brief.timeline || []).map((item) => (
                  <li key={`${item.date}-${item.event}`}>
                    <strong>{item.date}</strong> {item.event}
                  </li>
                ))}
              </ol>
            </section>
          </div>

          <section className="sources-block">
            <div className="section-heading">
              <h3>Top Sources</h3>
              <span>{brief.sourceCount} sources</span>
            </div>
            <div className="source-list">
              {(brief.articles || []).map((article) => (
                <a className="source-card" href={article.url} target="_blank" rel="noreferrer" key={article.url}>
                  <p className="source-title">{article.title}</p>
                  <div className="source-meta">
                    <span className="tag">{article.source || "Source"}</span>
                    <span className="tag">{article.provider || "Feed"}</span>
                    <span>{formatDate(article.publishedAt)}</span>
                  </div>
                </a>
              ))}
            </div>
          </section>
        </section>
      ) : null}

      {!brief && !error ? (
        <section className="empty-state" id="investors">
          <span className="index-number">01</span>
          <p>Designed for market monitoring, research notes, diligence calls, and fast updates when a topic starts moving.</p>
        </section>
      ) : null}
    </main>
  );
}
