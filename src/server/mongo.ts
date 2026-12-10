import { MongoClient } from 'mongodb';

const MONGODB_URI =
  process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017';
const DB_NAME = 'know_your_water';

const client = new MongoClient(MONGODB_URI);

let connected = false;

export async function getMongoDb() {
  if (!connected) {
    await client.connect();
    connected = true;
    console.log('MongoDB connected successfully');
  }

  return client.db(DB_NAME);
}
