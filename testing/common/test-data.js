// Shared test data.

// Users created by the app's seeder (backend/data/users.js).
export const SEEDED_USERS = {
  admin: { name: 'Admin User', email: 'admin@email.com', password: '123456', isAdmin: true },
  john: { name: 'John Doe', email: 'john@email.com', password: '123456', isAdmin: false },
  jane: { name: 'Jane Doe', email: 'jane@email.com', password: '123456', isAdmin: false },
};

// Products created by the seeder (backend/data/products.js).
export const PRODUCTS = {
  airpods: { name: 'Airpods Wireless Bluetooth Headphones', price: 89.99, countInStock: 10 },
  iphone: { name: 'iPhone 13 Pro 256GB Memory', price: 599.99, countInStock: 7 },
  camera: { name: 'Cannon EOS 80D DSLR Camera', price: 929.99, countInStock: 5 },
  ps5: { name: 'Sony Playstation 5', price: 399.99, countInStock: 11 },
  mouse: { name: 'Logitech G-Series Gaming Mouse', price: 49.99, countInStock: 7 },
  echo: { name: 'Amazon Echo Dot 3rd Generation', price: 29.99, countInStock: 0 }, // out of stock
};

export const SHIPPING_ADDRESS = {
  address: '26/C Electronics City',
  city: 'Bangalore',
  postalCode: '560100',
  country: 'India',
};

/** Unique suffix so data created by different runs/browsers never collides. */
export const uid = () => `${Date.now()}${Math.floor(Math.random() * 1e4)}`;

/** Builds a brand-new (not yet registered) user. */
export const newUserData = (prefix = 'user') => {
  const id = uid();
  return {
    name: `Test ${prefix} ${id}`,
    email: `${prefix}_${id}@test.com`,
    password: 'Passw0rd!',
  };
};

/**
 * Mirrors the app's pricing rules (backend/utils/calcPrices.js):
 * shipping is free above $100, tax is 15%, all rounded to 2 decimals.
 * Used as the test oracle for order totals.
 */
export const expectedPrices = (items) => {
  const round = (n) => (Math.round(n * 100) / 100).toFixed(2);
  const itemsPrice = items.reduce((acc, i) => acc + i.price * i.qty, 0);
  const shippingPrice = itemsPrice > 100 ? 0 : 10;
  const taxPrice = 0.15 * itemsPrice;
  return {
    itemsPrice: round(itemsPrice),
    shippingPrice: round(shippingPrice),
    taxPrice: round(taxPrice),
    totalPrice: round(itemsPrice + shippingPrice + taxPrice),
  };
};
