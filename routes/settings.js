const express = require('express');
const Settings = require('../models/Settings');
const { authenticate, requireAdmin } = require('../middleware/auth');
const router = express.Router();

router.get('/', async (req, res) => {
  try {
    let settings = await Settings.findOne();
    if (!settings) settings = await Settings.create({});
    res.json({ settings });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.put('/', authenticate, requireAdmin, async (req, res) => {
  try {
    let settings = await Settings.findOne();
    if (!settings) {
      settings = await Settings.create(req.body);
    } else {
      Object.assign(settings, req.body);
      await settings.save();
    }
    const io = req.app.get('io');
    io.emit('settings-updated', { settings });
    res.json({ settings });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

module.exports = router;
