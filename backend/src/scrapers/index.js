import * as cheerio from 'cheerio';

const USER_AGENTS = [
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
  'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
];

function randomUA() {
  return USER_AGENTS[Math.floor(Math.random() * USER_AGENTS.length)];
}

async function fetchPage(url) {
  const response = await fetch(url, {
    headers: {
      'User-Agent': randomUA(),
      'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
      'Accept-Language': 'en-US,en;q=0.9',
      'Accept-Encoding': 'gzip, deflate, br',
      'Cache-Control': 'no-cache',
    },
  });

  if (!response.ok) {
    throw new Error(`HTTP ${response.status} for ${url}`);
  }

  return await response.text();
}

// --- Amazon Scraper ---
export async function scrapeAmazon(url) {
  const html = await fetchPage(url);
  const $ = cheerio.load(html);

  const name = $('#productTitle').text().trim() ||
    $('h1.a-size-large span').first().text().trim();

  // Amazon has multiple price locations
  const priceText =
    $('.a-price .a-offscreen').first().text().trim() ||
    $('#priceblock_ourprice').text().trim() ||
    $('#priceblock_dealprice').text().trim() ||
    $('span.a-color-price').first().text().trim();

  const price = parsePrice(priceText);

  const imageUrl = $('#landingImage').attr('src') ||
    $('#imgBlkFront').attr('src') ||
    $('img.a-dynamic-image').first().attr('src');

  const inStock = !$('#availability .a-color-error').length &&
    !$('#outOfStock').length;

  return {
    name: name || 'Unknown Product',
    price,
    imageUrl: imageUrl || null,
    inStock,
    retailer: 'amazon',
  };
}

// --- Newegg Scraper ---
export async function scrapeNewegg(url) {
  const html = await fetchPage(url);
  const $ = cheerio.load(html);

  const name = $('h1.product-title').text().trim() ||
    $('.product-wrap h1').text().trim();

  const priceText = $('.price-current').first().text().trim() ||
    $('li.price-current strong').text().trim();

  const price = parsePrice(priceText);

  const imageUrl = $('img.product-view-img-original').attr('src') ||
    $('.swiper-slide img').first().attr('src');

  const inStock = !$('.product-inventory .product-flag-outofstock').length;

  return {
    name: name || 'Unknown Product',
    price,
    imageUrl: imageUrl ? (imageUrl.startsWith('//') ? 'https:' + imageUrl : imageUrl) : null,
    inStock,
    retailer: 'newegg',
  };
}

// --- Best Buy Scraper ---
export async function scrapeBestBuy(url) {
  const html = await fetchPage(url);
  const $ = cheerio.load(html);

  const name = $('h1.heading').text().trim() ||
    $('.sku-title h1').text().trim() ||
    $('h1').first().text().trim();

  const priceText = $('div.priceView-hero-price span[aria-hidden="true"]').first().text().trim() ||
    $('div.pricing-price span[aria-hidden="true"]').first().text().trim() ||
    $('.priceView-customer-price span').first().text().trim();

  const price = parsePrice(priceText);

  const imageUrl = $('img.primary-image').attr('src') ||
    $('picture img').first().attr('src');

  const soldOut = $('button.add-to-cart-button').text().toLowerCase().includes('sold out');
  const inStock = !soldOut;

  return {
    name: name || 'Unknown Product',
    price,
    imageUrl: imageUrl || null,
    inStock,
    retailer: 'bestbuy',
  };
}

// --- Helpers ---
function parsePrice(text) {
  if (!text) return null;
  // Extract numbers from price string like "$1,299.99" or "1,299.99"
  const match = text.replace(/[^\d.,]/g, '').match(/[\d,]+\.?\d*/);
  if (!match) return null;
  return parseFloat(match[0].replace(/,/g, ''));
}

// Main scraper dispatcher
export async function scrapeProduct(url, retailer) {
  const scrapers = {
    amazon: scrapeAmazon,
    newegg: scrapeNewegg,
    bestbuy: scrapeBestBuy,
  };

  const scraper = scrapers[retailer];
  if (!scraper) {
    throw new Error(`No scraper for retailer: ${retailer}`);
  }

  try {
    return await scraper(url);
  } catch (error) {
    console.error(`Scrape failed for ${url}:`, error.message);
    return {
      name: null,
      price: null,
      imageUrl: null,
      inStock: null,
      retailer,
      error: error.message,
    };
  }
}
