const mongoose = require('mongoose');

const orderItemSchema = new mongoose.Schema({
  product: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Product',
    required: true,
  },
  name: String,
  price: Number,
  originalPrice: Number,
  quantity: {
    type: Number,
    required: true,
    min: 1,
  },
  sale: {
    type: {
      type: String,
      enum: ['percentage', 'fixed'],
    },
    value: Number,
    description: String,
  },
  saleDiscount: Number,
  addons: [
    {
      name: String,
      price: Number,
    },
  ],
  size: {
    name: String,
    price: Number,
  },
  specialInstructions: String,
  subtotal: Number,
});

const orderSchema = new mongoose.Schema(
  {
    orderNumber: {
      type: String,
      unique: true,
    },
    customer: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
    },
    customerName: String,
    customerPhone: String,
    items: [orderItemSchema],
    subtotal: {
      type: Number,
      required: true,
    },
    discount: {
      type: Number,
      default: 0,
    },
    promoCode: String,
    promoId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Promo',
    },
    total: {
      type: Number,
      required: true,
    },
    orderType: {
      type: String,
      enum: ['dine-in', 'takeout'],
      required: true,
    },
    tableNumber: String,
    paymentMethod: {
      type: String,
      enum: ['gcash', 'paymaya', 'cash'],
      required: true,
    },
    paymentStatus: {
      type: String,
      enum: ['pending', 'paid', 'failed'],
      default: 'pending',
    },
    status: {
      type: String,
      enum: ['pending', 'preparing', 'ready', 'completed', 'cancelled'],
      default: 'pending',
    },
    queueNumber: String,
    notes: String,
    completedAt: Date,
  },
  { timestamps: true }
);

// Auto-generate order number
orderSchema.pre('save', async function (next) {
  if (!this.orderNumber) {
    const date = new Date();
    const dateStr = date.toISOString().slice(0, 10).replace(/-/g, '');
    const count = await mongoose.model('Order').countDocuments();
    this.orderNumber = `ORD-${dateStr}-${String(count + 1).padStart(4, '0')}`;
  }
  next();
});

module.exports = mongoose.model('Order', orderSchema);
