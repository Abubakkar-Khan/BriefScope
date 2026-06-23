export async function createBrief({ topic, from, to, env = process.env }) {
  const cleanTopic = cleanText(topic || "");

  if (!cleanTopic || cleanTopic.length < 2) {
    return { status: 400, body: { error: "Enter a topic with at least two characters." } };
  }

  if (!isDate(from) || !isDate(to)) {
    return { status: 400, body: { error: "Choose a valid start and end date." } };
  }

  if (new Date(from) > new Date(to)) {
    return { status: 400, body: { error: "The start date must be before the end date." } };
  }

  const articles = await collectArticles(cleanTopic, from, to);
  const ranked = rankArticles(articles, cleanTopic).slice(0, 18);
  const summary = await summarizeWithGroq(cleanTopic, from, to, ranked, env);

  return {
    status: 200,
    body: {
      topic: cleanTopic,
      from,
      to,
      generatedAt: new Date().toISOString(),
      sourceCount: ranked.length,
      aiProvider: env.GROQ_API_KEY ? "Groq" : "Local fallback",
      ...summary,
      articles: ranked
    }
  };
}

async function collectArticles(topic, from, to) {
  const providers = [
    fetchGdelt(topic, from, to),
    fetchGoogleNews(topic, from, to),
    fetchHackerNews(topic, from, to),
    fetchReddit(topic, from, to)
  ];

  const settled = await Promise.allSettled(providers);
  const articles = settled.flatMap((result) => result.status === "fulfilled" ? result.value : []);
  return dedupeArticles(articles).filter((article) => article.title && article.url);
}

async function fetchGdelt(topic, from, to) {
  const params = new URLSearchParams({
    query: topic,
    mode: "ArtList",
    format: "json",
    maxrecords: "50",
    sort: "HybridRel",
    startdatetime: `${from.replaceAll("-", "")}000000`,
    enddatetime: `${to.replaceAll("-", "")}235959`
  });

  const data = await getJson(`https://api.gdeltproject.org/api/v2/doc/doc?${params}`);
  return (data.articles || []).map((item) => ({
    title: cleanText(item.title),
    url: item.url,
    source: cleanText(item.domain || "GDELT"),
    publishedAt: gdeltDate(item.seendate),
    snippet: cleanText(item.title),
    provider: "GDELT"
  }));
}

async function fetchGoogleNews(topic, from, to) {
  const query = `${topic} after:${from} before:${addOneDay(to)}`;
  const params = new URLSearchParams({
    q: query,
    hl: "en-US",
    gl: "US",
    ceid: "US:en"
  });

  const xml = await getText(`https://news.google.com/rss/search?${params}`);
  return parseRss(xml).map((item) => ({
    title: cleanText(stripGoogleSource(item.title)),
    url: item.link,
    source: cleanText(item.source || sourceFromGoogleTitle(item.title) || "Google News"),
    publishedAt: item.pubDate ? new Date(item.pubDate).toISOString() : null,
    snippet: cleanText(item.description),
    provider: "Google News"
  }));
}

async function fetchHackerNews(topic, from, to) {
  const fromUnix = Math.floor(new Date(`${from}T00:00:00Z`).getTime() / 1000);
  const toUnix = Math.floor(new Date(`${to}T23:59:59Z`).getTime() / 1000);
  const params = new URLSearchParams({
    query: topic,
    tags: "story",
    numericFilters: `created_at_i>=${fromUnix},created_at_i<=${toUnix}`
  });

  const data = await getJson(`https://hn.algolia.com/api/v1/search_by_date?${params}`);
  return (data.hits || []).map((item) => ({
    title: cleanText(item.title || item.story_title),
    url: item.url || `https://news.ycombinator.com/item?id=${item.objectID}`,
    source: item.url ? domainFromUrl(item.url) : "Hacker News",
    publishedAt: item.created_at || null,
    snippet: cleanText(`${item.points || 0} points and ${item.num_comments || 0} comments`),
    provider: "Hacker News"
  }));
}

