import "dotenv/config";

/** TEST_DATABASE_URL, or DATABASE_URL with the database renamed. Wiped by the tests, so the name must end in _test. */
export function testDatabaseUrl(): string {
  const raw = process.env.TEST_DATABASE_URL ?? process.env.DATABASE_URL;
  if (!raw) throw new Error("Set DATABASE_URL (or TEST_DATABASE_URL) in .env");
  const url = new URL(raw);
  if (!process.env.TEST_DATABASE_URL) url.pathname = "/acyncravers_test";
  const name = url.pathname.slice(1);
  if (!name.endsWith("_test")) throw new Error(`Refusing to use "${name}": the test database name must end with _test (it is wiped).`);
  if (!["localhost", "127.0.0.1", "::1", "[::1]", "postgres"].includes(url.hostname)) {
    throw new Error(`Refusing to use a database on ${url.hostname}: these tests only run against a local database.`);
  }
  return url.toString();
}
