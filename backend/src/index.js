import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import cron from 'node-cron';
import apiRoutes from './routes/api.js';
import { scrapeAll } from './services/product-service.js';

const app = express();
const PORT = process.env.PORT || 3000;

// Middleware
app.use(cors());
app.use(express.json());

// Serve static dashboard
app.use(express.static('public'));

// API routes
app.use('/api', apiRoutes);

// Health check
app.get('/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// Schedule scraping
const intervalMin = parseInt(process.env.SCRAPE_INTERVAL_MIN) || 360;
console.log(`Scheduling scrapes every ${intervalMin} minutes`);

// Run scrape on a cron schedule
cron.schedule(`*/${Math.min(intervalMin, 59)} * * * *`, async () => {
  console.log(`[${new Date().toISOString()}] Running scheduled scrape...`);
  try {
    await scrapeAll();
    console.log('Scrape complete.');
  } catch (err) {
    console.error('Scrape failed:', err);
  }
});

// Start server
app.listen(PORT, () => {
  console.log(`🖥️  GPU Deal Tracker backend running on http://localhost:${PORT}`);
  console.log(`📊 Dashboard: http://localhost:${PORT}`);
  console.log(`📡 API: http://localhost:${PORT}/api`);
});
