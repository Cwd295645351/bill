import type { WebsiteLocale } from './i18n'

export interface FeatureItem {
  id: string
  title: string
  lead: string
  points: string[]
  help: { to: string; label: string }
}

export interface ClientMatrixRow {
  ability: string
  pc: string
  h5: string
  mini: string
}

export interface StartStep {
  title: string
  desc: string
}

export const featureItems: FeatureItem[] = [
  {
    id: 'ledger',
    title: '共享账本',
    lead: '账本是记账的容器。一个账号可以拥有多本账，也可以加入别人分享的账本。不同账本的成员、类型、预算、计划和明细互不影响。',
    points: [
      '新建时自动带上一套支出类型、收入类型和支付方式。创建者可以在电脑的「账本信息」里改名称、看成员，并增删改、隐藏类型。',
      '只有创建者能生成邀请。分享码约 30 分钟有效，对方登录后粘贴即可加入。',
      '创建者可以改账本名称。加入者可以记账，也可以退出账本。创建者不能退出；要结束这本账，需要删除账本。',
      '人还在账本里时，只能改、删自己录入的明细。记账人已经离开时，创建者可以改或删除。',
    ],
    help: { to: '/help/family-shared-ledger', label: '家庭账本怎么一起记' },
  },
  {
    id: 'records',
    title: '记账与归属',
    lead: '每条明细是支出或收入。记账人是实际录入的账号，系统自动记下，不能改。归属人是这笔钱算在谁头上。',
    points: [
      '支出可以归属一名成员、多名成员，或选「全部」。选「全部」视为公共账；把所有人勾上并不等于「全部」，以后新成员加入时，这笔仍只在当时勾选的人之间分。',
      '收入只能归属一名成员。',
      '电脑上可为支出标记报销进度，并附最多 9 张票据照片。按当前筛选条件可以导出 Excel。',
      '电脑可用批量解析或账单截图一次读成多条；手机可用一句话或截图预填。都要核对后再保存，不会直接入账。',
    ],
    help: { to: '/help/couple-budget', label: '归属人怎么选' },
  },
  {
    id: 'smart-record',
    title: '智能补记',
    lead: '聊天记录、账单截图或一句话，都可以先解析成草稿。核对金额、日期、类型和归属后再保存，不会直接入账。',
    points: [
      '电脑：把多行文本交给「批量解析」，或选 1～9 张微信/支付宝账单列表截图，结果进同一张核对表，再批量保存。',
      '手机浏览器和微信小程序：记一笔时可切到「一句话解析」或「账单截图」。只有一条时预填表单；多条时先列草稿，逐条确认。',
      '解析不会改归属人，默认沿用打开表单时的规则，不对请手改。保存后的明细不附带这些截图。',
      '智能能力有每日次数上限，与年度文字、账本助手共用。未配置或次数用完时可改回手工填写。',
    ],
    help: { to: '/help/smart-record', label: '一句话和截图怎么用' },
  },
  {
    id: 'overview',
    title: '概览与分账',
    lead: '选定时间后看总支出、总投资、总消费和总收入。类型为「基金」的支出计入总投资，不计入总消费。「爱的基金」仍算在总消费里。',
    points: [
      '归属「全部」的公共支出，按全体当前成员的有效收入比例分摊，并给出转账建议。两人时通常是一方转给另一方；三人及以上逐行列出。',
      '有效收入 = 收入 − 启用中的规则扣减。规则可以是「数量 × 单价」，或从收入里扣掉某类支出。没配规则、或有效收入都按 0 计时，当前成员均分。',
      '代付全额算在归属人头上，不管谁付的款。只有部分成员参与的支出，只在被勾选的人之间分。',
      '电脑端概览另有近五年各分类对比，以及按记账归属叠起来的支出类型柱状图；悬停某一类型可对照各年或各归属层的金额。',
    ],
    help: { to: '/help/how-settlement-works', label: '看懂结算建议' },
  },
  {
    id: 'yearly',
    title: '年度回顾',
    lead: '电脑网页单独提供「年度回顾」：按一个自然年看总量、同比、分类、成员负担、各月和规则洞察。近五年对比和归属构成仍在概览。',
    points: [
      '打开后默认今年，可以改选更早的年份。没有记账的年份也能打开，各项为 0。',
      '总消费口径与概览一致：总支出减去类型为「基金」的投资；「爱的基金」仍算总消费。',
      '规则洞察只在达到条件时出现，例如某类预算偏紧、某月消费明显高于均值。洞察陈述事实，不改账。',
      '可选择生成 3 到 5 段年度文字，只供阅读，金额以页面数字为准。手机端没有这个入口。',
    ],
    help: { to: '/help/yearly-review', label: '年度复盘看哪几页' },
  },
  {
    id: 'assistant',
    title: '账本助手',
    lead: '进入账本后，电脑网页右下角有「问」，手机浏览器在账本内 5 个主页面顶部有「助手」。用自然语言查询当前账本的花销、明细、预算、年度、结算、资产与计划。',
    points: [
      '只读：不能改账、删账或改预算。越权或闲聊会被礼貌拒绝。',
      '分类、四笔钱在回答旁出饼图，近几月与成员净额出柱状对比；配色与概览、预算页饼图一致。金额以页面为准。',
      '回答会逐步打出。可以同时开多段对话，也可以随时停止生成。',
      '历史按账本保留。偏好（简洁或详细、总消费或总支出）只对当前账本生效，电脑与手机浏览器共享。',
      '微信小程序目前没有这个入口。',
    ],
    help: { to: '/help/ledger-assistant', label: '助手能问什么、不能问什么' },
  },
  {
    id: 'budget',
    title: '年度预算',
    lead: '预算按自然年、按支出类型设定。打开页面即看当年：年度预算、已发生支出，以及每一类的花费进度。',
    points: [
      '进度从宽裕到接近上限，用颜色区分。条最多画到 100%，超支后花费数字仍会大于预算。',
      '预算只做提醒，不会阻止继续记账。',
      '点开某一类，会跳到记账页，并筛出该类型、当年的明细。',
      '电脑、手机浏览器和微信小程序都可以查看和管理当年预算。',
    ],
    help: { to: '/help/budget-plan-and-assets', label: '预算、计划和资产的差别' },
  },
  {
    id: 'plan',
    title: '计划',
    lead: '用来记想买的东西或待办事项，按高、中、低优先级排列。三端数据一致，只是电脑横排、手机竖排。',
    points: [
      '计划不会自动变成一笔记账。买完或办完后，请到记账页另记一笔支出。',
      '可以改标题、内容和优先级，也可以删除。删除后不能自行恢复。',
    ],
    help: { to: '/help/budget-plan-and-assets', label: '计划为什么不自动入账' },
  },
  {
    id: 'assets',
    title: '家庭资产',
    lead: '登记家里的存款、理财、房产、别人欠的钱，以及房贷这类负债，看它们现在值多少、以前怎么变。资产按当前账本分开。',
    points: [
      '总资产是非负债的金额之和，总负债只统计类型为「负债」的金额，净资产 = 总资产 − 总负债。',
      '可以用四笔钱（活钱、稳健、长期、保险）再看一遍结构。负债不进入四笔钱。',
      '账本成员默认也是资产成员。没有登录账号的家人可以另外添加，用来登记他名下的资产。',
      '资产金额不会自动变成收支明细，也不参与概览分账。资产组成在电脑端查看。',
    ],
    help: { to: '/help/budget-plan-and-assets', label: '家庭资产怎么用' },
  },
]

