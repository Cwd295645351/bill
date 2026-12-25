import { SiteLink as Link } from '@/components/SiteLink'
import { JsonLdScript } from '@/components/JsonLdScript'
import { PageChrome } from '@/components/SiteBreadcrumb'
import { pageJsonLdGraph } from '@/lib/json-ld'
import { buildPageMetadata } from '@/lib/page-metadata'
import { getSiteConfig } from '@/lib/site-config'
import { getSitePage } from '@/lib/site-pages'

export const metadata = buildPageMetadata({ pageId: 'privacy' })

export default function PrivacyPage() {
  const { siteUrl, contactEmail } = getSiteConfig()
  const page = getSitePage('privacy')
  const pageTitle = page?.title || '隐私政策'

  return (
    <PageChrome pathname="/privacy" pageTitle={pageTitle}>
      <JsonLdScript graph={pageJsonLdGraph({ siteUrl, pathname: '/privacy', pageTitle })} />
      <section className="section">
        <div className="container prose">
          <p className="eyebrow">合规</p>
          <h1>隐私政策</h1>
          <p>更新日期：2026-12-16</p>
          <p>
            记亿由薪重视你的个人信息与账本数据安全。本政策说明我们如何收集、使用与保护相关信息。浏览官网介绍内容时，无需登录。
          </p>
          <h2>我们收集的信息</h2>
          <p>
            当你注册并使用记账功能时，可能涉及账号信息（用户名、昵称、头像）、账本与成员、收支明细及可选票据照片、预算、计划、家庭资产、账本助手会话与偏好，登录时的安全验证信息，以及你主动提交用于智能补记的文本或账单截图。账单列表截图用于识别后默认不作为票据附件保存。仅浏览官网时，通常只会留下必要的访问日志类技术信息。
          </p>
          <h2>信息如何使用</h2>
          <p>
            我们仅将信息用于提供记账服务、保障系统安全、改进产品体验，以及履行法律法规要求的义务。
          </p>
          <p>
            当你使用智能补记、生成年度文字或账本助手时，提交的文本或账单截图可能被发送到第三方文字识别与大模型服务，用于生成草稿或回答。模型输出仅供参考，不会在你确认前写入账本。请勿在解析内容中上传与记账无关的敏感信息。
          </p>
          <h2>你的选择</h2>
          <p>
            如需访问、更正或删除相关信息，请通过邮箱联系
            {contactEmail ? (
              <>
                ：<a href={`mailto:${contactEmail}`}>{contactEmail}</a>
              </>
            ) : null}
            。
          </p>
          <p>
            <Link href="/terms">查看用户协议</Link>
            {' · '}
            <Link href="/">返回首页</Link>
          </p>
        </div>
      </section>
    </PageChrome>
  )
}
