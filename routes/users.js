const express = require('express');
const User = require('../models/User');
const Order = require('../models/Order');
const { authenticate, requireAdmin } = require('../middleware/auth');
const router = express.Router();

// GET all users (admin)
router.get('/', authenticate, requireAdmin, async (req, res) => {
  try {
    const { page = 1, limit = 20, search, role = 'customer' } = req.query;
    const filter = { role };
    if (search) {
      filter.$or = [
        { name: { $regex: search, $options: 'i' } },
        { email: { $regex: search, $options: 'i' } },
      ];
    }
    const users = await User.find(filter)
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(parseInt(limit));
    const total = await User.countDocuments(filter);
    res.json({ users, total, pages: Math.ceil(total / limit) });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// GET user profile
router.get('/profile', authenticate, async (req, res) => {
  try {
    const user = await User.findById(req.user._id).populate('savedCart.product');
    res.json({ user });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// PUT update profile
router.put('/profile', authenticate, async (req, res) => {
  try {
    const { name, email, phone } = req.body;
    const user = await User.findByIdAndUpdate(
      req.user._id,
      { name, email, phone },
      { new: true }
    );
    res.json({ user });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// PUT save cart
router.put('/cart', authenticate, async (req, res) => {
  try {
    const { cart } = req.body;
    const user = await User.findByIdAndUpdate(
      req.user._id,
      { savedCart: cart },
      { new: true }
    );
    res.json({ user });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// GET user order history
router.get('/orders', authenticate, async (req, res) => {
  try {
    const orders = await Order.find({ customer: req.user._id })
      .sort({ createdAt: -1 })
      .limit(20);
    res.json({ orders });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// PATCH toggle user active (admin)
router.patch('/:id/toggle', authenticate, requireAdmin, async (req, res) => {
  try {
    const user = await User.findById(req.params.id);
    if (!user) return res.status(404).json({ error: 'User not found' });
    user.isActive = !user.isActive;
    await user.save();
    res.json({ user });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// POST create staff account (admin only)
router.post('/staff/create', authenticate, requireAdmin, async (req, res) => {
  try {
    const { name, email, password, phone } = req.body;

    // Validate required fields
    if (!name || !email || !password) {
      return res.status(400).json({ error: 'Name, email, and password are required' });
    }

    // Check if email already exists
    const existingUser = await User.findOne({ email });
    if (existingUser) {
      return res.status(400).json({ error: 'Email already in use' });
    }

    // Create staff account
    const staff = await User.create({
      name,
      email,
      password,
      phone,
      role: 'staff',
      isActive: true,
    });

    res.status(201).json({ staff, message: 'Staff account created successfully' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// PATCH update staff
router.patch('/staff/:id', authenticate, requireAdmin, async (req, res) => {
  try {
    const { name, email, phone, isActive } = req.body;
    const staff = await User.findById(req.params.id);
    
    if (!staff) return res.status(404).json({ error: 'Staff not found' });
    if (staff.role !== 'staff') return res.status(403).json({ error: 'Only staff accounts can be updated' });

    if (name) staff.name = name;
    if (email) staff.email = email;
    if (phone) staff.phone = phone;
    if (isActive !== undefined) staff.isActive = isActive;

    await staff.save();
    res.json({ staff, message: 'Staff updated successfully' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// DELETE staff account
router.delete('/staff/:id', authenticate, requireAdmin, async (req, res) => {
  try {
    const staff = await User.findById(req.params.id);
    
    if (!staff) return res.status(404).json({ error: 'Staff not found' });
    if (staff.role !== 'staff') return res.status(403).json({ error: 'Only staff accounts can be deleted' });

    await User.findByIdAndDelete(req.params.id);
    res.json({ message: 'Staff account deleted successfully' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

module.exports = router;
