// MetricOS - Enhanced Database Seed Script
// Creates tables and populates with comprehensive e-commerce demo data

import Database from 'better-sqlite3';
import { mkdirSync, existsSync } from 'fs';
import { join, dirname } from 'path';

const DB_PATH = join(process.cwd(), 'data', 'metricsops.db');

// Ensure data directory exists
const dataDir = dirname(DB_PATH);
if (!existsSync(dataDir)) {
  mkdirSync(dataDir, { recursive: true });
}

console.log('🌱 Seeding MetricOS database with enhanced demo data...\n');

const db = new Database(DB_PATH);
db.pragma('journal_mode = WAL');

// =============================================================================
// Drop and Create Tables
// =============================================================================

console.log('📦 Creating tables...');

db.exec(`
  -- Drop existing tables to start fresh
  DROP TABLE IF EXISTS order_items;
  DROP TABLE IF EXISTS orders;
  DROP TABLE IF EXISTS products;
  DROP TABLE IF EXISTS customers;

  -- Customers table
  CREATE TABLE customers (
    id TEXT PRIMARY KEY,
    full_name TEXT NOT NULL,
    email TEXT UNIQUE NOT NULL,
    city TEXT,
    country TEXT,
    created_at TEXT NOT NULL
  );

  -- Products table  
  CREATE TABLE products (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    price REAL NOT NULL,
    category TEXT NOT NULL,
    sku TEXT UNIQUE NOT NULL,
    in_stock INTEGER DEFAULT 1
  );

  -- Orders table
  CREATE TABLE orders (
    id TEXT PRIMARY KEY,
    customer_id TEXT NOT NULL,
    total_amount REAL NOT NULL,
    status TEXT NOT NULL DEFAULT 'pending',
    created_at TEXT NOT NULL,
    FOREIGN KEY (customer_id) REFERENCES customers(id)
  );

  -- Order items table
  CREATE TABLE order_items (
    id TEXT PRIMARY KEY,
    order_id TEXT NOT NULL,
    product_id TEXT NOT NULL,
    quantity INTEGER NOT NULL,
    unit_price REAL NOT NULL,
    FOREIGN KEY (order_id) REFERENCES orders(id),
    FOREIGN KEY (product_id) REFERENCES products(id)
  );
`);

// =============================================================================
// Helper functions
// =============================================================================

function randomDate(start: Date, end: Date): string {
  const date = new Date(start.getTime() + Math.random() * (end.getTime() - start.getTime()));
  return date.toISOString().split('T')[0];
}

function randomChoice<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

function generateId(prefix: string, num: number): string {
  return `${prefix}_${String(num).padStart(3, '0')}`;
}

// =============================================================================
// Seed Customers (50 customers)
// =============================================================================

console.log('👥 Adding 50 customers...');

const firstNames = ['Alice', 'Bob', 'Carol', 'David', 'Emma', 'Frank', 'Grace', 'Henry', 'Ivy', 'Jack',
  'Kate', 'Liam', 'Maya', 'Noah', 'Olivia', 'Peter', 'Quinn', 'Rachel', 'Sam', 'Tina',
  'Uma', 'Victor', 'Wendy', 'Xavier', 'Yara', 'Zack', 'Aria', 'Ben', 'Chloe', 'Derek',
  'Elena', 'Felix', 'Gina', 'Hugo', 'Iris', 'Jake', 'Luna', 'Max', 'Nina', 'Oscar',
  'Priya', 'Raj', 'Sofia', 'Tom', 'Victoria', 'Will', 'Zoe', 'Andy', 'Beth', 'Chris'];

const lastNames = ['Johnson', 'Smith', 'White', 'Brown', 'Davis', 'Miller', 'Lee', 'Wilson', 'Chen', 'Taylor',
  'Anderson', 'Thomas', 'Jackson', 'Harris', 'Martin', 'Garcia', 'Martinez', 'Robinson', 'Clark', 'Lewis',
  'Walker', 'Hall', 'Allen', 'Young', 'King', 'Wright', 'Lopez', 'Hill', 'Scott', 'Green'];

