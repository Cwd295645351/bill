import { defineConfig } from 'drizzle-kit'

/**
 * 迁移生成配置。账号口令只从环境变量读取，不写进本文件。
 * 生成 SQL 不会对已有库执行建表。
 */
export default defineConfig({
  schema: './database/schema/index.ts',
  out: './database/migrations',
  dialect: 'postgresql',
  dbCredentials: {
    host: process.env.PG_HOST || '127.0.0.1',
    port: Number(process.env.PG_PORT || 5432),
    user: process.env.PG_USER || '',
    password: process.env.PG_PASSWORD || '',
    database: process.env.PG_DATABASE || 'bill',
    ssl: false
  }
})
