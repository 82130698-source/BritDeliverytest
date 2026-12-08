import path from 'node:path';
import { fileURLToPath } from 'node:url';

const serverDirectory = path.dirname(fileURLToPath(import.meta.url));

export const config = Object.freeze({
  port: Number(process.env.PORT || 4000),
  clientOrigin: process.env.CLIENT_ORIGIN || 'http://localhost:5173',
  serverDirectory,
  clientDist: path.resolve(serverDirectory, '../client/dist'),
  mysqlSchemaFile: path.resolve(serverDirectory, '../britdelivery_database.sql'),
  mysql: Object.freeze({
    host: process.env.DB_HOST || 'localhost',
    port: Number(process.env.DB_PORT || 3306),
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '',
    database: process.env.DB_NAME || 'britdelivery',
  }),
});
