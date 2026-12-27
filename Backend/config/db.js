import mongoose from 'mongoose';

// Every document sent as JSON gets a string "id" instead of "_id", as the frontend expects.
mongoose.set('toJSON', {
  virtuals: true,
  versionKey: false,
  transform: (doc, json) => {
    delete json._id;
    return json;
  },
});

export async function connectDB() {
  await mongoose.connect(process.env.MONGO_URI);
  console.log(`MongoDB connected: ${mongoose.connection.name}`);
}
