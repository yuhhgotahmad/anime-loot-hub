import mongoose from 'mongoose';

await mongoose.connect('mongodb://127.0.0.1:27017/user_crud_db');
await mongoose.connection.db.collection('items').updateMany(
  { name: { $in: ['Shadow Phoenix Pet', 'Sufyan Don'] } },
  { $set: { status: 'pending' } }
);

const approved = await mongoose.connection.db.collection('items')
  .find({ status: { $in: ['approved', undefined, null] } })
  .sort({ createdAt: -1 })
  .toArray();

console.log('Approved items count:', approved.length);
console.log('Items in order:', approved.map(i => i.name));
process.exit(0);