export const featureItemsEn: FeatureItem[] = [
  {
    id: 'ledger',
    title: 'Shared Ledgers',
    lead: 'A ledger is an independent workspace for your finances. One account can own multiple ledgers and join shared ones—members, categories, budgets, plans, and records stay isolated per ledger.',
    points: [
      'Every new ledger starts with default expense categories, income categories, and payment methods. Owners can rename the ledger, view members, and add, edit, or hide categories in Ledger Settings on desktop.',
      'Only the owner can generate an invite code. Codes expire in about 30 minutes; invitees paste the code after logging in to join.',
      'Owners can rename the ledger; joined members can record entries or leave anytime. Owners cannot leave—to close a ledger, delete it.',
      'While a member is in the ledger, they can only edit or delete entries they recorded. If a recorder has left, the owner can edit or remove those entries.',
    ],
    help: { to: '/en/help/family-shared-ledger', label: 'How to run a family shared ledger' },
  },
  {
    id: 'records',
    title: 'Records & Ownership',
    lead: 'Every entry is an expense or income. Recorded By is automatically set to the account that logged it and cannot be changed; Belongs To defines who owns the cost.',
    points: [
      'Expenses can belong to one member, multiple selected members, or "All". Selecting "All" marks a shared cost; checking every individual member is not the same as "All" because future members will only be included in "All" entries.',
      'Income can only belong to a single member.',
      'On desktop, mark reimbursement status on expenses, attach up to 9 receipt photos, and export filtered records to Excel.',
      'Use batch text parsing or bill screenshots on desktop, or one-sentence / screenshot pre-fill on mobile—always review drafts before saving.',
    ],
    help: { to: '/en/help/couple-budget', label: 'How to choose Belongs To' },
  },
  {
    id: 'smart-record',
    title: 'Smart Entry',
    lead: 'Turn chat notes, bill screenshots, or a single sentence into editable drafts. Verify amounts, dates, categories, and owners before saving—nothing posts automatically.',
    points: [
      'Desktop: paste multi-line text into Batch Parse, or upload 1–9 WeChat/Alipay bill list screenshots into a single review table and save in batch.',
      'Mobile web & WeChat Mini Program: switch between Manual Entry, One-Sentence Parse, and Bill Screenshot. Single items pre-fill the form; multiple items queue up for confirmation.',
      'Parsing never overrides Belongs To—it keeps your current form default so you can adjust it manually. Uploaded list screenshots are not saved as attachments.',
      'Smart features share a daily quota with annual narrative generation and Ledger Assistant. You can always fall back to manual entry.',
    ],
    help: { to: '/en/help/smart-record', label: 'How to use text and screenshot entry' },
  },
  {
    id: 'overview',
    title: 'Overview & Settlement',
    lead: 'Pick any date range to see Total Expense, Total Investment, Total Spending, and Total Income. Expenses categorized as "Fund" count toward Total Investment rather than Total Spending.',
    points: [
      'Shared expenses assigned to "All" are split proportionally by each current member\'s effective income, producing clear transfer suggestions line by line.',
      'Effective Income = Income − active rule deductions (either Quantity × Unit Price or deducting a specific expense category). With no rules or zero effective income, members split equally.',
      'Payments made on behalf of another member count 100% toward the owner regardless of who paid. Partial-group expenses split only among the checked members.',
      'Desktop Overview adds a 5-year category comparison and a stacked ownership breakdown chart per expense category.',
    ],
    help: { to: '/en/help/how-settlement-works', label: 'How to read settlement suggestions' },
  },
  {
    id: 'yearly',
    title: 'Annual Review',
    lead: 'Available on desktop web, Annual Review summarizes a full calendar year: totals, year-over-year changes, categories, member share, monthly breakdown, and rule-based insights.',
    points: [
      'Defaults to the current year and lets you switch to earlier years; empty years still open cleanly with zeros.',
      'Uses the same Total Spending definition as Overview (Total Expense minus "Fund" investments).',
      'Rule-based insights appear only when triggered—for example, a tight budget or a spike month—stating facts without altering records.',
      'Optionally generate a 3–5 paragraph annual narrative for reading; always rely on the page figures as the source of truth.',
    ],
    help: { to: '/en/help/yearly-review', label: 'Which pages to check for year-end review' },
  },
  {
    id: 'assistant',
    title: 'Ledger Assistant',
    lead: 'Inside a ledger, click "Ask" at the bottom-right on desktop or "Assistant" at the top of the 5 main mobile web tabs to query spending, records, budgets, annual data, settlement, assets, and plans in plain language.',
    points: [
      'Strictly read-only: cannot edit or delete records or budgets. Out-of-scope or write requests are politely declined.',
      'Displays pie charts for categories and Four Buckets, and bar charts for recent months and member net balances using the exact same palette as Overview and Budgets.',
      'Streams answers incrementally, supports multiple concurrent conversations, and lets you stop generation anytime.',
      'History and preferences (concise vs. detailed, Total Spending vs. Total Expense) are scoped per ledger and synced between desktop and mobile web.',
      'Not yet available in the WeChat Mini Program.',
    ],
    help: { to: '/en/help/ledger-assistant', label: 'What Ledger Assistant can and cannot do' },
  },
  {
    id: 'budget',
    title: 'Annual Budgets',
    lead: 'Set annual budgets per expense category by calendar year. Immediately see your total annual budget, spent amount, and progress per category.',
    points: [
      'Progress bars shift color as spending approaches or exceeds the cap; bars stop at 100% while the spent figure continues counting accurately.',
      'Budgets are reminders only and never block recording new expenses.',
      'Click any category card to jump straight to Records filtered by that category and year.',
      'View and manage current-year budgets across desktop, mobile web, and WeChat Mini Program.',
    ],
    help: { to: '/en/help/budget-plan-and-assets', label: 'Budgets vs. Plans vs. Family Assets' },
  },
  {
    id: 'plan',
    title: 'Plans',
    lead: 'Capture upcoming purchases or financial to-dos with High, Medium, and Low priorities. Data stays synced across all three clients.',
    points: [
      'Plans never turn into expense records automatically. Once purchased, add an actual expense in Records.',
      'Edit titles, notes, and priorities anytime, or delete completed items (deletions cannot be undone).',
    ],
    help: { to: '/en/help/budget-plan-and-assets', label: 'Why Plans do not auto-record' },
  },
  {
    id: 'assets',
    title: 'Family Assets',
    lead: 'Record savings, investments, real estate, receivables, and liabilities like mortgages to track net worth and historical changes per ledger.',
    points: [
      'Total Assets sums all non-liability items; Total Liabilities sums "Liability" items; Net Worth = Total Assets − Total Liabilities.',
      'Inspect non-liability structure through the Four Buckets (Cash, Stable, Long-term, Insurance); liabilities are excluded.',
      'Ledger members are asset members by default, and you can add extra names for family members without accounts.',
      'Asset balances never create daily income/expense records and never affect settlement. Asset Composition is available on desktop.',
    ],
    help: { to: '/en/help/budget-plan-and-assets', label: 'How to use Family Assets' },
  },
]

