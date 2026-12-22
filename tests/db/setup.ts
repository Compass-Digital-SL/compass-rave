import { testDatabaseUrl } from "./test-database";

process.env.DATABASE_URL = testDatabaseUrl();
process.env.NOTIFICATIONS_MODE = "test";
process.env.PAYHERE_MERCHANT_ID = "";
process.env.PAYHERE_MERCHANT_SECRET = "";
