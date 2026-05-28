const express = require('express');
const Order = require('../models/Order');
const Product = require('../models/Product');
const Sale = require('../models/Sale');
const Promo = require('../models/Promo');
const Queue = require('../models/Queue');
const { authenticate, requireAdmin, optionalAuth } = require('../middleware/auth');

const router = express.Router();

const getQueueNumber = async (prefix = 'A') => {
  const today = new Date().toISOString().slice(0, 10);
  let queue = await Queue.findOne({ date: today });

  if (!queue) {
    queue = await Queue.create({ date: today, lastNumber: 0, prefix });
  }

  queue.lastNumber = (queue.lastNumber % 999) + 1;
  const queueNumber = `${queue.prefix}-${String(queue.lastNumber).padStart(3, '0')}`;
  await queue.save();

  return { queueNumber, queueDoc: queue };
};

// POST create order
router.post('/', optionalAuth, async (req, res) => {
  try {
    const {
      items,
      orderType,
      paymentMethod,
      tableNumber,
      promoCode,
      customerName,
      customerPhone,
      notes,
    } = req.body;

    if (!items || items.length === 0) {
      return res.status(400).json({ error: 'Order must have at least one item' });
    }

    // Validate and calculate items
    let subtotal = 0;
    const orderItems = [];

    for (const item of items) {
      const product = await Product.findById(item.productId);
      if (!product) return res.status(400).json({ error: `Product not found: ${item.productId}` });
      if (!product.isAvailable) return res.status(400).json({ error: `${product.name} is not available` });

      // Check for active sale
      const now = new Date();
      const sale = await Sale.findOne({
        product: product._id,
        isActive: true,
        validFrom: { $lte: now },
        validUntil: { $gte: now },
      });

      let productPrice = product.price;
      let saleDiscount = 0;
      let appliedSale = null;

      if (sale) {
        appliedSale = {
          type: sale.type,
          value: sale.value,
          description: sale.description,
        };
        if (sale.type === 'percentage') {
          saleDiscount = (product.price * sale.value) / 100;
          productPrice = product.price * (1 - sale.value / 100);
        } else {
          saleDiscount = sale.value;
          productPrice = Math.max(0, product.price - sale.value);
        }
      }

      const addonTotal = (item.addons || []).reduce((sum, a) => sum + (a.price || 0), 0);
      const sizePrice = item.size?.price || 0;
      const itemTotal = (productPrice + addonTotal + sizePrice) * item.quantity;
      subtotal += itemTotal;

      orderItems.push({
        product: product._id,
        name: product.name,
        price: productPrice,
        originalPrice: product.price,
        sale: appliedSale,
        saleDiscount: saleDiscount * item.quantity,
        quantity: item.quantity,
        addons: item.addons || [],
        size: item.size || null,
        specialInstructions: item.specialInstructions || '',
        subtotal: itemTotal,
      });

      // Update product order count and stock
      product.orderCount += item.quantity;
      if (product.stock > 0) product.stock -= item.quantity;
      await product.save();
    }

    // Apply promo
    let discount = 0;
    let promoId = null;
    if (promoCode) {
      const promo = await Promo.findOne({ code: promoCode.toUpperCase() });
      if (promo) {
        const validity = promo.isValid(subtotal);
        if (validity.valid) {
          discount = promo.calculateDiscount(subtotal);
          promoId = promo._id;
          promo.usageCount += 1;
          await promo.save();
        } else {
          return res.status(400).json({ error: validity.reason });
        }
      } else {
        return res.status(400).json({ error: 'Invalid promo code' });
      }
    }

    const total = subtotal - discount;

    // Get queue number
    const { queueNumber, queueDoc } = await getQueueNumber();

    // Create order
    const order = await Order.create({
      customer: req.user?._id,
      customerName: customerName || req.user?.name || 'Guest',
      customerPhone,
      items: orderItems,
      subtotal,
      discount,
      promoCode: promoCode?.toUpperCase(),
      promoId,
      total,
      orderType,
      tableNumber,
      paymentMethod,
      notes,
      queueNumber,
    });

    // Update queue
    queueDoc.activeQueue.push({
      queueNumber,
      orderId: order._id,
      orderNumber: order.orderNumber,
      customerName: order.customerName,
      status: 'preparing',
    });
    await queueDoc.save();

    // Populate and emit
    await order.populate('items.product', 'name image');

    const io = req.app.get('io');
    io.to('admin-room').emit('new-order', { order });
    io.to('display-room').emit('queue-update', { type: 'new', queueNumber, customerName: order.customerName });

    res.status(201).json({ order });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// GET all orders (admin)
router.get('/', authenticate, requireAdmin, async (req, res) => {
  try {
    const { status, orderType, paymentMethod, date, page = 1, limit = 20 } = req.query;
    const filter = {};

    if (status) filter.status = status;
    if (orderType) filter.orderType = orderType;
    if (paymentMethod) filter.paymentMethod = paymentMethod;
    if (date) {
      const start = new Date(date);
      const end = new Date(date);
      end.setDate(end.getDate() + 1);
      filter.createdAt = { $gte: start, $lt: end };
    }

    const orders = await Order.find(filter)
      .populate('customer', 'name email')
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(parseInt(limit));

    const total = await Order.countDocuments(filter);

    res.json({ orders, total, pages: Math.ceil(total / limit) });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// GET order by ID
router.get('/:id', optionalAuth, async (req, res) => {
  try {
    const order = await Order.findById(req.params.id).populate('items.product', 'name image');
    if (!order) return res.status(404).json({ error: 'Order not found' });
    res.json({ order });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// GET customer orders
router.get('/my/orders', authenticate, async (req, res) => {
  try {
    const orders = await Order.find({ customer: req.user._id })
      .sort({ createdAt: -1 })
      .limit(20);
    res.json({ orders });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// PATCH update order status (admin)
router.patch('/:id/status', authenticate, requireAdmin, async (req, res) => {
  try {
    const { status } = req.body;
    const validStatuses = ['pending', 'preparing', 'ready', 'completed', 'cancelled'];

    if (!validStatuses.includes(status)) {
      return res.status(400).json({ error: 'Invalid status' });
    }

    const order = await Order.findByIdAndUpdate(
      req.params.id,
      {
        status,
        ...(status === 'completed' && { completedAt: new Date() }),
      },
      { new: true }
    );

    if (!order) return res.status(404).json({ error: 'Order not found' });

    // Update queue
    if (status === 'ready' || status === 'completed') {
      const today = new Date().toISOString().slice(0, 10);
      const queue = await Queue.findOne({ date: today });
      if (queue) {
        const queueItem = queue.activeQueue.find(
          (q) => q.orderId?.toString() === order._id.toString()
        );
        if (queueItem) {
          queueItem.status = status === 'ready' ? 'ready' : 'completed';
          if (status === 'ready') queueItem.readyAt = new Date();
          if (status === 'completed') {
            queue.completedToday += 1;
            queue.nowServing = queue.nowServing.filter((n) => n !== order.queueNumber);
          }
          await queue.save();
        }
      }
    }

    const io = req.app.get('io');
    io.to(`order-${order._id}`).emit('order-status', { orderId: order._id, status, queueNumber: order.queueNumber });
    io.to('admin-room').emit('order-updated', { order });
    io.to('display-room').emit('queue-update', {
      type: 'status',
      queueNumber: order.queueNumber,
      status,
    });

    res.json({ order });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// GET analytics (admin)
router.get('/analytics/dashboard', authenticate, requireAdmin, async (req, res) => {
  try {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const tomorrow = new Date(today);
    tomorrow.setDate(tomorrow.getDate() + 1);

    const monthStart = new Date(today.getFullYear(), today.getMonth(), 1);

    const [
      todayOrders,
      monthOrders,
      todayRevenue,
      monthRevenue,
      activeQueue,
      popularItems,
    ] = await Promise.all([
      Order.countDocuments({ createdAt: { $gte: today, $lt: tomorrow }, status: { $ne: 'cancelled' } }),
      Order.countDocuments({ createdAt: { $gte: monthStart }, status: { $ne: 'cancelled' } }),
      Order.aggregate([
        { $match: { createdAt: { $gte: today, $lt: tomorrow }, status: { $ne: 'cancelled' } } },
        { $group: { _id: null, total: { $sum: '$total' } } },
      ]),
      Order.aggregate([
        { $match: { createdAt: { $gte: monthStart }, status: { $ne: 'cancelled' } } },
        { $group: { _id: null, total: { $sum: '$total' } } },
      ]),
      Order.countDocuments({ status: { $in: ['pending', 'preparing'] } }),
      Order.aggregate([
        { $unwind: '$items' },
        { $group: { _id: '$items.product', name: { $first: '$items.name' }, count: { $sum: '$items.quantity' } } },
        { $sort: { count: -1 } },
        { $limit: 5 },
      ]),
    ]);

    res.json({
      todayOrders,
      monthOrders,
      todayRevenue: todayRevenue[0]?.total || 0,
      monthRevenue: monthRevenue[0]?.total || 0,
      activeQueue,
      popularItems,
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

module.exports = router;