export const clientMatrix: ClientMatrixRow[] = [
  {
    ability: '记账与查询',
    pc: '完整。可标报销、附照片、导出 Excel、批量解析与账单截图',
    h5: '可新增、查询、编辑、删除；一句话 / 账单截图预填',
    mini: '可新增、查询、编辑、删除；一句话 / 账单截图预填',
  },
  {
    ability: '概览与结算',
    pc: '含近五年趋势和归属构成',
    h5: '按月或按年看汇总、结算和支出结构',
    mini: '按月或按年看汇总、结算和支出结构',
  },
  {
    ability: '年度回顾',
    pc: '按自然年看总量、同比、洞察，可生成年度文字',
    h5: '无',
    mini: '无',
  },
  {
    ability: '账本助手',
    pc: '账本内只读查询，支持会话历史与偏好',
    h5: '账本内只读查询，支持会话历史与偏好',
    mini: '无',
  },
  {
    ability: '预算与计划',
    pc: '可管理',
    h5: '可管理当年预算和全部计划',
    mini: '可管理当年预算和全部计划',
  },
  {
    ability: '家庭资产',
    pc: '另含资产组成',
    h5: '总览、四笔钱、月历、趋势、养老、盘点',
    mini: '总览、四笔钱、月历、趋势、养老、盘点',
  },
  {
    ability: '类型与分账规则',
    pc: '创建者可配置',
    h5: '不可配置',
    mini: '不可配置',
  },
  {
    ability: '邀请加入',
    pc: '创建者复制分享码',
    h5: '创建者复制邀请码',
    mini: '微信分享，或复制邀请码',
  },
]