const cities = [
  { city: 'New York', country: 'USA' },
  { city: 'Los Angeles', country: 'USA' },
  { city: 'Chicago', country: 'USA' },
  { city: 'San Francisco', country: 'USA' },
  { city: 'Miami', country: 'USA' },
  { city: 'Seattle', country: 'USA' },
  { city: 'Boston', country: 'USA' },
  { city: 'Austin', country: 'USA' },
  { city: 'London', country: 'UK' },
  { city: 'Manchester', country: 'UK' },
  { city: 'Toronto', country: 'Canada' },
  { city: 'Vancouver', country: 'Canada' },
  { city: 'Sydney', country: 'Australia' },
  { city: 'Melbourne', country: 'Australia' },
  { city: 'Berlin', country: 'Germany' },
  { city: 'Munich', country: 'Germany' },
  { city: 'Paris', country: 'France' },
  { city: 'Singapore', country: 'Singapore' },
  { city: 'Tokyo', country: 'Japan' },
  { city: 'Mumbai', country: 'India' },
];

const insertCustomer = db.prepare(`
  INSERT INTO customers (id, full_name, email, city, country, created_at)
  VALUES (@id, @full_name, @email, @city, @country, @created_at)
`);

const customers: { id: string; full_name: string; email: string; city: string; country: string; created_at: string }[] = [];

for (let i = 1; i <= 50; i++) {
  const firstName = firstNames[i - 1];
  const lastName = randomChoice(lastNames);
  const location = randomChoice(cities);
  const customer = {
    id: generateId('cust', i),
    full_name: `${firstName} ${lastName}`,
    email: `${firstName.toLowerCase()}.${lastName.toLowerCase()}@example.com`,
    city: location.city,
    country: location.country,
    created_at: randomDate(new Date('2024-01-01'), new Date('2024-10-01')),
  };
  customers.push(customer);
  insertCustomer.run(customer);
}

// =============================================================================
// Seed Products (25 products across 5 categories)
// =============================================================================

console.log('📦 Adding 25 products across 5 categories...');

