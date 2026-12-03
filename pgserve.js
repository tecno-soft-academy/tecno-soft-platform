'use strict';

/* Local Postgres for testing the production build without installing Postgres.
   Starts PGlite behind the Postgres wire protocol on port 55432.

   Usage: node pgserve.js &
          DATABASE_URL=postgres://postgres@127.0.0.1:55432/postgres node server-pg.js
*/
const { PGlite } = require('@electric-sql/pglite');
const { PGLiteSocketServer } = require('@electric-sql/pglite-socket');

const PORT = Number(process.env.PGPORT || 55432);

(async () => {
  const db = await PGlite.create();
  const server = new PGLiteSocketServer({ db, port: PORT, host: '127.0.0.1' });
  await server.start();
  console.log(`PGlite listening on 127.0.0.1:${PORT}`);
  const shutdown = async () => {
    try { await server.stop(); } catch (e) {}
    try { await db.close(); } catch (e) {}
    process.exit(0);
  };
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