async function fetchReddit(topic, from, to) {
  const params = new URLSearchParams({
    q: topic,
    sort: "relevance",
    t: "month",
    limit: "25",
    type: "link"
  });

  const data = await getJson(`https://www.reddit.com/search.json?${params}`, {
    headers: { "User-Agent": "BriefScope MVP" }
  });
  const start = new Date(`${from}T00:00:00Z`).getTime();
  const end = new Date(`${to}T23:59:59Z`).getTime();

  return ((data.data && data.data.children) || [])
    .map((child) => child.data)
    .filter((item) => {
      const created = Number(item.created_utc || 0) * 1000;
      return created >= start && created <= end && !item.is_self;
    })
    .map((item) => ({
      title: cleanText(item.title),
      url: item.url || `https://reddit.com${item.permalink}`,
      source: item.domain || `r/${item.subreddit}`,
      publishedAt: new Date(Number(item.created_utc) * 1000).toISOString(),
      snippet: cleanText(`${item.score || 0} upvotes in r/${item.subreddit}`),
      provider: "Reddit"
    }));
}

async function summarizeWithGroq(topic, from, to, articles, env) {
  if (!articles.length) {
    return {
      headline: `No strong results found for "${topic}"`,
      summary: "Try widening the date range or using a broader topic.",
      keyPoints: [],
      timeline: []
    };
  }

  if (!env.GROQ_API_KEY) {
    return fallbackSummary(topic, articles);
  }

  const articleText = articles.map((article, index) => {
    return `${index + 1}. ${article.title}
Source: ${article.source}
Date: ${formatDate(article.publishedAt)}
Provider: ${article.provider}
URL: ${article.url}`;
  }).join("\n\n");

  const prompt = `Create a concise news intelligence brief about "${topic}" from ${from} to ${to}.

Use only the source list below. Return strict JSON with this shape:
{
  "headline": "one sharp title",
  "summary": "2-4 paragraphs explaining what happened and why it matters",
  "keyPoints": ["5 concise bullets maximum"],
  "timeline": [{"date":"YYYY-MM-DD or Unknown","event":"short event"}]
}

Sources:
${articleText}`;

  const response = await fetch("https://api.groq.com/openai/v1/chat/completions", {
    method: "POST",
    headers: {
      "Authorization": `Bearer ${env.GROQ_API_KEY}`,
      "Content-Type": "application/json"
    },
    body: JSON.stringify({
      model: env.GROQ_MODEL || "llama-3.1-8b-instant",
      messages: [
        { role: "system", content: "You are a careful news analyst. Do not invent facts. Return only valid JSON." },
        { role: "user", content: prompt }
      ],
      temperature: 0.2,
      response_format: { type: "json_object" }
    })
  });

  if (!response.ok) {
    return fallbackSummary(topic, articles);
  }

  const data = await response.json();
  const content = data.choices?.[0]?.message?.content || "{}";
  try {
    const parsed = JSON.parse(content);
    return normalizeSummary(parsed, topic, articles);
  } catch {
    return fallbackSummary(topic, articles);
  }
}

function fallbackSummary(topic, articles) {
  const top = articles.slice(0, 6);
  return {
    headline: `Top developments on ${topic}`,
    summary: `BriefScope found ${articles.length} relevant items. Add a GROQ_API_KEY in your hosting environment to generate a richer AI summary. The strongest signals come from ${top.map((item) => item.source).filter(Boolean).slice(0, 4).join(", ")}.`,
    keyPoints: top.slice(0, 5).map((item) => item.title),
    timeline: top.map((item) => ({
      date: item.publishedAt ? item.publishedAt.slice(0, 10) : "Unknown",
      event: item.title
    }))
  };
}

