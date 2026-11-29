# 数据模型：官网建设（SEO 友好、简洁大气）

## 实体 1：官网页面（SitePage）

### 字段

- `id`: 页面唯一标识（字符串）
- `slug`: 页面路径标识（字符串，唯一）
- `type`: 页面类型（首页 / 功能 / 场景 / 列表 / 文章 / 合规 / 关于 / 错误页）
- `title`: 页面标题（字符串，必填）
- `description`: 页面摘要（字符串，必填）
- `canonical`: 规范链接（字符串，必填；由站点根 URL + 路径拼接）
- `status`: 发布状态（草稿 / 已发布；与文章实体字段同名同义）
- `updatedAt`: 最近更新时间（日期时间）

### 规则

- `title + description` 不得在两个已发布页面上完全相同。
- `slug` 在已发布页面中必须唯一。
- `status = 已发布` 的页面必须包含可访问正文内容。
- `type = 错误页` 默认 `indexable = false`，不得进入站点地图。

## 实体 2：SEO 元信息（SeoMeta）

### 字段

- `pageId`: 关联页面标识
- `ogTitle`: 社交分享标题
- `ogDescription`: 社交分享摘要
- `robotsPolicy`: 抓取策略（允许/限制）
- `indexable`: 是否允许索引（布尔）

### 规则

- 公开页面默认 `indexable = true`，除非显式设为不索引。
- 被允许索引的页面必须在站点地图中可发现。

## 实体 3：内容文章（Article）

### 字段

- `id`: 文章唯一标识
- `slug`: 文章路径标识（唯一）
- `title`: 文章标题（必填）
- `summary`: 文章摘要（必填）
- `content`: 正文内容（必填）
- `category`: 主题分类（如 家庭记账/情侣记账/收支复盘）
- `publishedAt`: 发布时间
- `author`: 作者标识（可选）
- `status`: 状态（草稿 / 已发布）

### 规则

- `status = 已发布` 的文章必须在文章列表可见，并可通过详情路径访问。
- 已发布文章必须包含“继续阅读或相关主题”与“进入产品”导流区。
- 文章正文必须包含清晰标题层级，保证可读性与抓取语义。

## 实体 4：导航项（NavigationItem）

### 字段

- `id`: 导航项标识
- `label`: 导航文案
- `targetPath`: 目标路径
- `position`: 位置（顶部 / 底部）
- `order`: 排序值
- `visible`: 是否显示

### 规则

- 顶部导航必须覆盖首页、功能、场景、帮助中心、关于与行动入口。
- 底部信息区必须包含隐私政策、用户协议、联系信息入口；联系信息首期可用占位说明文案。

## 实体 5：转化入口（ConversionEntry）

### 字段

- `id`: 入口标识
- `label`: 入口文案（如 立即开始、登录）
- `sourcePageType`: 来源页面类型
- `targetSystem`: 目标系统（现有业务系统）
- `targetPath`: 跳转路径（统一为 `/pc/login`）

### 规则

- 首页首屏与收尾区必须至少各有一个转化入口。
- 文章详情页必须至少有一个转化入口。
- 「立即开始」与「登录」均指向 `/pc/login`。
- 转化入口失效时不得导致页面不可用，需可回到官网继续浏览，并给出可理解提示。

## 关系模型

- `SitePage` 1:1 `SeoMeta`
- `SitePage(type=文章)` 1:1 `Article`
- `SitePage` N:1 `NavigationItem`（页面可被多个导航项引用）
- `SitePage` 1:N `ConversionEntry`
