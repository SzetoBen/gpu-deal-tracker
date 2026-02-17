// Content script — injected on retailer product pages
// Shows a small floating widget with price tracking info

(async () => {
  const currentUrl = window.location.href;

  // Ask background for product info
  const product = await new Promise(resolve => {
    chrome.runtime.sendMessage({ type: 'GET_PRODUCT_INFO', url: currentUrl }, resolve);
  });

  // Create floating widget
  const widget = document.createElement('div');
  widget.id = 'gpu-tracker-widget';

  if (product) {
    const lowest = product.lowestPrice ? `$${product.lowestPrice.toFixed(2)}` : '—';
    const current = product.currentPrice ? `$${product.currentPrice.toFixed(2)}` : '—';
    const atLowest = product.currentPrice && product.lowestPrice && product.currentPrice <= product.lowestPrice;

    widget.innerHTML = `
      <div class="gdt-header">
        <span class="gdt-logo">🖥️ GPU Tracker</span>
        <button class="gdt-close" id="gdt-close">✕</button>
      </div>
      <div class="gdt-body">
        <div class="gdt-row">
          <span class="gdt-label">Current</span>
          <span class="gdt-price">${current}</span>
        </div>
        <div class="gdt-row">
          <span class="gdt-label">Lowest</span>
          <span class="gdt-lowest">${lowest}</span>
        </div>
        ${atLowest ? '<div class="gdt-badge">🔥 At lowest price!</div>' : ''}
      </div>
    `;
  } else {
    widget.innerHTML = `
      <div class="gdt-header">
        <span class="gdt-logo">🖥️ GPU Tracker</span>
        <button class="gdt-close" id="gdt-close">✕</button>
      </div>
      <div class="gdt-body">
        <p class="gdt-info">Not tracking this product</p>
        <button class="gdt-track-btn" id="gdt-track">+ Track Price</button>
      </div>
    `;
  }

  document.body.appendChild(widget);

  // Close button
  document.getElementById('gdt-close')?.addEventListener('click', () => {
    widget.remove();
  });

  // Track button
  document.getElementById('gdt-track')?.addEventListener('click', async () => {
    const btn = document.getElementById('gdt-track');
    btn.textContent = 'Adding...';
    btn.disabled = true;

    chrome.runtime.sendMessage({ type: 'TRACK_PRODUCT', url: currentUrl }, (result) => {
      if (result?.error) {
        btn.textContent = '❌ Error';
      } else {
        btn.textContent = '✅ Tracking!';
        // Reload widget after a second
        setTimeout(() => window.location.reload(), 1500);
      }
    });
  });
})();
