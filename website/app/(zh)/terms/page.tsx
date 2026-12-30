import { SiteLink as Link } from '@/components/SiteLink'
import { JsonLdScript } from '@/components/JsonLdScript'
import { PageChrome } from '@/components/SiteBreadcrumb'
import { pageJsonLdGraph } from '@/lib/json-ld'
import { buildPageMetadata } from '@/lib/page-metadata'
import { getSiteConfig } from '@/lib/site-config'
import { getSitePage } from '@/lib/site-pages'

export const metadata = buildPageMetadata({ pageId: 'terms' })

export default function TermsPage() {
  const { siteUrl } = getSiteConfig()
  const page = getSitePage('terms')
  const pageTitle = page?.title || '用户协议'

  return (
    <PageChrome pathname="/terms" pageTitle={pageTitle}>
      <JsonLdScript graph={pageJsonLdGraph({ siteUrl, pathname: '/terms', pageTitle })} />
      <section className="section">
        <div className="container prose">
          <p className="eyebrow">合规</p>
          <h1>用户协议</h1>
          <p>更新日期：2026-12-28</p>
          <p>
            欢迎使用记亿由薪。访问官网或注册使用本产品，即表示你理解并同意遵守本协议及相关规则。
          </p>
          <h2>服务说明</h2>
          <p>
            官网提供产品介绍与帮助内容。登录后可使用账本、记账、概览分账、预算、计划与家庭资产，以及电脑端的年度回顾，还有电脑与手机浏览器上的账本助手（微信小程序暂不支持）。智能补记生成的草稿须经你核对后才会写入账本；模型输出仅供参考，金额以账本内数字为准。电脑网页、手机浏览器与微信小程序的可用范围，以产品内实际提供的功能为准。
          </p>
          <h2>账号与责任</h2>
          <p>
            你应妥善保管账号凭证，并对账号下的操作负责。请勿利用本服务从事违法或侵害他人权益的行为。
          </p>
          <h2>协议更新</h2>
          <p>我们可能适时更新本协议。更新后将在本页面公示，继续使用服务即视为接受更新后的条款。</p>
          <p>
            <Link href="/privacy">查看隐私政策</Link>
            {' · '}
            <Link href="/">返回首页</Link>
          </p>
        </div>
      </section>
    </PageChrome>
  )
}
