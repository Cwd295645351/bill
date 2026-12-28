import { SiteLink as Link } from '@/components/SiteLink'
import { ConversionCta } from '@/components/ConversionCta'
import { JsonLdScript } from '@/components/JsonLdScript'
import { PageChrome } from '@/components/SiteBreadcrumb'
import { clientMatrix, featureItems, startSteps } from '@/lib/features-data'
import { pageJsonLdGraph } from '@/lib/json-ld'
import { buildPageMetadata } from '@/lib/page-metadata'
import { getSiteConfig } from '@/lib/site-config'
import { getSitePage } from '@/lib/site-pages'

export const metadata = buildPageMetadata({ pageId: 'features' })

export default function FeaturesPage() {
  const { siteUrl } = getSiteConfig()
  const page = getSitePage('features')
  const pageTitle = page?.title || '功能'

  return (
    <PageChrome pathname="/features" pageTitle={pageTitle}>
      <JsonLdScript graph={pageJsonLdGraph({ siteUrl, pathname: '/features', pageTitle })} />
      <section className="section">
        <div className="container">
          <p className="eyebrow">功能说明</p>
          <h1>共享账本、分账结算与智能补记</h1>
          <p className="lead">
            记亿由薪是一套多人联合记账系统。日常补记、当年预算、计划和家庭资产，电脑、手机浏览器和微信小程序都能做。手机记一笔可用一句话或账单截图预填。电脑和手机浏览器都支持账本助手，微信小程序暂不支持。类型配置、近五年趋势、归属构成、年度回顾、导出和批量解析，请在电脑上操作。
          </p>
          <nav className="anchors" aria-label="功能锚点">
            {featureItems.map((item) => (
              <a key={item.id} href={`#${item.id}`}>
                {item.title}
              </a>
            ))}
            <a href="#clients">三端差别</a>
          </nav>
        </div>
      </section>

      <section className="section section--tight" aria-labelledby="start-title">
        <div className="container">
          <h2 id="start-title">四步开始</h2>
          <ol className="steps">
            {startSteps.map((step, index) => (
              <li key={step.title} className="surface">
                <strong>
                  {index + 1}. {step.title}
                </strong>
                <span>{step.desc}</span>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section className="section section--tight" aria-labelledby="feature-list">
        <div className="container">
          <h2 id="feature-list" className="visually-hidden">
            功能列表
          </h2>
          <div className="stack">
            {featureItems.map((item) => (
              <article
                key={item.id}
                id={item.id}
                className="feature surface"
                aria-labelledby={`${item.id}-title`}
              >
                <h2 id={`${item.id}-title`}>{item.title}</h2>
                <p>{item.lead}</p>
                <ul className="points">
                  {item.points.map((point) => (
                    <li key={point}>{point}</li>
                  ))}
                </ul>
                <p className="feature__links">
                  <Link href={item.help.to}>{item.help.label}</Link>
                  {' · '}
                  <Link href="/scenarios">适用场景</Link>
                </p>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section id="clients" className="section section--tight" aria-labelledby="clients-title">
        <div className="container">
          <h2 id="clients-title">电脑、手机浏览器与微信小程序</h2>
          <p className="lead">
            三端注册字段相同。小程序注册成功会绑定当前微信并直接进入，之后可静默登录。手机浏览器使用账号密码，不走微信绑定。
          </p>
          <div className="table-scroll surface">
            <table className="matrix">
              <caption className="visually-hidden">三端能力对照</caption>
              <thead>
                <tr>
                  <th scope="col">能力</th>
                  <th scope="col">电脑网页</th>
                  <th scope="col">手机浏览器</th>
                  <th scope="col">微信小程序</th>
                </tr>
              </thead>
              <tbody>
                {clientMatrix.map((row) => (
                  <tr key={row.ability}>
                    <th scope="row">{row.ability}</th>
                    <td>{row.pc}</td>
                    <td>{row.h5}</td>
                    <td>{row.mini}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="feature__links">
            <Link href="/help/which-client">怎么选一端来记</Link>
          </p>
        </div>
      </section>

      <section className="section">
        <div className="container">
          <ConversionCta label="立即开始" />
        </div>
      </section>
    </PageChrome>
  )
}
