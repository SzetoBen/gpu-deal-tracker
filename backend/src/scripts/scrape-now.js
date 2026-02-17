import { scrapeAll } from '../services/product-service.js';
import 'dotenv/config';

console.log('Running manual scrape...');
const results = await scrapeAll();
console.log(`Done. Scraped ${results.length} products.`);
process.exit(0);
