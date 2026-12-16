/** 构建期预渲染为绝对 Sitemap 地址，并排除登录后业务路径 */

export default defineEventHandler((event) => {
  const siteUrl = String(useRuntimeConfig().public.siteUrl || 'http://localhost:3000').replace(
    /\/$/,
    '',
  )
  setHeader(event, 'Content-Type', 'text/plain; charset=utf-8')
  return [
    'User-agent: *',
    'Allow: /',
    'Disallow: /pc/',
    'Disallow: /mobile/',
    'Disallow: /api/',
    '',
    `Sitemap: ${siteUrl}/sitemap.xml`,
    '',
  ].join('\n')
})