export const clientMatrixEn: ClientMatrixRow[] = [
  {
    ability: 'Records & Search',
    pc: 'Full: reimbursement tags, receipt photos, Excel export, batch parse & bill screenshots',
    h5: 'Add, search, edit, delete; one-sentence & bill screenshot pre-fill',
    mini: 'Add, search, edit, delete; one-sentence & bill screenshot pre-fill',
  },
  {
    ability: 'Overview & Settlement',
    pc: 'Includes 5-year trends and ownership breakdown',
    h5: 'Monthly or yearly totals, settlement, and spending breakdown',
    mini: 'Monthly or yearly totals, settlement, and spending breakdown',
  },
  {
    ability: 'Annual Review',
    pc: 'Calendar-year totals, YoY, insights, optional narrative',
    h5: 'Not available',
    mini: 'Not available',
  },
  {
    ability: 'Ledger Assistant',
    pc: 'Read-only queries with conversation history & preferences',
    h5: 'Read-only queries with conversation history & preferences',
    mini: 'Not available',
  },
  {
    ability: 'Budgets & Plans',
    pc: 'Full management',
    h5: 'Current-year budgets and all plans',
    mini: 'Current-year budgets and all plans',
  },
  {
    ability: 'Family Assets',
    pc: 'Also includes Asset Composition',
    h5: 'Overview, Four Buckets, Calendar, Trends, Retirement, Check-ins',
    mini: 'Overview, Four Buckets, Calendar, Trends, Retirement, Check-ins',
  },
  {
    ability: 'Categories & Rules',
    pc: 'Configurable by ledger owner',
    h5: 'Not configurable',
    mini: 'Not configurable',
  },
  {
    ability: 'Member Invites',
    pc: 'Owner copies invite code',
    h5: 'Owner copies invite code',
    mini: 'WeChat share card or copy invite code',
  },
]

