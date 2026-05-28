const mongoose = require('mongoose');

const settingsSchema = new mongoose.Schema(
  {
    cafeName: { type: String, default: "Nico's Cafe" },
    logo: { type: String, default: '' },
    tagline: { type: String, default: 'Good Food, Good Vibes' },
    address: { type: String, default: '' },
    phone: { type: String, default: '' },
    openingHours: {
      monday: { open: String, close: String, isClosed: Boolean },
      tuesday: { open: String, close: String, isClosed: Boolean },
      wednesday: { open: String, close: String, isClosed: Boolean },
      thursday: { open: String, close: String, isClosed: Boolean },
      friday: { open: String, close: String, isClosed: Boolean },
      saturday: { open: String, close: String, isClosed: Boolean },
      sunday: { open: String, close: String, isClosed: Boolean },
    },
    paymentMethods: {
      gcash: { type: Boolean, default: true },
      paymaya: { type: Boolean, default: true },
      cash: { type: Boolean, default: true },
    },
    isOpen: { type: Boolean, default: true },
    queuePrefix: { type: String, default: 'A' },
    taxRate: { type: Number, default: 0 },
    currency: { type: String, default: '₱' },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Settings', settingsSchema);
