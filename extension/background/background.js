// Background service worker for GPU Deal Tracker

const DEFAULT_API = 'http://localhost:3000/api';

// Get API base URL from storage
async function getApiUrl() {
  const { apiUrl } = await chrome.storage.local.get('apiUrl');
  return apiUrl || DEFAULT_API;
}

// Listen for messages from popup and content scripts
chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (msg.type === 'TRACK_PRODUCT') {
    trackProduct(msg.url).then(sendResponse);
    return true; // async response
  }

  if (msg.type === 'GET_PRODUCT_INFO') {
    getProductByUrl(msg.url).then(sendResponse);
    return true;
  }

  if (msg.type === 'GET_ALL_PRODUCTS') {
    getAllProducts().then(sendResponse);
    return true;
  }

  if (msg.type === 'SET_ALERT') {
    setAlert(msg.productId, msg.targetPrice).then(sendResponse);
    return true;
  }
});

async function trackProduct(url) {
  try {
    const apiUrl = await getApiUrl();
    const res = await fetch(`${apiUrl}/products`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ url }),
    });
    return await res.json();
  } catch (err) {
    return { error: err.message };
  }
}

async function getProductByUrl(url) {
  try {
    const apiUrl = await getApiUrl();
    const res = await fetch(`${apiUrl}/products`);
    const { products } = await res.json();
    return products.find(p => url.includes(new URL(p.url).pathname)) || null;
  } catch (err) {
    return null;
  }
}

async function getAllProducts() {
  try {
    const apiUrl = await getApiUrl();
    const res = await fetch(`${apiUrl}/products`);
    return await res.json();
  } catch (err) {
    return { products: [], error: err.message };
  }
}

async function setAlert(productId, targetPrice) {
  try {
    const apiUrl = await getApiUrl();
    const res = await fetch(`${apiUrl}/products/${productId}/alerts`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ targetPrice }),
    });
    return await res.json();
  } catch (err) {
    return { error: err.message };
  }
}