function normalizeSummary(summary, topic, articles) {
  return {
    headline: cleanText(summary.headline || `Brief on ${topic}`),
    summary: cleanText(summary.summary || fallbackSummary(topic, articles).summary),
    keyPoints: Array.isArray(summary.keyPoints) ? summary.keyPoints.map(cleanText).filter(Boolean).slice(0, 5) : [],
    timeline: Array.isArray(summary.timeline)
      ? summary.timeline.map((item) => ({
        date: cleanText(item.date || "Unknown"),
        event: cleanText(item.event || "")
      })).filter((item) => item.event).slice(0, 8)
      : []
  };
}

function rankArticles(articles, topic) {
  const words = topic.toLowerCase().split(/\s+/).filter(Boolean);
  return articles
    .map((article) => {
      const text = `${article.title} ${article.snippet} ${article.source}`.toLowerCase();
      const relevance = words.reduce((score, word) => score + (text.includes(word) ? 3 : 0), 0);
      const recency = article.publishedAt ? new Date(article.publishedAt).getTime() / 1e12 : 0;
      const providerBoost = article.provider === "GDELT" ? 2 : article.provider === "Google News" ? 1.5 : 1;
      return { ...article, score: Number((relevance + recency + providerBoost).toFixed(2)) };
    })
    .sort((a, b) => b.score - a.score);
}

function dedupeArticles(articles) {
  const seen = new Set();
  return articles.filter((article) => {
    const key = normalizeUrl(article.url) || article.title.toLowerCase();
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

async function getJson(url, options = {}) {
  const response = await fetch(url, options);
  if (!response.ok) throw new Error(`Request failed: ${response.status} ${url}`);
  return response.json();
}

async function getText(url, options = {}) {
  const response = await fetch(url, options);
  if (!response.ok) throw new Error(`Request failed: ${response.status} ${url}`);
  return response.text();
}

function parseRss(xml) {
  const itemMatches = xml.match(/<item>[\s\S]*?<\/item>/g) || [];
  return itemMatches.map((item) => ({
    title: decodeXml(readTag(item, "title")),
    link: decodeXml(readTag(item, "link")),
    pubDate: decodeXml(readTag(item, "pubDate")),
    source: decodeXml(readTag(item, "source")),
    description: decodeXml(stripTags(readTag(item, "description")))
  }));
}

function readTag(text, tag) {
  const match = text.match(new RegExp(`<${tag}(?: [^>]*)?>([\\s\\S]*?)<\\/${tag}>`, "i"));
  return match ? match[1].replace(/^<!\[CDATA\[/, "").replace(/\]\]>$/, "") : "";
}

function stripTags(value) {
  return value.replace(/<[^>]*>/g, " ");
}

function decodeXml(value = "") {
  return value
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, "\"")
    .replace(/&#39;/g, "'")
    .replace(/&apos;/g, "'");
}

function stripGoogleSource(title) {
  return title.replace(/\s+-\s+[^-]+$/, "");
}

function sourceFromGoogleTitle(title) {
  const match = title.match(/\s+-\s+([^-]+)$/);
  return match ? match[1] : "";
}

function gdeltDate(value) {
  if (!value) return null;
  const clean = value.replace(/\D/g, "");
  if (clean.length < 8) return null;
  return `${clean.slice(0, 4)}-${clean.slice(4, 6)}-${clean.slice(6, 8)}T00:00:00.000Z`;
}

function addOneDay(date) {
  const next = new Date(`${date}T00:00:00Z`);
  next.setUTCDate(next.getUTCDate() + 1);
  return next.toISOString().slice(0, 10);
}

function cleanText(value = "") {
  return String(value).replace(/\s+/g, " ").trim();
}

function isDate(value) {
  return /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(new Date(value).getTime());
}

function domainFromUrl(url) {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return "Unknown source";
  }
}

function normalizeUrl(url) {
  try {
    const parsed = new URL(url);
    parsed.hash = "";
    ["utm_source", "utm_medium", "utm_campaign", "utm_term", "utm_content"].forEach((key) => parsed.searchParams.delete(key));
    return parsed.toString();
  } catch {
    return url;
  }
}

function formatDate(value) {
  return value ? value.slice(0, 10) : "Unknown";
}
