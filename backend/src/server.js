require('dotenv').config();
const { connectDB } = require('./config/db');
const { createExpressApp } = require('./app');

async function start() {
  const port = Number(process.env.PORT || 5000);
  await connectDB();
  console.log('Connected to MongoDB');

  const app = createExpressApp();
  app.listen(port, () => {
    console.log(`Express API listening on http://localhost:${port}`);
  });
}

start().catch((err) => {
  console.error('Failed to start backend:', err);
  process.exit(1);
});
