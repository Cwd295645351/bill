// https://nuxt.com/docs/api/configuration/nuxt-config
const siteUrl = process.env.NUXT_PUBLIC_SITE_URL || 'http://localhost:3000'

export default defineNuxtConfig({
  compatibilityDate: '2025-07-15',
  devtools: { enabled: true },
  // sitemap 须排在 content 前面，文章才能写入站点地图
  modules: ['@nuxtjs/sitemap', '@nuxt/content'],
  css: ['~/assets/css/main.css'],
  app: {
    head: {
      htmlAttrs: { lang: 'zh-CN' },
      title: '记亿由薪',
      // 页面 title 已含品牌名时不再追加，避免「… · 记亿由薪 · 记亿由薪」
      titleTemplate: (titleChunk?: string) => {
        const brand = '记亿由薪'
        if (!titleChunk || titleChunk === brand) return brand
        if (titleChunk.includes(brand)) return titleChunk
        return `${titleChunk} · ${brand}`
      },
      meta: [
        { charset: 'utf-8' },
        { name: 'viewport', content: 'width=device-width, initial-scale=1' },
        {
          name: 'description',
          content:
            '记亿由薪是面向个人、情侣、家庭和小团队的联合记账产品。共享账本按归属记账，公共开销按有效收入分摊并给出转账建议。电脑、手机浏览器和微信小程序都能用。',
        },
        { name: 'theme-color', content: '#1f6f5b' },
        { name: 'applicable-device', content: 'pc,mobile' },
        { name: 'renderer', content: 'webkit' },
        { name: 'force-rendering', content: 'webkit' },
        { property: 'og:image', content: '/og-default.svg' },
        { name: 'twitter:image', content: '/og-default.svg' },
      ],
      link: [
        { rel: 'icon', type: 'image/x-icon', href: '/favicon.ico' },
        { rel: 'icon', type: 'image/svg+xml', href: '/brand-mark.svg' },
        { rel: 'apple-touch-icon', href: '/brand-mark.svg' },
      ],
    },
  },
  runtimeConfig: {
    public: {
      siteUrl,
      // 备案号与联系邮箱只从环境变量注入，默认空，避免写入仓库
      icpNumber: '',
      policeNumber: '',
      contactEmail: '',
    },
  },
  site: {
    url: siteUrl,
    name: '记亿由薪',
    description:
      '记亿由薪是面向个人、情侣、家庭和小团队的联合记账产品。共享账本按归属记账，公共开销按有效收入分摊并给出转账建议。',
    defaultLocale: 'zh-CN',
    // 与 generate 产物 terms/index.html + Nginx 目录斜杠 301 对齐，避免 GSC「网页会自动重定向」
    trailingSlash: true,
  },
  experimental: {
    defaults: {
      nuxtLink: {
        trailingSlash: 'append',
      },
    },
  },
  sitemap: {
    // 错误页与草稿不进站点地图；已发布文章由 Content schema + 预渲染纳入
    exclude: ['/error', '/help/draft-example'],
    credits: false,
    defaults: {
      changefreq: 'weekly',
      priority: 0.7,
    },
  },
  nitro: {
    prerender: {
      crawlLinks: true,
      // 业务系统路径不在官网工程内，爬取时忽略
      ignore: ['/pc', '/pc/**', '/mobile', '/mobile/**', '/api', '/api/**', '/help/draft-example'],
      // 固定公开页；帮助文章由钩子扫描已发布 md；robots / sitemap 需显式列入
      routes: [
        '/',
        '/features',
        '/scenarios',
        '/help',
        '/about',
        '/privacy',
        '/terms',
        '/robots.txt',
        '/sitemap.xml',
      ],
    },
  },
  routeRules: {
    '/': { sitemap: { changefreq: 'weekly', priority: 1 } },
    '/features': { sitemap: { changefreq: 'weekly', priority: 0.9 } },
    '/scenarios': { sitemap: { changefreq: 'weekly', priority: 0.8 } },
    '/help': { sitemap: { changefreq: 'weekly', priority: 0.8 } },
    '/help/**': { sitemap: { changefreq: 'monthly', priority: 0.7 } },
    '/about': { sitemap: { changefreq: 'monthly', priority: 0.5 } },
    '/privacy': { sitemap: { changefreq: 'yearly', priority: 0.3 } },
    '/terms': { sitemap: { changefreq: 'yearly', priority: 0.3 } },
    '/pc/**': { prerender: false, robots: false },
    '/mobile/**': { prerender: false, robots: false },
    '/api/**': { prerender: false, robots: false },
  },
  hooks: {
    async 'prerender:routes'(ctx) {
      // 构建期扫描 content/help：已发布文章自动进入预渲染（持续发布无需改路由表）
      const { readdirSync, readFileSync, existsSync } = await import('node:fs')
      const { join } = await import('node:path')
      const dir = join(process.cwd(), 'content', 'help')
      if (!existsSync(dir)) return
      for (const file of readdirSync(dir)) {
        if (!file.endsWith('.md')) continue
        const raw = readFileSync(join(dir, file), 'utf8')
        if (!/^status:\s*已发布\s*$/m.test(raw)) continue
        const slug = file.replace(/\.md$/, '')
        ctx.routes.add(`/help/${slug}`)
      }
    },
  },
})
