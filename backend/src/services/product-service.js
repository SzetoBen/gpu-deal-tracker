import db from '../models/database.js';
import { scrapeProduct } from '../scrapers/index.js';
import { detectRetailer, normalizeUrl } from '../models/retailers.js';

// Add a product to track
export function addProduct(url) {
  const normalizedUrl = normalizeUrl(url);
  const retailer = detectRetailer(normalizedUrl);

  if (!retailer) {
    throw new Error('Unsupported retailer. We support: Amazon, Newegg, Best Buy');
  }

  // Check if already exists
  const existing = db.prepare('SELECT * FROM products WHERE url = ?').get(normalizedUrl);
  if (existing) {
    return { product: existing, isNew: false };
  }

  const stmt = db.prepare(
    'INSERT INTO products (url, retailer, name) VALUES (?, ?, ?)'
  );
  const result = stmt.run(normalizedUrl, retailer, 'Loading...');

  const product = db.prepare('SELECT * FROM products WHERE id = ?').get(result.lastInsertRowid);
  return { product, isNew: true };
}

// Get product with latest price
export function getProduct(id) {
  const product = db.prepare('SELECT * FROM products WHERE id = ?').get(id);
  if (!product) return null;

  const latestPrice = db.prepare(
    'SELECT * FROM price_history WHERE product_id = ? ORDER BY scraped_at DESC LIMIT 1'
  ).get(id);

  const priceHistory = db.prepare(
    'SELECT price, in_stock, scraped_at FROM price_history WHERE product_id = ? ORDER BY scraped_at ASC'
  ).all(id);

  return { ...product, latestPrice, priceHistory };
}

// Get all tracked products with latest prices
export function getAllProducts() {
  const products = db.prepare('SELECT * FROM products ORDER BY updated_at DESC').all();

  return products.map(product => {
    const latestPrice = db.prepare(
      'SELECT * FROM price_history WHERE product_id = ? ORDER BY scraped_at DESC LIMIT 1'
    ).get(product.id);

    const lowestPrice = db.prepare(
      'SELECT MIN(price) as price FROM price_history WHERE product_id = ? AND price IS NOT NULL'
    ).get(product.id);

    return {
      ...product,
      currentPrice: latestPrice?.price || null,
      inStock: latestPrice?.in_stock ?? null,
      lowestPrice: lowestPrice?.price || null,
      lastChecked: latestPrice?.scraped_at || null,
    };
  });
}

// Scrape and record price for a product
export async function scrapeAndRecord(product) {
  const result = await scrapeProduct(product.url, product.retailer);

  if (result.error) {
    console.error(`Failed to scrape ${product.url}: ${result.error}`);
    return null;
  }

  // Update product name and image if we got them
  if (result.name && result.name !== 'Unknown Product') {
    db.prepare(
      'UPDATE products SET name = ?, image_url = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?'
    ).run(result.name, result.imageUrl, product.id);
  }

  // Record price
  if (result.price !== null) {
    db.prepare(
      'INSERT INTO price_history (product_id, price, in_stock) VALUES (?, ?, ?)'
    ).run(product.id, result.price, result.inStock ? 1 : 0);
  }

  // Check alerts
  await checkAlerts(product.id, result.price);

  return result;
}

// Scrape all tracked products
export async function scrapeAll() {
  const products = db.prepare('SELECT * FROM products').all();
  console.log(`Scraping ${products.length} products...`);

  const results = [];
  for (const product of products) {
    // Add random delay between scrapes (2-5 seconds)
    await new Promise(r => setTimeout(r, 2000 + Math.random() * 3000));

    const result = await scrapeAndRecord(product);
    results.push({ product, result });
    console.log(`  ${product.retailer}: ${result?.price ?? 'failed'} - ${product.name}`);
  }

  return results;
}

// Delete a product and its history
export function deleteProduct(id) {
  db.prepare('DELETE FROM price_history WHERE product_id = ?').run(id);
  db.prepare('DELETE FROM alerts WHERE product_id = ?').run(id);
  db.prepare('DELETE FROM tracked_products WHERE product_id = ?').run(id);
  db.prepare('DELETE FROM products WHERE id = ?').run(id);
}

// Get price history for a product
export function getPriceHistory(productId, days = 30) {
  return db.prepare(`
    SELECT price, in_stock, scraped_at
    FROM price_history
    WHERE product_id = ?
      AND scraped_at >= datetime('now', '-' || ? || ' days')
    ORDER BY scraped_at ASC
  `).all(productId, days);
}

// --- Alerts ---
export function createAlert(productId, targetPrice, alertType = 'telegram', destination = null) {
  const stmt = db.prepare(
    'INSERT INTO alerts (product_id, target_price, alert_type, alert_destination) VALUES (?, ?, ?, ?)'
  );
  const result = stmt.run(productId, targetPrice, alertType, destination);
  return db.prepare('SELECT * FROM alerts WHERE id = ?').get(result.lastInsertRowid);
}

export function getAlerts(productId = null) {
  if (productId) {
    return db.prepare('SELECT * FROM alerts WHERE product_id = ? AND active = 1').all(productId);
  }
  return db.prepare(`
    SELECT a.*, p.name as product_name, p.url as product_url
    FROM alerts a
    JOIN products p ON a.product_id = p.id
    WHERE a.active = 1
  `).all();
}

export function deleteAlert(id) {
  db.prepare('DELETE FROM alerts WHERE id = ?').run(id);
}

async function checkAlerts(productId, currentPrice) {
  if (currentPrice === null) return;

  const alerts = db.prepare(
    'SELECT * FROM alerts WHERE product_id = ? AND active = 1 AND target_price >= ?'
  ).all(productId, currentPrice);

  for (const alert of alerts) {
    console.log(`🚨 Alert triggered! Product ${productId} hit $${currentPrice} (target: $${alert.target_price})`);

    // Mark as triggered
    db.prepare(
      'UPDATE alerts SET active = 0, triggered_at = CURRENT_TIMESTAMP WHERE id = ?'
    ).run(alert.id);

    // Send notification
    if (alert.alert_type === 'telegram') {
      await sendTelegramAlert(productId, currentPrice, alert);
    }
  }
}

async function sendTelegramAlert(productId, price, alert) {
  const token = process.env.TELEGRAM_BOT_TOKEN;
  const chatId = alert.alert_destination || process.env.TELEGRAM_CHAT_ID;

  if (!token || !chatId) {
    console.log('Telegram not configured, skipping notification');
    return;
  }

  const product = db.prepare('SELECT * FROM products WHERE id = ?').get(productId);

  const message = `🚨 *Price Drop Alert!*\n\n` +
    `*${product.name}*\n` +
    `💰 Current: $${price.toFixed(2)}\n` +
    `🎯 Your target: $${alert.target_price.toFixed(2)}\n` +
    `🔗 [Buy now](${product.url})`;

  try {
    await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        chat_id: chatId,
        text: message,
        parse_mode: 'Markdown',
        disable_web_page_preview: false,
      }),
    });
  } catch (err) {
    console.error('Telegram notification failed:', err.message);
  }
}
