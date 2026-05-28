/**
 * Seed script — run once to populate Nico's Cafe with demo data.
 * Usage: node seed.js
 */
require('dotenv').config()
const mongoose = require('mongoose')

const User     = require('./models/User')
const Category = require('./models/Category')
const Product  = require('./models/Product')
const Promo    = require('./models/Promo')
const Settings = require('./models/Settings')

const CATEGORIES = [
  { name: 'Coffee',   slug: 'coffee',   icon: '☕', order: 1 },
  { name: 'Meals',    slug: 'meals',    icon: '🍽️', order: 2 },
  { name: 'Desserts', slug: 'desserts', icon: '🍰', order: 3 },
  { name: 'Drinks',   slug: 'drinks',   icon: '🥤', order: 4 },
  { name: 'Snacks',   slug: 'snacks',   icon: '🍟', order: 5 },
]

const ADDONS_COFFEE = [
  { name: 'Extra Shot',     price: 30,  isAvailable: true },
  { name: 'Oat Milk',       price: 40,  isAvailable: true },
  { name: 'Less Sugar',     price: 0,   isAvailable: true },
  { name: 'Large Upgrade',  price: 25,  isAvailable: true },
]
const ADDONS_MEAL = [
  { name: 'Extra Rice',    price: 20, isAvailable: true },
  { name: 'Add Egg',       price: 25, isAvailable: true },
  { name: 'Extra Sauce',   price: 15, isAvailable: true },
]

async function seed() {
  await mongoose.connect(process.env.MONGO_URI)
  console.log('Connected to MongoDB')

  // Clear existing data
  await Promise.all([
    User.deleteMany({}),
    Category.deleteMany({}),
    Product.deleteMany({}),
    Promo.deleteMany({}),
    Settings.deleteMany({}),
  ])
  console.log('Cleared existing data')

  // Users - Do NOT pre-hash passwords; let the User model handle it
  await User.create([
    { name: "Nico Admin", email: 'admin@nicoscafe.com', password: 'admin123456', role: 'admin' },
    { name: "Staff One",  email: 'staff@nicoscafe.com', password: 'admin123456', role: 'staff' },
    { name: "Juan Dela Cruz", email: 'juan@example.com', password: 'customer123', role: 'customer' },
  ])
  console.log('👤 Users created — admin: admin@nicoscafe.com / admin123456')

  // Categories
  const cats = await Category.insertMany(CATEGORIES)
  const catMap = Object.fromEntries(cats.map(c => [c.slug, c._id]))

  // Products
  const products = [
    // Coffee
    { name: 'Americano',        description: 'Bold espresso diluted with hot water — clean and strong.',                   price: 95,  category: catMap.coffee,   addons: ADDONS_COFFEE, isFeatured: true },
    { name: 'Cafe Latte',       description: 'Smooth espresso with steamed milk and a silky foam top.',                   price: 120, category: catMap.coffee,   addons: ADDONS_COFFEE, isFeatured: true },
    { name: 'Iced Brown Sugar', description: 'Brown sugar syrup, oat milk and espresso over ice.',                       price: 145, category: catMap.coffee,   addons: ADDONS_COFFEE, isFeatured: true },
    { name: 'Matcha Latte',     description: 'Premium Japanese matcha with your choice of milk.',                        price: 135, category: catMap.coffee,   addons: ADDONS_COFFEE },
    { name: 'Cappuccino',       description: 'Equal parts espresso, steamed milk, and foam.',                            price: 110, category: catMap.coffee,   addons: ADDONS_COFFEE },
    // Meals
    { name: 'Silog Breakfast',  description: 'Garlic rice, fried egg, and your choice of meat. A Filipino classic.',     price: 180, category: catMap.meals,    addons: ADDONS_MEAL, isFeatured: true },
    { name: 'Club Sandwich',    description: 'Triple-layered toasted sandwich with chicken, bacon, lettuce, and tomato.',price: 210, category: catMap.meals,    addons: ADDONS_MEAL },
    { name: 'Pasta Aglio',      description: 'Al dente spaghetti tossed in olive oil, garlic, chili flakes, and herbs.', price: 195, category: catMap.meals,    addons: ADDONS_MEAL },
    { name: 'Rice Bowl',        description: 'Steamed rice topped with teriyaki chicken and pickled vegetables.',        price: 175, category: catMap.meals,    addons: ADDONS_MEAL },
    // Desserts
    { name: 'Tiramisu',         description: 'Espresso-soaked ladyfingers layered with mascarpone cream.',               price: 145, category: catMap.desserts, addons: [] },
    { name: 'Chocolate Lava',   description: 'Warm chocolate cake with a gooey molten center. Served with ice cream.',  price: 165, category: catMap.desserts, addons: [], isFeatured: true },
    { name: 'Cheesecake Slice', description: 'New York-style baked cheesecake on a graham cracker crust.',              price: 135, category: catMap.desserts, addons: [] },
    // Drinks
    { name: 'Fresh Lemonade',   description: 'Freshly squeezed lemons, cane sugar, and sparkling water.',               price: 90,  category: catMap.drinks,   addons: [] },
    { name: 'Mango Shake',      description: 'Blended ripe Philippine mangoes with milk and a touch of honey.',         price: 110, category: catMap.drinks,   addons: [] },
    { name: 'Mineral Water',    description: 'Still or sparkling mineral water.',                                        price: 40,  category: catMap.drinks,   addons: [] },
    // Snacks
    { name: 'Cheese Fries',     description: 'Crispy seasoned fries smothered in warm cheese sauce.',                   price: 115, category: catMap.snacks,   addons: [] },
    { name: 'Garlic Bread',     description: 'Toasted baguette slices with garlic butter and parsley.',                 price: 75,  category: catMap.snacks,   addons: [] },
  ]

  await Product.insertMany(products.map(p => ({ ...p, isAvailable: true })))
  console.log(`${products.length} products created`)

  // Promos
  const now = new Date()
  const future = new Date(now.getTime() + 90 * 24 * 60 * 60 * 1000) // 90 days
  await Promo.create([
    { code: 'WELCOME10', description: '10% off your first order',   type: 'percentage', value: 10, validFrom: now, validUntil: future, isActive: true, minOrderAmount: 100 },
    { code: 'SAVE50',    description: '₱50 off orders over ₱300',  type: 'fixed',      value: 50, validFrom: now, validUntil: future, isActive: true, minOrderAmount: 300 },
    { code: 'NICO20',    description: '20% off — limited use',      type: 'percentage', value: 20, validFrom: now, validUntil: future, isActive: true, usageLimit: 50, minOrderAmount: 150 },
  ])
  console.log('🎁 Promos created')

  // Settings
  await Settings.create({
    cafeName: "Nico's Cafe",
    tagline:  'Good Food, Good Vibes',
    address:  'Ground Floor, SM City Bacolod, Bacolod City',
    phone:    '+63 912 345 6789',
    isOpen:   true,
    queuePrefix: 'A',
    currency: '₱',
    paymentMethods: { gcash: true, paymaya: true, cash: true },
  })
  console.log('⚙️  Settings initialized')

  console.log('\nSeed complete!')
  console.log('   Admin login : admin@nicoscafe.com / admin123456')
  console.log('   Promo codes : WELCOME10 | SAVE50 | NICO20')
  await mongoose.disconnect()
}

seed().catch(err => { console.error(err); process.exit(1) })