export const startSteps: StartStep[] = [
  { title: '注册', desc: '电脑、手机浏览器或微信小程序都可以。用户名只含英文和数字，密码至少 8 位并含大小写字母与数字。' },
  { title: '建账本', desc: '名称 3～10 位，可含中文、英文、数字和下划线。建好后会带上默认分类。' },
  { title: '记一笔', desc: '填写日期、类型、金额和归属人。电脑可用批量解析或截图，手机可用一句话或截图预填，核对后再保存。' },
  { title: '邀请一起记', desc: '由创建者生成邀请。对方登录后加入，就能在同一本账里记账。' },
]

export const startStepsEn: StartStep[] = [
  {
    title: 'Sign Up',
    desc: 'Register on desktop web, mobile web, or WeChat Mini Program. Usernames use letters and numbers; passwords require 8+ characters with uppercase, lowercase, and digits.',
  },
  {
    title: 'Create a Ledger',
    desc: 'Pick a name (3–10 characters: letters, numbers, underscores, or Chinese). Default categories are added automatically.',
  },
  {
    title: 'Add a Record',
    desc: 'Fill in date, category, amount, and owner—or draft faster with batch parsing, one-sentence entry, or bill screenshots, then verify and save.',
  },
  {
    title: 'Invite Members',
    desc: 'Generate an invite code as the owner. Once others log in and join, everyone tracks in the same ledger.',
  },
]

export function getFeatureItems(locale: WebsiteLocale = 'zh-CN'): FeatureItem[] {
  return locale === 'en-US' ? featureItemsEn : featureItems
}

export function getClientMatrix(locale: WebsiteLocale = 'zh-CN'): ClientMatrixRow[] {
  return locale === 'en-US' ? clientMatrixEn : clientMatrix
}

export function getStartSteps(locale: WebsiteLocale = 'zh-CN'): StartStep[] {
  return locale === 'en-US' ? startStepsEn : startSteps
}
