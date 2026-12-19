import app from "./app.js";
import { connectDatabase } from "./config/database.js";
import { getEnv } from "./config/env.js";
import { startBookingExpirationWorker } from "./services/booking-expiration.js";

try {
  const { PORT } = getEnv();
  await connectDatabase();
  startBookingExpirationWorker();
  app.listen(PORT, () => console.log(`✅ Secret Service API listening on port ${PORT}`));
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
