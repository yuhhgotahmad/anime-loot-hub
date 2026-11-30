import mongoose from 'mongoose';

await mongoose.connect('mongodb://127.0.0.1:27017/user_crud_db');
const items = await mongoose.connection.db.collection('items').find({ status: 'pending' }).toArray();
console.log(items.map(i => ({ id: i._id.toString(), name: i.name, status: i.status })));
process.exit(0);
