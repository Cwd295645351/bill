import { defineConfig } from 'drizzle-kit'

/**
 * 迁移生成配置。账号口令只从环境变量读取，不写进本文件。
 * 生成 SQL 不会对已有库执行建表。
 */
export default defineConfig({
  schema: './database/schema/index.ts',
  out: './database/migrations',
  dialect: 'mysql',
  dbCredentials: {
    host: process.env.MYSQL_HOST || '127.0.0.1',
    port: Number(process.env.MYSQL_PORT || 3306),
    user: process.env.MYSQL_USER || '',
    password: process.env.MYSQL_PASSWORD || '',
    database: process.env.MYSQL_DATABASE || 'bill'
  }
})
