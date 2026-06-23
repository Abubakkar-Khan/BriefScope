# BriefScope

BriefScope is a fullstack Next.js MVP for AI-powered news briefings. Enter a topic and a date range, and BriefScope scans multiple free public news sources, ranks the strongest stories, summarizes what happened, and returns the original source links.

The app is built for fast research workflows: market monitoring, investor updates, diligence notes, trend tracking, and quick context gathering.

## Table Of Contents

- [Features](#features)
- [APIs Used](#apis-used)
- [How It Works](#how-it-works)
- [Tech Stack](#tech-stack)
- [Project Structure](#project-structure)
- [Local Setup](#local-setup)
- [Environment Variables](#environment-variables)
- [Deploy To Vercel](#deploy-to-vercel)
- [Why Not GitHub Pages](#why-not-github-pages)
- [Notes And Limits](#notes-and-limits)

## Features

- Topic-based news search
- Date-range filtering
- Multiple free public source connectors
- Server-side AI summary generation
- Ranked top stories with source links
- Key points and timeline output
- Premium responsive UI
- Vercel-ready fullstack architecture

## APIs Used

BriefScope uses a mix of public/free news feeds and a private AI API.

| API / Source | Purpose | Authentication |
| --- | --- | --- |
| GDELT 2.1 Doc API | Finds global news articles by topic and date range | No API key |
| Google News RSS | Finds mainstream news results through RSS search | No API key |
| Hacker News Algolia API | Finds technology and startup-related stories | No API key |
| Reddit JSON Search | Finds public discussion links related to a topic | No API key |
| Groq Chat Completions API | Generates the AI brief, key points, and timeline | Requires API key |

The Groq key is only used on the server through the Next.js API route. It is not exposed to the browser.

## How It Works

1. The user enters a topic and selects a start and end date.
2. The frontend calls `/api/brief` with the topic and date range.
3. The server queries multiple public sources in parallel:
   - GDELT
   - Google News RSS
   - Hacker News
   - Reddit
4. The server deduplicates articles by URL.
5. Articles are ranked by relevance, recency, and source type.
6. The top results are passed to the AI model with strict instructions to use only the collected sources.
7. The API returns:
   - Headline
   - Summary
   - Key points
   - Timeline
   - Ranked source links
8. The frontend renders the brief and source dashboard.

## Tech Stack

- Next.js App Router
- React
- JavaScript
- CSS
- Node.js server runtime
- Groq API
- Public news APIs and RSS feeds

## Project Structure

```text
BriefScope/
|-- app/
|   |-- api/
|   |   `-- brief/
|   |       `-- route.js     # Server API route
|   |-- globals.css          # Main UI styling
|   |-- layout.jsx           # App metadata and layout
|   `-- page.jsx             # Main frontend page
|-- lib/
|   `-- brief.js             # News fetching, ranking, and AI summary logic
|-- .env.example             # Example environment variables
|-- .gitignore
|-- next.config.mjs
|-- package.json
|-- package-lock.json
`-- README.md
```

## Local Setup

Install dependencies:

```bash
npm install
```

On Windows PowerShell, if `npm` is blocked by script policy, use:

```bash
npm.cmd install
```

Create a local environment file:

```bash
cp .env.example .env.local
```

On Windows PowerShell:

```bash
Copy-Item .env.example .env.local
```

Add your API key to `.env.local`:

```bash
GROQ_API_KEY=your_groq_api_key_here
GROQ_MODEL=llama-3.1-8b-instant
```

Run the development server:

```bash
npm run dev
```

Or on Windows PowerShell:

```bash
npm.cmd run dev
```

Open:

```text
http://localhost:3000
```

## Environment Variables

| Variable | Required | Description |
| --- | --- | --- |
| `GROQ_API_KEY` | Yes | API key used by the server route to generate AI summaries |
| `GROQ_MODEL` | No | Groq model name. Defaults to `llama-3.1-8b-instant` |

If `GROQ_API_KEY` is missing, the app still returns ranked sources with a local fallback summary. For production, add the key.

## Deploy To Vercel

1. Push the project to GitHub.
2. Go to Vercel and import the repository.
3. Add these environment variables in Vercel Project Settings:

```bash
GROQ_API_KEY=your_groq_api_key_here
GROQ_MODEL=llama-3.1-8b-instant
```

4. Deploy the project.

Vercel will automatically run:

```bash
npm install
npm run build
```

## Why Not GitHub Pages

GitHub Pages is only for static websites. BriefScope needs a server route because the AI API key must stay private.

If the key were placed directly in browser JavaScript, anyone could inspect the site and steal it. Vercel is a better fit because it supports server-side API routes.

## Notes And Limits

- Public APIs can rate-limit or return inconsistent results.
- Google News RSS and Reddit search behavior can vary by region and availability.
- The AI summary is grounded in the collected source list, but source quality still matters.
- For production use, consider adding caching, request throttling, logging, and stronger source quality filters.
- For high-volume usage, consider adding a database or background jobs.