const products = [
  // Electronics (5 products)
  { id: 'prod_001', name: 'Wireless Headphones Pro', price: 199.99, category: 'Electronics', sku: 'ELEC-WHP-001', in_stock: 1 },
  { id: 'prod_002', name: 'Smart Watch Ultra', price: 399.99, category: 'Electronics', sku: 'ELEC-SWU-001', in_stock: 1 },
  { id: 'prod_003', name: 'Laptop Stand Deluxe', price: 79.99, category: 'Electronics', sku: 'ELEC-LSD-001', in_stock: 1 },
  { id: 'prod_004', name: 'USB-C Hub 7-in-1', price: 49.99, category: 'Electronics', sku: 'ELEC-UCH-001', in_stock: 1 },
  { id: 'prod_005', name: 'Mechanical Keyboard', price: 149.99, category: 'Electronics', sku: 'ELEC-MKB-001', in_stock: 1 },

  // Clothing (5 products)
  { id: 'prod_006', name: 'Premium Cotton T-Shirt', price: 34.99, category: 'Clothing', sku: 'CLTH-PCT-001', in_stock: 1 },
  { id: 'prod_007', name: 'Slim Fit Denim Jeans', price: 89.99, category: 'Clothing', sku: 'CLTH-SFD-001', in_stock: 1 },
  { id: 'prod_008', name: 'Running Shoes Elite', price: 159.99, category: 'Clothing', sku: 'CLTH-RSE-001', in_stock: 1 },
  { id: 'prod_009', name: 'Winter Jacket', price: 199.99, category: 'Clothing', sku: 'CLTH-WJK-001', in_stock: 1 },
  { id: 'prod_010', name: 'Athletic Hoodie', price: 69.99, category: 'Clothing', sku: 'CLTH-ATH-001', in_stock: 1 },

  // Home & Kitchen (5 products)
  { id: 'prod_011', name: 'Espresso Machine Pro', price: 349.99, category: 'Home', sku: 'HOME-EMP-001', in_stock: 1 },
  { id: 'prod_012', name: 'Smart LED Desk Lamp', price: 59.99, category: 'Home', sku: 'HOME-SDL-001', in_stock: 1 },
  { id: 'prod_013', name: 'Air Purifier', price: 199.99, category: 'Home', sku: 'HOME-APR-001', in_stock: 1 },
  { id: 'prod_014', name: 'Robot Vacuum', price: 449.99, category: 'Home', sku: 'HOME-RVC-001', in_stock: 1 },
  { id: 'prod_015', name: 'Smart Thermostat', price: 129.99, category: 'Home', sku: 'HOME-STH-001', in_stock: 1 },

  // Fitness (5 products)
  { id: 'prod_016', name: 'Premium Yoga Mat', price: 49.99, category: 'Fitness', sku: 'FIT-PYM-001', in_stock: 1 },
  { id: 'prod_017', name: 'Protein Powder Whey', price: 54.99, category: 'Fitness', sku: 'FIT-PPW-001', in_stock: 1 },
  { id: 'prod_018', name: 'Adjustable Dumbbells', price: 299.99, category: 'Fitness', sku: 'FIT-ADB-001', in_stock: 1 },
  { id: 'prod_019', name: 'Fitness Tracker Band', price: 79.99, category: 'Fitness', sku: 'FIT-FTB-001', in_stock: 1 },
  { id: 'prod_020', name: 'Resistance Bands Set', price: 29.99, category: 'Fitness', sku: 'FIT-RBS-001', in_stock: 1 },

  // Books & Media (5 products)
  { id: 'prod_021', name: 'Kindle E-Reader', price: 139.99, category: 'Books', sku: 'BOOK-KER-001', in_stock: 1 },
  { id: 'prod_022', name: 'Business Strategy Guide', price: 24.99, category: 'Books', sku: 'BOOK-BSG-001', in_stock: 1 },
  { id: 'prod_023', name: 'Coding Bootcamp Bundle', price: 199.99, category: 'Books', sku: 'BOOK-CBB-001', in_stock: 1 },
  { id: 'prod_024', name: 'Productivity Planner', price: 19.99, category: 'Books', sku: 'BOOK-PPL-001', in_stock: 1 },
  { id: 'prod_025', name: 'Audiobook Subscription', price: 14.99, category: 'Books', sku: 'BOOK-ABS-001', in_stock: 1 },
];

const insertProduct = db.prepare(`
  INSERT INTO products (id, name, price, category, sku, in_stock)
  VALUES (@id, @name, @price, @category, @sku, @in_stock)
`);

for (const product of products) {
  insertProduct.run(product);
}

// =============================================================================
// Seed Orders (150 orders over the past 12 months)
// =============================================================================

console.log('🛒 Adding 150 orders...');

const orderStatuses = ['completed', 'completed', 'completed', 'completed', 'completed',
  'completed', 'completed', 'pending', 'cancelled', 'refunded'];

const insertOrder = db.prepare(`
  INSERT INTO orders (id, customer_id, total_amount, status, created_at)
  VALUES (@id, @customer_id, @total_amount, @status, @created_at)
`);

const insertOrderItem = db.prepare(`
  INSERT INTO order_items (id, order_id, product_id, quantity, unit_price)
  VALUES (@id, @order_id, @product_id, @quantity, @unit_price)
`);

let itemCounter = 1;

