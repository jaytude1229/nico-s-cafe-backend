const mongoose = require('mongoose');

const promoSchema = new mongoose.Schema(
  {
    code: {
      type: String,
      required: true,
      unique: true,
      uppercase: true,
      trim: true,
    },
    description: String,
    type: {
      type: String,
      enum: ['percentage', 'fixed'],
      required: true,
    },
    value: {
      type: Number,
      required: true,
      min: 0,
    },
    minOrderAmount: {
      type: Number,
      default: 0,
    },
    maxDiscount: Number,
    validFrom: {
      type: Date,
      required: true,
    },
    validUntil: {
      type: Date,
      required: true,
    },
    usageLimit: {
      type: Number,
      default: -1, // -1 means unlimited
    },
    usageCount: {
      type: Number,
      default: 0,
    },
    isActive: {
      type: Boolean,
      default: true,
    },
  },
  { timestamps: true }
);

promoSchema.methods.isValid = function (orderAmount) {
  const now = new Date();
  if (!this.isActive) return { valid: false, reason: 'Promo is inactive' };
  if (now < this.validFrom) return { valid: false, reason: 'Promo not yet active' };
  if (now > this.validUntil) return { valid: false, reason: 'Promo has expired' };
  if (this.usageLimit !== -1 && this.usageCount >= this.usageLimit)
    return { valid: false, reason: 'Promo usage limit reached' };
  if (orderAmount < this.minOrderAmount)
    return { valid: false, reason: `Minimum order amount is ₱${this.minOrderAmount}` };
  return { valid: true };
};

promoSchema.methods.calculateDiscount = function (orderAmount) {
  let discount = 0;
  if (this.type === 'percentage') {
    discount = (orderAmount * this.value) / 100;
    if (this.maxDiscount) discount = Math.min(discount, this.maxDiscount);
  } else {
    discount = this.value;
  }
  return Math.min(discount, orderAmount);
};

module.exports = mongoose.model('Promo', promoSchema);
