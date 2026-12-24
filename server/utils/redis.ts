import { randomUUID } from 'crypto'
import redisStore from 'koa-redis'
import { REDIS_CONF } from '../config/db'

const storeOptions: { host: string; port: number; password?: string } = {
  host: REDIS_CONF.host,
  port: REDIS_CONF.port
}
if (REDIS_CONF.password) storeOptions.password = REDIS_CONF.password

// 与 session 共用同一个 koa-redis 实例，避免再开一条连接
const store = redisStore(storeOptions)

const client = store.client

const BIND_PREFIX = 'bill:wxbind:'
const BIND_TTL = 300

/** 原子取出并删除。MULTI 保证并发下同一 key 只被消费一次 */
const takeString = async (key: string): Promise<string | null> => {
  const rows = (await client.multi().get(key).del(key).exec()) as Array<[Error | null, unknown]> | null
  if (!rows || !rows[0]) return null
  const [err, value] = rows[0]
  if (err) throw err
  if (value == null || value === '') return null
  return String(value)
}

/** 签发绑定临时凭证，5 分钟内有效，值为 openid */
const createBindTicket = async (openid: string) => {
  const ticket = randomUUID()
  await client.set(`${BIND_PREFIX}${ticket}`, openid, 'EX', BIND_TTL)
  return ticket
}

/** 读取凭证对应的 openid，不删除 */
const peekBindTicket = async (ticket: string) => {
  if (!ticket) return null
  const openid = await client.get(`${BIND_PREFIX}${ticket}`)
  return openid || null
}

/** 取出并删除凭证，防止重复绑定 */
const consumeBindTicket = async (ticket: string) => {
  if (!ticket) return null
  return takeString(`${BIND_PREFIX}${ticket}`)
}

export { store, client, takeString, createBindTicket, peekBindTicket, consumeBindTicket }
