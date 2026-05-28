// routes/queue.js
const express = require('express');
const Queue = require('../models/Queue');
const Order = require('../models/Order');
const { authenticate, requireAdmin } = require('../middleware/auth');
const router = express.Router();

router.get('/today', async (req, res) => {
  try {
    const today = new Date().toISOString().slice(0, 10);
    const queue = await Queue.findOne({ date: today }).populate('activeQueue.orderId', 'orderNumber');
    res.json({ queue: queue || { activeQueue: [], nowServing: [], completedToday: 0 } });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.patch('/:queueNumber/call', authenticate, requireAdmin, async (req, res) => {
  try {
    const today = new Date().toISOString().slice(0, 10);
    const queue = await Queue.findOne({ date: today });
    if (!queue) return res.status(404).json({ error: 'Queue not found' });

    const item = queue.activeQueue.find((q) => q.queueNumber === req.params.queueNumber);
    if (!item) return res.status(404).json({ error: 'Queue item not found' });

    item.status = 'ready';
    item.readyAt = new Date();
    if (!queue.nowServing.includes(item.queueNumber)) {
      queue.nowServing.push(item.queueNumber);
    }
    await queue.save();

    // Update order status to ready
    await Order.findOneAndUpdate(
      { queueNumber: req.params.queueNumber },
      { status: 'ready' }
    );

    const io = req.app.get('io');
    io.to('display-room').emit('queue-called', { queueNumber: item.queueNumber, customerName: item.customerName });
    io.emit(`order-ready-${item.queueNumber}`, { queueNumber: item.queueNumber });

    res.json({ queue });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.patch('/:queueNumber/complete', authenticate, requireAdmin, async (req, res) => {
  try {
    const today = new Date().toISOString().slice(0, 10);
    const queue = await Queue.findOne({ date: today });
    if (!queue) return res.status(404).json({ error: 'Queue not found' });

    queue.activeQueue = queue.activeQueue.filter((q) => q.queueNumber !== req.params.queueNumber);
    queue.nowServing = queue.nowServing.filter((n) => n !== req.params.queueNumber);
    queue.completedToday += 1;
    await queue.save();

    // Update order status to completed
    await Order.findOneAndUpdate(
      { queueNumber: req.params.queueNumber },
      {
        status: 'completed',
        completedAt: new Date(),
      }
    );

    const io = req.app.get('io');
    io.to('display-room').emit('queue-update', { type: 'completed', queueNumber: req.params.queueNumber });

    res.json({ queue });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

module.exports = router;
