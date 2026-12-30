import type { WebsiteLocale } from './i18n'

/** 首页常见问题：页面展示与 FAQ 结构化数据共用 */

export interface HomeFaqItem {
  q: string
  a: string
}

export const homeFaqItems: HomeFaqItem[] = [
  {
    q: '记亿由薪是什么？',
    a: '记亿由薪是一套多人联合记账系统。个人、情侣、家庭和小团队可以共用账本：支出按归属记录，公共开销按有效收入分摊，并直接给出转账建议。',
  },
  {
    q: '需要登录才能浏览官网吗？',
    a: '不需要。介绍和帮助文章可以直接看。要建账本、记账，再登录或注册。',
  },
  {
    q: '电脑、手机和微信小程序都能用吗？',
    a: '可以，三端账号规则相同。电脑网页功能最全，包括类型与分账规则、近五年趋势、归属构成、年度回顾、导出 Excel、批量解析和账单截图。电脑和手机浏览器都支持账本助手，微信小程序暂不支持。手机浏览器和微信小程序适合日常记账、看收支概览、管当年预算和计划、登记家庭资产；记一笔时可用一句话或账单截图预填。',
  },
  {
    q: '一句话或截图解析会直接入账吗？',
    a: '不会。解析只生成草稿，要核对金额、日期、类型和归属后再保存。电脑上是核对表后批量保存；手机上预填表单，确认后才写入流水。',
  },
  {
    q: '账本助手能帮我改账吗？',
    a: '不能。进入账本后，电脑右下角「问」或手机浏览器顶部「助手」可以查询花销、明细、预算、年度、结算、资产与计划；分类等问题旁会出与概览、预算页同配色的结构图。不能改账或改预算。微信小程序暂不支持。',
  },
  {
    q: '共同开支是按人头对半吗？',
    a: '按全体成员的有效收入比例分。收入相同、又没有扣减规则时，就是均分。只有其中几个人参与时，勾选这几个人，其他人不用承担。概览会写出转账建议，例如「乙 → 甲 转 100.00 元」。',
  },
  {
    q: '家庭资产和日常记账记在一起吗？',
    a: '两边分开记。资产记的是存款、理财、房产和负债现在值多少；记账记的是日常收支。资产不会自动写入收支，也不参加分账。',
  },
  {
    q: '预算超了还能记吗？计划里的东西会自动入账吗？',
    a: '预算只做提醒，超支后仍可记账。计划只是备忘，实际花钱要再到记账页记一笔。',
  },
  {
    q: '「立即开始」会跳到哪里？',
    a: '进入电脑端登录页。已有账号可以直接登录，也可以在同一页注册。手机浏览器请打开 /mobile/，微信里使用小程序。',
  },
]

export const homeFaqItemsEn: HomeFaqItem[] = [
  {
    q: 'What is PayNote?',
    a: 'PayNote is a shared expense tracker for individuals, couples, families, and small groups. Members share a ledger, track who owns each expense, split shared costs by effective income, and get clear settlement suggestions.',
  },
  {
    q: 'Do I need to log in to browse the website?',
    a: 'No. All product guides and Help Center articles are publicly accessible. You only need to log in or sign up when you want to create a ledger and record transactions.',
  },
  {
    q: 'Can I use PayNote on desktop, mobile web, and WeChat Mini Program?',
    a: 'Yes, all three clients share the same account rules. Desktop web offers the full feature set, including category and settlement rules, 5-year trends, ownership breakdown, Annual Review, Excel export, batch parsing, and bill screenshots. Both desktop and mobile web support Ledger Assistant (not yet available in the WeChat Mini Program). Mobile web and the Mini Program cover everyday recording, Overview, current-year Budgets, Plans, Family Assets, and one-sentence or screenshot pre-fill.',
  },
  {
    q: 'Does smart text or screenshot parsing save records automatically?',
    a: 'No. Parsing only creates drafts so you can verify the amount, date, category, and owner before saving. On desktop you review a table and save in batch; on mobile it pre-fills the form and only writes to the ledger after you confirm.',
  },
  {
    q: 'Can Ledger Assistant edit or delete my records?',
    a: 'No. Inside a ledger, click "Ask" at the bottom-right on desktop or "Assistant" at the top of mobile web pages to ask read-only questions about spending, records, budgets, annual data, settlement, assets, and plans, complete with breakdown charts matching Overview and Budget colors. It cannot edit records or budgets. Not yet available in the WeChat Mini Program.',
  },
  {
    q: 'Are shared expenses always split 50/50?',
    a: 'Shared expenses ("All") are split proportionally by each member\'s effective income. When incomes are equal and no deduction rules apply, the split is equal. When only certain members participate, select just those members and others will not be charged. Overview outputs explicit transfer suggestions such as "Member B → Member A: ¥100.00".',
  },
  {
    q: 'Are Family Assets mixed with daily income and expenses?',
    a: 'No, they are tracked separately. Family Assets track the current value of savings, investments, property, and liabilities, while Records track daily cash flow. Assets never automatically create expense records or affect settlement.',
  },
  {
    q: 'Can I still record expenses after exceeding a budget? Do Plans auto-record?',
    a: 'Budgets are reminders only—going over budget never blocks new records. Plans are memos for upcoming purchases or to-dos; when you actually spend money, add an expense in Records.',
  },
  {
    q: 'Where does "Get Started" take me?',
    a: 'It opens the desktop web login page, where you can log in or sign up. On a phone browser, open /mobile/ (Mobile Web), or use the WeChat Mini Program inside WeChat.',
  },
]

export function getHomeFaqItems(locale: WebsiteLocale = 'zh-CN'): HomeFaqItem[] {
  return locale === 'en-US' ? homeFaqItemsEn : homeFaqItems
}
