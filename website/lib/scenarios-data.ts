import type { WebsiteLocale } from './i18n'

export interface ScenarioItem {
  title: string
  desc: string
  points: string[]
  help: { to: string; label: string }
}

export const scenarioItems: ScenarioItem[] = [
  {
    title: '个人记账',
    desc: '一个人用，也是同一套账本。把收入和分类支出记下来，年底才有材料可看。',
    points: [
      '支出归属自己，收入选自己。默认分类里已有餐饮、交通、住房、工资等，不够再在电脑上追加。',
      '按年给常花的类型设预算，用进度条看这个月是否偏快。年底在电脑上打开「年度回顾」，看结构和同比，不必自己翻全年明细。',
      '存款、理财和负债记在资产页，和日常流水分开，用来看净资产。',
    ],
    help: { to: '/help/yearly-review', label: '怎么做年度复盘' },
  },
  {
    title: '情侣共同记账',
    desc: '房租、餐饮、旅行放进同一本账。减少「谁付了、算不算共同」的反复对账。',
    points: [
      '谁付款，谁记账。一起吃饭，归属人选「全部」。',
      '一方给另一方买东西：记账人是付款的人，归属人选实际受益的人。这笔在结算里算受益人的支出。',
      '月末打开概览，按结算建议转账。收入差不多、又没配规则时，公共开支就是均分。',
    ],
    help: { to: '/help/couple-budget', label: '看一对具体例子' },
  },
  {
    title: '家庭共享账本',
    desc: '家人各自补记，讨论开销时有据可查。公共部分按大家的有效收入分，而不是只看谁刷的卡。',
    points: [
      '由一人创建账本，在电脑上按家里的习惯调整类型。需要时再配分账规则，例如把社保从收入里扣掉，或按共同出行天数扣减。',
      '创建者把邀请发给家人。对方登录后加入，就能记账。',
      '没有登录账号的长辈，可以在资产页另外加一个名字，用来登记他名下的存款或房产。',
    ],
    help: { to: '/help/family-shared-ledger', label: '家庭账本的约定' },
  },
  {
    title: '小团队费用分摊',
    desc: '合租、同行、临时小组把共同费用放进一本账。只让参与的人承担。',
    points: [
      '三个人的账里只有两个人吃饭，归属人勾选这两个人，第三个人不承担。',
      '全体一起的开销选「全部」。结算按当前成员计算，并逐行写出谁转给谁。',
      '适合小范围分摊。报销进度、类型配置、导出、批量解析和账单截图在电脑上操作；路上补记可用手机一句话或截图预填。',
    ],
    help: { to: '/help/how-settlement-works', label: '多人时结算怎么读' },
  },
]

export const scenarioItemsEn: ScenarioItem[] = [
  {
    title: 'Personal Tracking',
    desc: 'Works just as well for solo tracking, using the same ledger structure. Log income and categorized expenses so year-end reviews are easy.',
    points: [
      'Assign expenses and income to yourself. Default categories like Dining, Transport, Housing, and Salary are ready out of the box, and you can customize more on desktop.',
      'Set annual budgets for frequent categories and watch your pace with progress bars. At year-end, open Annual Review on desktop for structure and year-over-year comparisons.',
      'Track savings, investments, and liabilities separately in Family Assets to see your net worth clearly.',
    ],
    help: { to: '/en/help/yearly-review', label: 'How to run an annual review' },
  },
  {
    title: 'Couple Expense Splitting',
    desc: 'Keep rent, dining, and trips in one shared ledger—no more endless back-and-forth over who paid and whether it was shared.',
    points: [
      'Whoever pays records the entry. For shared meals, set Belongs To as "All".',
      'When one partner pays on behalf of the other, the payer is Recorded By and the recipient is Belongs To—the full amount counts toward the recipient in settlement.',
      'At month-end, open Overview and follow the settlement suggestion. With similar incomes and no deduction rules, shared expenses split evenly.',
    ],
    help: { to: '/en/help/couple-budget', label: 'See concrete couple examples' },
  },
  {
    title: 'Family Shared Ledger',
    desc: 'Every family member logs what they pay, keeping discussions grounded in facts. Shared costs split by effective income rather than whoever swiped the card.',
    points: [
      'One member creates the ledger and tailors categories on desktop. Add settlement rules when needed—such as deducting social security or shared travel days from income.',
      'The owner shares an invite code with family members; once they log in and join, they can record immediately.',
      'For older relatives without an account, add a standalone asset member name in Family Assets to track their savings or property.',
    ],
    help: { to: '/en/help/family-shared-ledger', label: 'Family ledger best practices' },
  },
  {
    title: 'Small Group Cost Splitting',
    desc: 'Roommates, travel buddies, or temporary groups can pool shared expenses in one ledger and charge only the people who participated.',
    points: [
      'If two out of three members share a meal, check only those two under Belongs To—the third member pays nothing.',
      'For group-wide costs, pick "All". Settlement calculates across all current members and lists every transfer line by line.',
      'Use desktop for reimbursement tracking, category setup, Excel export, and batch parsing; use mobile web or Mini Program on the go with one-sentence or screenshot pre-fill.',
    ],
    help: { to: '/en/help/how-settlement-works', label: 'How multi-member settlement works' },
  },
]

export function getScenarioItems(locale: WebsiteLocale = 'zh-CN'): ScenarioItem[] {
  return locale === 'en-US' ? scenarioItemsEn : scenarioItems
}
