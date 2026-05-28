/**
 * Clean script — removes all data from the database.
 * Usage: node clean.js
 */
require('dotenv').config()
const mongoose = require('mongoose')

const User = require('./models/User')
const Category = require('./models/Category')
const Product = require('./models/Product')
const Promo = require('./models/Promo')
const Settings = require('./models/Settings')
const Order = require('./models/Order')
const Queue = require('./models/Queue')

async function clean() {
  try {
    await mongoose.connect(process.env.MONGO_URI)
    console.log('✅ Connected to MongoDB')

    // Clear ALL collections
    await Promise.all([
      User.deleteMany({}),
      Category.deleteMany({}),
      Product.deleteMany({}),
      Promo.deleteMany({}),
      Settings.deleteMany({}),
      Order.deleteMany({}),
      Queue.deleteMany({}),
    ])

    console.log('🗑️  ✅ ALL DATA CLEARED FROM DATABASE')
    console.log('📊 Collections cleaned:')
    console.log('  - Users')
    console.log('  - Categories')
    console.log('  - Products')
    console.log('  - Promos')
    console.log('  - Settings')
    console.log('  - Orders')
    console.log('  - Queue')

    await mongoose.disconnect()
    console.log('✅ Disconnected from MongoDB')
    process.exit(0)
  } catch (error) {
    console.error('❌ Error:', error.message)
    process.exit(1)
  }
}

clean()
