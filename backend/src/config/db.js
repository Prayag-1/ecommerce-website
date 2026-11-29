const mongoose = require('mongoose');

// Where we are connecting, without the password
const describe = (uri) => String(uri || '').replace(/\/\/[^@/]*@/, '//***@');

// Connects to MongoDB. If the database can't be reached (not started yet,
// network blip), the server keeps running and tries again every few seconds
// instead of exiting, so the website gets "temporarily unavailable" answers
// rather than a dead API port. Resolves once connected.
const RETRY_MS = 5000;

const connectDB = () => new Promise((resolve) => {
  let warned = false;
  const attempt = async () => {
    try {
      const conn = await mongoose.connect(process.env.MONGODB_URI, { serverSelectionTimeoutMS: 5000 });
      console.log(`MongoDB connected: ${conn.connection.host}/${conn.connection.name}`);
      resolve(conn);
    } catch (error) {
      if (!warned) {
        console.error(`Can't reach MongoDB at ${describe(process.env.MONGODB_URI)}: ${error.message}`);
        console.error('Is MongoDB running? Retrying every 5 seconds...');
        warned = true;
      }
      setTimeout(attempt, RETRY_MS);
    }
  };
  attempt();
});

mongoose.connection.on('disconnected', () => {
  console.warn('MongoDB disconnected; waiting for it to come back...');
});
mongoose.connection.on('reconnected', () => {
  console.log('MongoDB reconnected');
});

module.exports = connectDB;
