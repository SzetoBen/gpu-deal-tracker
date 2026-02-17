const DEFAULT_API = 'http://localhost:3000';

document.addEventListener('DOMContentLoaded', async () => {
  const { apiUrl } = await chrome.storage.local.get('apiUrl');
  const api = apiUrl || DEFAULT_API + '/api';

  document.getElementById('api-url').value = apiUrl || DEFAULT_API + '/api';

  // Dashboard button
  document.getElementById('dashboard-btn').addEventListener('click', () => {
    const base = api.replace('/api', '');
    chrome.tabs.create({ url: base });
  });

  // Settings toggle
  document.getElementById('settings-toggle').addEventListener('click', () => {
    document.getElementById('settings-panel').classList.toggle('active');
  });

  // Check current tab
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  const currentUrl = tab?.url || '';
  const isSupported = isSupportedRetailer(currentUrl);

  const currentPageDiv = document.getElementById('current-page');

  if (isSupported) {
    // Check if we're already tracking this product
    chrome.runtime.sendMessage({ type: 'GET_PRODUCT_INFO', url: currentUrl }, (product) => {
      if (product) {
        currentPageDiv.innerHTML = `
          <div class="label">THIS PAGE</div>
          <div class="status">
            <span class="price">${product.currentPrice ? '$' + product.currentPrice.toFixed(2) : '—'}</span>
            <span style="color:var(--text-dim);font-size:11px">✅ Tracking</span>
          </div>
        `;
      } else {
        currentPageDiv.innerHTML = `
          <div class="label">THIS PAGE</div>
          <p style="font-size:12px;margin-bottom:8px;color:var(--text-dim)">Not tracking this product yet</p>
          <button class="btn btn-full" id="track-btn">+ Track This Product</button>
        `;
        document.getElementById('track-btn').addEventListener('click', async () => {
          const btn = document.getElementById('track-btn');
          btn.textContent = 'Adding...';
          btn.disabled = true;

          chrome.runtime.sendMessage({ type: 'TRACK_PRODUCT', url: currentUrl }, (result) => {
            if (result?.error) {
              btn.textContent = '❌ ' + result.error;
            } else {
              btn.textContent = '✅ Tracking!';
              loadProducts(api);
            }
          });
        });
      }
    });
  } else {
    currentPageDiv.innerHTML = `
      <div class="not-supported">
        Navigate to a product page on Amazon, Newegg, or Best Buy to track it.
      </div>
    `;
  }

  // Load all tracked products
  loadProducts(api);
});

async function loadProducts(api) {
  try {
    const res = await fetch(`${api}/products`);
    const { products } = await res.json();

    document.getElementById('connection-error').style.display = 'none';

    const listDiv = document.getElementById('product-list');
    if (products.length === 0) {
      listDiv.innerHTML = `
        <div style="color:var(--text-dim);font-size:12px;text-align:center;padding:20px">
          No products tracked yet. Visit a product page and click "Track".
        </div>
      `;
      return;
    }

    listDiv.innerHTML = products.slice(0, 10).map(p => `
      <div class="product-item">
        <div class="name" title="${escHtml(p.name)}">${escHtml(truncate(p.name, 40))}</div>
        <div class="price">${p.currentPrice ? '$' + p.currentPrice.toFixed(2) : '—'}</div>
      </div>
    `).join('');

    if (products.length > 10) {
      listDiv.innerHTML += `
        <div style="text-align:center;padding:4px;color:var(--text-dim);font-size:11px">
          +${products.length - 10} more — open dashboard to see all
        </div>
      `;
    }
  } catch (err) {
    document.getElementById('connection-error').style.display = 'block';
  }
}

function isSupportedRetailer(url) {
  const retailers = ['amazon.com', 'newegg.com', 'bestbuy.com'];
  return retailers.some(r => url.includes(r));
}

function truncate(str, len) {
  return str.length > len ? str.substring(0, len) + '...' : str;
}

function escHtml(str) {
  const div = document.createElement('div');
  div.textContent = str;
  return div.innerHTML;
}

async function saveSettings() {
  const url = document.getElementById('api-url').value.trim();
  await chrome.storage.local.set({ apiUrl: url });
  window.location.reload();
}
