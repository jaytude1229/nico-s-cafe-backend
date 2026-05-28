const express = require('express');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const { z } = require('zod');
const Product = require('../models/Product');
const Sale = require('../models/Sale');
const { authenticate, requireAdmin } = require('../middleware/auth');

const router = express.Router();

// Multer setup
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    const uploadDir = path.join(__dirname, '../uploads/products');
    if (!fs.existsSync(uploadDir)) fs.mkdirSync(uploadDir, { recursive: true });
    cb(null, uploadDir);
  },
  filename: (req, file, cb) => {
    const uniqueName = `${Date.now()}-${Math.round(Math.random() * 1e9)}${path.extname(file.originalname)}`;
    cb(null, uniqueName);
  },
});

const upload = multer({
  storage,
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    const allowed = /jpeg|jpg|png|gif|webp/;
    const ext = allowed.test(path.extname(file.originalname).toLowerCase());
    const mime = allowed.test(file.mimetype);
    if (ext && mime) return cb(null, true);
    cb(new Error('Only image files are allowed'));
  },
});

// GET all products (public)
router.get('/', async (req, res) => {
  try {
    const { category, available, featured, search, limit = 100 } = req.query;
    const filter = {};

    if (category) filter.category = category;
    if (available === 'true') filter.isAvailable = true;
    if (featured === 'true') filter.isFeatured = true;
    if (search) filter.$text = { $search: search };

    const products = await Product.find(filter)
      .populate('category', 'name slug icon')
      .sort({ orderCount: -1, createdAt: -1 })
      .limit(parseInt(limit));

    // Fetch active sales for each product
    const now = new Date();
    const productsWithSales = await Promise.all(
      products.map(async (product) => {
        const sale = await Sale.findOne({
          product: product._id,
          isActive: true,
          validFrom: { $lte: now },
          validUntil: { $gte: now },
        }).select('type value description');
        
        return {
          ...product.toObject(),
          sale: sale ? {
            type: sale.type,
            value: sale.value,
            description: sale.description,
            originalPrice: product.price,
            salePrice: sale.type === 'percentage' 
              ? product.price * (1 - sale.value / 100)
              : Math.max(0, product.price - sale.value),
          } : null,
        };
      })
    );

    res.json({ products: productsWithSales });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// GET single product
router.get('/:id', async (req, res) => {
  try {
    const product = await Product.findById(req.params.id).populate('category');
    if (!product) return res.status(404).json({ error: 'Product not found' });

    // Fetch active sale for this product
    const now = new Date();
    const sale = await Sale.findOne({
      product: product._id,
      isActive: true,
      validFrom: { $lte: now },
      validUntil: { $gte: now },
    }).select('type value description');

    const productObj = product.toObject();
    if (sale) {
      productObj.sale = {
        type: sale.type,
        value: sale.value,
        description: sale.description,
        originalPrice: product.price,
        salePrice: sale.type === 'percentage' 
          ? product.price * (1 - sale.value / 100)
          : Math.max(0, product.price - sale.value),
      };
    }

    res.json({ product: productObj });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// POST create product (admin)
router.post('/', authenticate, requireAdmin, async (req, res) => {
  try {
    const { name, description, price, category, image, isAvailable, isFeatured, addons, sizes } = req.body;

    if (!name || !price || !category) {
      return res.status(400).json({ error: 'Name, price, and category are required' });
    }

    const product = await Product.create({
      name,
      description,
      price: parseFloat(price),
      category,
      image: image || '',
      isAvailable: isAvailable !== false,
      isFeatured: isFeatured === true,
      addons: addons || [],
      sizes: sizes || [],
    });

    await product.populate('category');

    const io = req.app.get('io');
    io.emit('product-updated', { action: 'created', product });

    res.status(201).json({ product });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// PUT update product (admin)
router.put('/:id', authenticate, requireAdmin, async (req, res) => {
  try {
    const { name, description, price, category, image, isAvailable, isFeatured, addons, sizes } = req.body;

    const updates = {};
    if (name) updates.name = name;
    if (description) updates.description = description;
    if (price) updates.price = parseFloat(price);
    if (category) updates.category = category;
    if (image) updates.image = image;
    if (isAvailable !== undefined) updates.isAvailable = isAvailable;
    if (isFeatured !== undefined) updates.isFeatured = isFeatured;
    if (addons) updates.addons = addons;
    if (sizes) updates.sizes = sizes;

    const product = await Product.findByIdAndUpdate(req.params.id, updates, { new: true }).populate('category');
    if (!product) return res.status(404).json({ error: 'Product not found' });

    const io = req.app.get('io');
    io.emit('product-updated', { action: 'updated', product });

    res.json({ product });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// PATCH toggle availability
router.patch('/:id/availability', authenticate, requireAdmin, async (req, res) => {
  try {
    const product = await Product.findById(req.params.id);
    if (!product) return res.status(404).json({ error: 'Product not found' });

    product.isAvailable = !product.isAvailable;
    await product.save();

    const io = req.app.get('io');
    io.emit('product-availability', { productId: product._id, isAvailable: product.isAvailable });

    res.json({ product });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// DELETE product (admin)
router.delete('/:id', authenticate, requireAdmin, async (req, res) => {
  try {
    const product = await Product.findByIdAndDelete(req.params.id);
    if (!product) return res.status(404).json({ error: 'Product not found' });

    const io = req.app.get('io');
    io.emit('product-updated', { action: 'deleted', productId: req.params.id });

    res.json({ message: 'Product deleted' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

module.exports = router;
