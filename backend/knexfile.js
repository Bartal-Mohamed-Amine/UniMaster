require('dotenv').config();

const connection = (ssl, database = process.env.DB_NAME || 'unimaster_db') => ({
  host: process.env.DB_HOST || 'localhost',
  port: Number(process.env.DB_PORT) || 5432,
  database,
  user: process.env.DB_USER || 'postgres',
  password: process.env.DB_PASSWORD || '',
  ssl
});

const base = {
  client: 'pg',
  migrations: { directory: `${__dirname}/migrations`, tableName: 'knex_migrations' },
  seeds: { directory: `${__dirname}/seeds` },
  pool: { min: 0, max: 10 }
};

module.exports = {
  development: { ...base, connection: connection(false) },
  // The tests wipe their tables, so they only ever touch their own database
  test: { ...base, connection: connection(false, process.env.TEST_DB_NAME || 'unimaster_test') },
  production: { ...base, connection: connection(process.env.DB_SSL !== 'false') }
};
