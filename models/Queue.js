const mongoose = require('mongoose');

const queueSchema = new mongoose.Schema(
  {
    date: {
      type: String, // YYYY-MM-DD
      required: true,
    },
    lastNumber: {
      type: Number,
      default: 0,
    },
    prefix: {
      type: String,
      default: 'A',
    },
    activeQueue: [
      {
        queueNumber: String,
        orderId: { type: mongoose.Schema.Types.ObjectId, ref: 'Order' },
        orderNumber: String,
        customerName: String,
        status: {
          type: String,
          enum: ['preparing', 'ready', 'completed'],
          default: 'preparing',
        },
        createdAt: { type: Date, default: Date.now },
        readyAt: Date,
      },
    ],
    nowServing: [String], // currently serving queue numbers
    completedToday: {
      type: Number,
      default: 0,
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Queue', queueSchema);