for (let i = 1; i <= 150; i++) {
  const customer = randomChoice(customers);
  const status = randomChoice(orderStatuses);
  const orderDate = randomDate(new Date('2024-01-01'), new Date('2024-12-17'));

  // Generate 1-4 items per order
  const numItems = Math.floor(Math.random() * 4) + 1;
  const selectedProducts = new Set<typeof products[0]>();

  while (selectedProducts.size < numItems) {
    selectedProducts.add(randomChoice(products));
  }

  let totalAmount = 0;
  const orderItems: { id: string; order_id: string; product_id: string; quantity: number; unit_price: number }[] = [];

  for (const product of selectedProducts) {
    const quantity = Math.floor(Math.random() * 3) + 1;
    const itemTotal = product.price * quantity;
    totalAmount += itemTotal;

    orderItems.push({
      id: generateId('item', itemCounter++),
      order_id: generateId('ord', i),
      product_id: product.id,
      quantity,
      unit_price: product.price,
    });
  }

  // Insert order
  insertOrder.run({
    id: generateId('ord', i),
    customer_id: customer.id,
    total_amount: Math.round(totalAmount * 100) / 100,
    status,
    created_at: orderDate,
  });

  // Insert order items
  for (const item of orderItems) {
    insertOrderItem.run(item);
  }
}

// =============================================================================
// Verify Data
// =============================================================================

console.log('\n✅ Database seeded successfully!\n');

const stats = {
  customers: db.prepare('SELECT COUNT(*) as count FROM customers').get() as { count: number },
  products: db.prepare('SELECT COUNT(*) as count FROM products').get() as { count: number },
  orders: db.prepare('SELECT COUNT(*) as count FROM orders').get() as { count: number },
  orderItems: db.prepare('SELECT COUNT(*) as count FROM order_items').get() as { count: number },
  totalRevenue: db.prepare("SELECT SUM(total_amount) as total FROM orders WHERE status = 'completed'").get() as { total: number },
  avgOrderValue: db.prepare("SELECT AVG(total_amount) as avg FROM orders WHERE status = 'completed'").get() as { avg: number },
};

console.log('📊 Database Statistics:');
console.log(`   Customers:         ${stats.customers.count}`);
console.log(`   Products:          ${stats.products.count}`);
console.log(`   Orders:            ${stats.orders.count}`);
console.log(`   Order Items:       ${stats.orderItems.count}`);
console.log(`   Total Revenue:     $${stats.totalRevenue.total?.toFixed(2) || 0}`);
console.log(`   Avg Order Value:   $${stats.avgOrderValue.avg?.toFixed(2) || 0}`);

// Category breakdown
console.log('\n📦 Revenue by Category:');
const categoryRevenue = db.prepare(`
  SELECT p.category, 
         SUM(oi.quantity * oi.unit_price) as revenue,
         SUM(oi.quantity) as units_sold
  FROM order_items oi
  JOIN products p ON p.id = oi.product_id
  JOIN orders o ON o.id = oi.order_id
  WHERE o.status = 'completed'
  GROUP BY p.category
  ORDER BY revenue DESC
`).all() as { category: string; revenue: number; units_sold: number }[];

for (const cat of categoryRevenue) {
  console.log(`   ${cat.category.padEnd(12)} $${cat.revenue.toFixed(2).padStart(10)} (${cat.units_sold} units)`);
}

// Top customers
console.log('\n👑 Top 5 Customers by Spending:');
const topCustomers = db.prepare(`
  SELECT c.full_name, c.country, SUM(o.total_amount) as total_spent, COUNT(o.id) as order_count
  FROM customers c
  JOIN orders o ON o.customer_id = c.id
  WHERE o.status = 'completed'
  GROUP BY c.id
  ORDER BY total_spent DESC
  LIMIT 5
`).all() as { full_name: string; country: string; total_spent: number; order_count: number }[];

for (const cust of topCustomers) {
  console.log(`   ${cust.full_name.padEnd(20)} ${cust.country.padEnd(12)} $${cust.total_spent.toFixed(2).padStart(10)} (${cust.order_count} orders)`);
}

console.log(`\n📁 Database path: ${DB_PATH}`);

db.close();
