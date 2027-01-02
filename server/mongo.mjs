// Server only: never import into the React bundle.
// Reuses one MongoClient across warm Vercel invocations of each function so we
// don't open a fresh pool on every request.
import { MongoClient } from "mongodb";

const dbName = () => process.env.MONGODB_DB?.trim() || "minaal";

let collectionPromise;

async function connect() {
  const uri = process.env.MONGODB_URI?.trim();
  if (!uri) {
    const error = new Error("MONGODB_URI is not configured.");
    error.code = "MISSING_MONGODB_URI";
    throw error;
  }
  const client = new MongoClient(uri, {
    maxPoolSize: 5,
    serverSelectionTimeoutMS: 5000,
  });
  try {
    await client.connect();
    const sites = client.db(dbName()).collection("hoardings");
    await sites.createIndex({ addressKey: 1 }, { unique: true });
    return sites;
  } catch (err) {
    await client.close();
    throw err;
  }
}

export function getHoardingsCollection() {
  collectionPromise ??= connect().catch((err) => {
    collectionPromise = null;
    throw err;
  });
  return collectionPromise;
}

export async function getInvoiceClients() {
  const sites = await getHoardingsCollection();
  return sites.client.db(sites.dbName).collection("invoiceClients");
}

export async function getInvoicesCollection() {
  const sites = await getHoardingsCollection();
  return sites.client.db(sites.dbName).collection("invoices");
}
