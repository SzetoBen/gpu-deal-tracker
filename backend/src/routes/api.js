import { Router } from 'express';
import {
  addProduct,
  getProduct,
  getAllProducts,
  deleteProduct,
  getPriceHistory,
  scrapeAndRecord,
  createAlert,
  getAlerts,
  deleteAlert,
} from '../services/product-service.js';

const router = Router();

// GET /api/products - List all tracked products
router.get('/products', (req, res) => {
  try {
    const products = getAllProducts();
    res.json({ products });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/products - Add a product to track
router.post('/products', async (req, res) => {
  try {
    const { url } = req.body;
    if (!url) {
      return res.status(400).json({ error: 'URL is required' });
    }

    const { product, isNew } = addProduct(url);

    // Immediately scrape the product for initial price
    if (isNew) {
      await scrapeAndRecord(product);
    }

    const fullProduct = getProduct(product.id);
    res.status(isNew ? 201 : 200).json({ product: fullProduct, isNew });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// GET /api/products/:id - Get product details with price history
router.get('/products/:id', (req, res) => {
  try {
    const product = getProduct(parseInt(req.params.id));
    if (!product) {
      return res.status(404).json({ error: 'Product not found' });
    }
    res.json({ product });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// DELETE /api/products/:id - Stop tracking a product
router.delete('/products/:id', (req, res) => {
  try {
    deleteProduct(parseInt(req.params.id));
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/products/:id/scrape - Force a scrape now
router.post('/products/:id/scrape', async (req, res) => {
  try {
    const product = getProduct(parseInt(req.params.id));
    if (!product) {
      return res.status(404).json({ error: 'Product not found' });
    }

    const result = await scrapeAndRecord(product);
    const updated = getProduct(product.id);
    res.json({ product: updated, scrapeResult: result });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/products/:id/history - Get price history
router.get('/products/:id/history', (req, res) => {
  try {
    const days = parseInt(req.query.days) || 30;
    const history = getPriceHistory(parseInt(req.params.id), days);
    res.json({ history });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// --- Alerts ---

// GET /api/alerts - Get all active alerts
router.get('/alerts', (req, res) => {
  try {
    const alerts = getAlerts();
    res.json({ alerts });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/products/:id/alerts - Create a price alert
router.post('/products/:id/alerts', (req, res) => {
  try {
    const { targetPrice, alertType, destination } = req.body;
    if (!targetPrice) {
      return res.status(400).json({ error: 'targetPrice is required' });
    }

    const alert = createAlert(
      parseInt(req.params.id),
      parseFloat(targetPrice),
      alertType || 'telegram',
      destination
    );
    res.status(201).json({ alert });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// DELETE /api/alerts/:id - Delete an alert
router.delete('/alerts/:id', (req, res) => {
  try {
    deleteAlert(parseInt(req.params.id));
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/deals - Get products with biggest price drops
router.get('/deals', (req, res) => {
  try {
    const products = getAllProducts();
    const deals = products
      .filter(p => p.currentPrice && p.lowestPrice)
      .map(p => ({
        ...p,
        isAtLowest: p.currentPrice <= p.lowestPrice,
        savingsFromHighest: null, // TODO: calculate from history
      }))
      .sort((a, b) => (a.isAtLowest ? -1 : 1));

    res.json({ deals });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

export default router;
