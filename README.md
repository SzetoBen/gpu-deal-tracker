# GPU Deal Tracker 🖥️💰

A browser extension + backend that tracks GPU and PC component prices across major retailers, alerts you when prices drop, and shows price history.

## Architecture

```
├── extension/          # Chrome Extension (Manifest V3)
│   ├── popup/          # Extension popup UI
│   ├── background/     # Service worker
│   ├── content/        # Content scripts (injected on retailer pages)
│   └── icons/          # Extension icons
├── backend/            # Node.js API server
│   └── src/
│       ├── scrapers/   # Price scrapers for each retailer
│       ├── routes/     # API endpoints
│       ├── services/   # Business logic (alerts, price history)
│       └── models/     # Data models
└── shared/             # Shared types/constants
```

## Tech Stack (All Free Tier)

- **Extension:** Chrome Manifest V3
- **Backend:** Node.js + Express
- **Database:** Supabase (free tier — 500MB, 50K rows)
- **Hosting:** Railway (free tier) or local
- **Scraping:** Cheerio (lightweight HTML parsing)
- **Alerts:** Telegram Bot (free) + Email via Resend (free tier)
- **Scheduling:** node-cron (in-process)

## Retailers Supported

- Amazon (PC components)
- Newegg
- Best Buy

## Features (MVP)

- [x] Track product prices from 3 retailers
- [x] Price history with charts
- [x] Set target price alerts
- [x] Browser extension shows price info on product pages
- [x] Telegram alerts when price drops
- [ ] Affiliate links (Phase 2)
- [ ] User accounts (Phase 2)

## Getting Started

### Backend
```bash
cd backend
npm install
cp .env.example .env   # Fill in your keys
npm run dev
```

### Extension
1. Open `chrome://extensions/`
2. Enable "Developer mode"
3. Click "Load unpacked" → select the `extension/` folder

## Environment Variables

```
SUPABASE_URL=your_supabase_url
SUPABASE_ANON_KEY=your_supabase_anon_key
TELEGRAM_BOT_TOKEN=your_telegram_bot_token (optional)
PORT=3000
```
