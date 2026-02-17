// Retailer detection and URL normalization

export const RETAILERS = {
  amazon: {
    name: 'Amazon',
    hostPatterns: ['amazon.com', 'amazon.co.uk', 'amazon.ca'],
    logo: '🅰️',
  },
  newegg: {
    name: 'Newegg',
    hostPatterns: ['newegg.com'],
    logo: '🥚',
  },
  bestbuy: {
    name: 'Best Buy',
    hostPatterns: ['bestbuy.com'],
    logo: '🏷️',
  },
};

export function detectRetailer(url) {
  const hostname = new URL(url).hostname.toLowerCase();
  for (const [key, retailer] of Object.entries(RETAILERS)) {
    if (retailer.hostPatterns.some(pattern => hostname.includes(pattern))) {
      return key;
    }
  }
  return null;
}

export function normalizeUrl(url) {
  const parsed = new URL(url);
  // Strip tracking params
  const stripParams = ['tag', 'ref', 'utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term'];
  stripParams.forEach(p => parsed.searchParams.delete(p));
  return parsed.toString();
}
