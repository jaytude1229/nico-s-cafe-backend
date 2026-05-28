const mongoose = require('mongoose');

const saleSchema = new mongoose.Schema(
  {
    product: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Product',
      required: true,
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
    validFrom: {
      type: Date,
      required: true,
    },
    validUntil: {
      type: Date,
      required: true,
    },
    isActive: {
      type: Boolean,
      default: true,
    },
  },
  { timestamps: true }
);

// Index for faster queries
saleSchema.index({ product: 1, validFrom: 1, validUntil: 1 });

saleSchema.methods.isCurrentlyActive = function () {
  const now = new Date();
  if (!this.isActive) return false;
  if (now < this.validFrom) return false;
  if (now > this.validUntil) return false;
  return true;
};

saleSchema.methods.calculateDiscount = function (productPrice) {
  let discount = 0;
  if (this.type === 'percentage') {
    discount = (productPrice * this.value) / 100;
  } else {
    discount = this.value;
  }
  return Math.min(discount, productPrice);
};

module.exports = mongoose.model('Sale', saleSchema);
