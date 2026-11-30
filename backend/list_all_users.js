import mongoose from 'mongoose';

await mongoose.connect('mongodb://127.0.0.1:27017/user_crud_db');
const users = await mongoose.connection.db.collection('users').find({}).toArray();
console.log('All users count:', users.length);
console.log(users.map(u => ({ email: u.email, role: u.role, name: u.name })));
process.exit(0);
