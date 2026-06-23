# BriefScope

BriefScope is a fullstack Next.js MVP for topic-based news intelligence. It gathers public news from multiple free sources, ranks the strongest results for a topic and date range, then uses Groq to produce a concise briefing with source links.

## Features

- Topic and date-range search
- Free source connectors: GDELT, Google News RSS, Hacker News, and Reddit
- Private server-side Groq API integration
- AI summary, key points, timeline, and ranked source links
- Swiss-inspired black and white interface with orange and green accents
- Vercel-ready Next.js app

## Local Setup

Install dependencies:

```bash
npm install
```

If PowerShell blocks `npm`, use:

```bash
npm.cmd install
```

Create `.env.local`:

```bash
GROQ_API_KEY=your_groq_api_key_here
GROQ_MODEL=llama-3.1-8b-instant
```

Run the app:

```bash
npm run dev
```

Then open `http://localhost:3000`.

## Deploy To Vercel

1. Push this folder to GitHub.
2. Import the repository in Vercel.
3. Add these environment variables in Vercel Project Settings:

```bash
GROQ_API_KEY=your_groq_api_key_here
GROQ_MODEL=llama-3.1-8b-instant
```

4. Deploy.

Vercel will run `npm install` and `npm run build` automatically.

## Why Not GitHub Pages?

GitHub Pages only hosts static files. BriefScope uses a private Groq API key, so the app needs a server route to keep that key hidden. Vercel is the better fit for this version.
