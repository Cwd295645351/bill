import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import dayjs from 'dayjs'
import utc from 'dayjs/plugin/utc'
import timezone from 'dayjs/plugin/timezone'
import { resolveRelativeRange } from '../../modules/ai/relative-range'

dayjs.extend(utc)
dayjs.extend(timezone)

const TZ = 'Asia/Shanghai'

const today = () => dayjs().tz(TZ)
const dayStart = (d: dayjs.Dayjs) => d.startOf('day').valueOf()
const dayEnd = (d: dayjs.Dayjs) => d.endOf('day').valueOf()

describe('ai relative-range', () => {
  it('上个月 / 上月 为上一完整自然月', () => {
    const last = today().subtract(1, 'month')
    const expectedBegin = dayStart(last.startOf('month'))
    const expectedEnd = dayEnd(last.endOf('month'))
    for (const text of ['上个月', '上月花了多少']) {
      const range = resolveRelativeRange(text, TZ)
      assert.ok(range)
      assert.equal(range!.beginDate, expectedBegin)
      assert.equal(range!.endDate, expectedEnd)
      assert.equal(range!.label, '上个月')
    }
  })

  it('单独去年 / 前年为完整自然年', () => {
    const y = today().year()
    const lastYear = resolveRelativeRange('去年花了多少', TZ)
    assert.ok(lastYear)
    assert.equal(lastYear!.beginDate, dayStart(dayjs.tz(`${y - 1}-01-01`, TZ)))
    assert.equal(lastYear!.endDate, dayEnd(dayjs.tz(`${y - 1}-12-31`, TZ)))
    const prev = resolveRelativeRange('前年', TZ)
    assert.ok(prev)
    assert.equal(prev!.beginDate, dayStart(dayjs.tz(`${y - 2}-01-01`, TZ)))
    assert.equal(prev!.endDate, dayEnd(dayjs.tz(`${y - 2}-12-31`, TZ)))
  })

  it('去年 12 月 31 日只覆盖该日', () => {
    const y = today().year() - 1
    const range = resolveRelativeRange('去年 12 月 31 日', TZ)
    assert.ok(range)
    assert.equal(range!.beginDate, dayStart(dayjs.tz(`${y}-12-31`, TZ)))
    assert.equal(range!.endDate, dayEnd(dayjs.tz(`${y}-12-31`, TZ)))
    assert.match(range!.label, /12月31日/)
  })

  it('近几个月为含当月的近 3 个完整自然月', () => {
    const now = today()
    const start = now.subtract(2, 'month').startOf('month')
    const range = resolveRelativeRange('近几个月开销对比', TZ)
    assert.ok(range)
    assert.equal(range!.beginDate, dayStart(start))
    assert.equal(range!.endDate, dayEnd(now.endOf('month')))
    assert.equal(range!.label, '近 3 个自然月')
  })

  it('近 N 月上限 60、近 N 年上限 10 保持滚动日', () => {
    const now = today()
    const month = resolveRelativeRange('近 3 月', TZ)
    assert.ok(month)
    assert.equal(month!.beginDate, dayStart(now) - 3 * 30 * 24 * 60 * 60 * 1000)
    assert.equal(month!.endDate, dayEnd(now))
    const cappedMonth = resolveRelativeRange('近 90 月', TZ)
    assert.ok(cappedMonth)
    assert.equal(cappedMonth!.beginDate, dayStart(now) - 60 * 30 * 24 * 60 * 60 * 1000)
    const year = resolveRelativeRange('近 2 年', TZ)
    assert.ok(year)
    assert.equal(year!.beginDate, dayStart(now) - 2 * 365 * 24 * 60 * 60 * 1000)
    const cappedYear = resolveRelativeRange('近 20 年', TZ)
    assert.ok(cappedYear)
    assert.equal(cappedYear!.beginDate, dayStart(now) - 10 * 365 * 24 * 60 * 60 * 1000)
  })

  it('本周起止仍为近 7 天且 label 为近 7 天', () => {
    const now = today()
    const range = resolveRelativeRange('本周花了多少', TZ)
    assert.ok(range)
    assert.equal(range!.beginDate, dayStart(now.subtract(6, 'day')))
    assert.equal(range!.endDate, dayEnd(now))
    assert.equal(range!.label, '近 7 天')
  })

  it('这个月 / 今年覆盖完整自然月年，不得截到今天', () => {
    const now = today()
    const month = resolveRelativeRange('这个月', TZ)
    assert.ok(month)
    assert.equal(month!.beginDate, dayStart(now.startOf('month')))
    assert.equal(month!.endDate, dayEnd(now.endOf('month')))
    const year = resolveRelativeRange('今年', TZ)
    assert.ok(year)
    assert.equal(year!.beginDate, dayStart(now.startOf('year')))
    assert.equal(year!.endDate, dayEnd(now.endOf('year')))
  })
})
