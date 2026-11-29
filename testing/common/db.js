// Direct MongoDB access, used to VERIFY that UI actions really changed the
// database (and, in a few documented places, to arrange test preconditions).
import { MongoClient, ObjectId } from 'mongodb';
import { MONGO_URI } from './config.js';

/** Runs fn(db) with a fresh connection and always closes it. */
export async function withDb(fn) {
  const client = new MongoClient(MONGO_URI);
  try {
    await client.connect();
    return await fn(client.db());
  } finally {
    await client.close();
  }
}

const oid = (id) => (id instanceof ObjectId ? id : new ObjectId(String(id)));

export const findUserByEmail = (email) =>
  withDb((db) => db.collection('users').findOne({ email }));

export const findUserById = (id) =>
  withDb((db) => db.collection('users').findOne({ _id: oid(id) }));

export const findProductById = (id) =>
  withDb((db) => db.collection('products').findOne({ _id: oid(id) }));

export const findProductByName = (name) =>
  withDb((db) => db.collection('products').findOne({ name }));

export const findOrderById = (id) =>
  withDb((db) => db.collection('orders').findOne({ _id: oid(id) }));

export const findOrdersByUser = (userId) =>
  withDb((db) => db.collection('orders').find({ user: oid(userId) }).toArray());

/**
 * Marks an order as paid directly in the database.
 *
 * WHY: payment is handled by PayPal (a third-party service). The backend
 * verifies every payment against PayPal's servers, so it cannot be completed
 * in a local test environment. PayPal is therefore OUT OF SCOPE, and this
 * helper stands in for a successful payment so the rest of the workflow
 * (admin delivers the order) can be tested.
 */
export const markOrderPaid = (orderId) =>
  withDb((db) =>
    db.collection('orders').updateOne(
      { _id: oid(orderId) },
      {
        $set: {
          isPaid: true,
          paidAt: new Date(),
          paymentResult: { id: `TEST-${Date.now()}`, status: 'COMPLETED' },
        },
      }
    )
  );
