const express = require('express');
const Sale = require('../models/Sale');
const Product = require('../models/Product');
const { authenticate, requireAdmin } = require('../middleware/auth');

const router = express.Router();

// GET all sales (admin)
router.get('/', authenticate, requireAdmin, async (req, res) => {
  try {
    const { product, active, page = 1, limit = 20 } = req.query;
    const filter = {};

    if (product) filter.product = product;
    if (active === 'true') {
      const now = new Date();
      filter.isActive = true;
      filter.validFrom = { $lte: now };
      filter.validUntil = { $gte: now };
    }

    const skip = (parseInt(page) - 1) * parseInt(limit);
    const sales = await Sale.find(filter)
      .populate('product', 'name price image')
      .sort({ validFrom: -1 })
      .skip(skip)
      .limit(parseInt(limit));

    const total = await Sale.countDocuments(filter);

    res.json({ sales, total, page: parseInt(page), pages: Math.ceil(total / limit) });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// GET single sale
router.get('/:id', authenticate, requireAdmin, async (req, res) => {
  try {
    const sale = await Sale.findById(req.params.id).populate('product');
    if (!sale) return res.status(404).json({ error: 'Sale not found' });
    res.json({ sale });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// POST create sale (admin)
router.post('/', authenticate, requireAdmin, async (req, res) => {
  try {
    const { product, description, type, value, validFrom, validUntil, isActive } = req.body;

    if (!product || !type || value === undefined || !validFrom || !validUntil) {
      return res.status(400).json({ error: 'Missing required fields' });
    }

    // Verify product exists
    const prod = await Product.findById(product);
    if (!prod) return res.status(404).json({ error: 'Product not found' });

    // Validate dates
    const from = new Date(validFrom);
    const until = new Date(validUntil);
    if (from >= until) {
      return res.status(400).json({ error: 'End date must be after start date' });
    }

    const sale = await Sale.create({
      product,
      description,
      type,
      value: parseFloat(value),
      validFrom: from,
      validUntil: until,
      isActive: isActive !== false,
    });

    await sale.populate('product');

    const io = req.app.get('io');
    io.emit('sale-created', { sale });

    res.status(201).json({ sale });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// PUT update sale (admin)
router.put('/:id', authenticate, requireAdmin, async (req, res) => {
  try {
    const { description, type, value, validFrom, validUntil, isActive } = req.body;

    const sale = await Sale.findById(req.params.id);
    if (!sale) return res.status(404).json({ error: 'Sale not found' });

    if (description) sale.description = description;
    if (type) sale.type = type;
    if (value !== undefined) sale.value = parseFloat(value);
    if (validFrom) sale.validFrom = new Date(validFrom);
    if (validUntil) sale.validUntil = new Date(validUntil);
    if (isActive !== undefined) sale.isActive = isActive;

    // Validate dates
    if (sale.validFrom >= sale.validUntil) {
      return res.status(400).json({ error: 'End date must be after start date' });
    }

    await sale.save();
    await sale.populate('product');

    const io = req.app.get('io');
    io.emit('sale-updated', { sale });

    res.json({ sale });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// DELETE sale (admin)
router.delete('/:id', authenticate, requireAdmin, async (req, res) => {
  try {
    const sale = await Sale.findByIdAndDelete(req.params.id);
    if (!sale) return res.status(404).json({ error: 'Sale not found' });

    const io = req.app.get('io');
    io.emit('sale-deleted', { saleId: sale._id });

    res.json({ message: 'Sale deleted' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

module.exports = router;
