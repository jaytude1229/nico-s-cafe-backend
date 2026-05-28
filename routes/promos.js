const express = require('express');
const Promo = require('../models/Promo');
const { authenticate, requireAdmin } = require('../middleware/auth');
const router = express.Router();

router.get('/', authenticate, requireAdmin, async (req, res) => {
  try {
    const promos = await Promo.find().sort({ createdAt: -1 });
    res.json({ promos });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.post('/validate', async (req, res) => {
  try {
    const { code, orderAmount } = req.body;
    const promo = await Promo.findOne({ code: code?.toUpperCase() });
    if (!promo) return res.status(404).json({ error: 'Promo code not found' });

    const validity = promo.isValid(orderAmount || 0);
    if (!validity.valid) return res.status(400).json({ error: validity.reason });

    const discount = promo.calculateDiscount(orderAmount || 0);
    res.json({ promo: { code: promo.code, type: promo.type, value: promo.value, discount } });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.post('/', authenticate, requireAdmin, async (req, res) => {
  try {
    const promo = await Promo.create(req.body);
    res.status(201).json({ promo });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.put('/:id', authenticate, requireAdmin, async (req, res) => {
  try {
    const promo = await Promo.findByIdAndUpdate(req.params.id, req.body, { new: true });
    if (!promo) return res.status(404).json({ error: 'Promo not found' });
    res.json({ promo });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.patch('/:id/toggle', authenticate, requireAdmin, async (req, res) => {
  try {
    const promo = await Promo.findById(req.params.id);
    if (!promo) return res.status(404).json({ error: 'Promo not found' });
    promo.isActive = !promo.isActive;
    await promo.save();
    res.json({ promo });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.delete('/:id', authenticate, requireAdmin, async (req, res) => {
  try {
    await Promo.findByIdAndDelete(req.params.id);
    res.json({ message: 'Promo deleted' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

module.exports = router;
