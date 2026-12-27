import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { connectDB } from './config/db.js';
import { loadUser } from './middleware/auth.js';
import { errorHandler, notFound } from './middleware/error.js';
import routes from './routes/index.js';

const { PORT = 5000, MONGO_URI, JWT_SECRET, CLIENT_URL } = process.env;
if (!MONGO_URI || !JWT_SECRET || !CLIENT_URL) {
  console.error('Missing settings. Copy .env.example to .env and fill in every value.');
  process.exit(1);
}

const app = express();

app.use(helmet()); // Safe HTTP headers
app.use(cors({ origin: CLIENT_URL.split(',') })); // Only our frontend may call the API from a browser
app.use(express.json({ limit: '1mb' }));
app.use((req, res, next) => {
  req.body ??= {}; // Requests without a body
  next();
});
app.use(loadUser);

app.use('/api/v1', routes);
app.use(notFound);
app.use(errorHandler);

try {
  await connectDB();
  app.listen(PORT, () => console.log(`API running on http://localhost:${PORT}/api/v1`));
} catch (error) {
  console.error('Could not connect to MongoDB:', error.message);
  process.exit(1);
}
