<script setup lang="ts">
usePageSeo({ pageId: 'features' })

const features = [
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
    lead: '进入账本后，电脑网页右下角有「问」。用自然语言查询当前账本的花销、明细、预算和年度数据。',
    points: [
      '只读：不能改账、删账或改预算。越权或闲聊会被礼貌拒绝。',
      '回答会逐步打出。可以同时开多段对话，也可以随时停止生成。',
      '历史按账本保留。偏好（简洁或详细、总消费或总支出）只对当前账本生效。',
      '手机浏览器和微信小程序目前没有这个入口。',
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

const clients = [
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
    pc: '账本内只读查询，支持会话历史',
    h5: '无',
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

const steps = [
  { title: '注册', desc: '电脑、手机浏览器或微信小程序都可以。用户名只含英文和数字，密码至少 8 位并含大小写字母与数字。' },
  { title: '建账本', desc: '名称 3～10 位，可含中文、英文、数字和下划线。建好后会带上默认分类。' },
  { title: '记一笔', desc: '填写日期、类型、金额和归属人。电脑可用批量解析或截图，手机可用一句话或截图预填，核对后再保存。' },
  { title: '邀请一起记', desc: '由创建者生成邀请。对方登录后加入，就能在同一本账里记账。' },
]
</script>

<template>
  <div>
    <section class="section">
      <div class="container">
        <p class="eyebrow">功能说明</p>
        <h1>共享账本、分账结算与智能补记</h1>
        <p class="lead">
          记亿由薪是一套多人联合记账系统。日常补记、当年预算、计划和家庭资产，电脑、手机浏览器和微信小程序都能做。手机记一笔可用一句话或账单截图预填；类型配置、近五年趋势、归属构成、年度回顾、账本助手、导出和批量解析，请在电脑上操作。
        </p>
        <nav class="anchors" aria-label="功能锚点">
          <a v-for="item in features" :key="item.id" :href="`#${item.id}`">{{ item.title }}</a>
          <a href="#clients">三端差别</a>
        </nav>
      </div>
    </section>

    <section class="section section--tight" aria-labelledby="start-title">
      <div class="container">
        <h2 id="start-title">四步开始</h2>
        <ol class="steps">
          <li v-for="(step, index) in steps" :key="step.title" class="surface">
            <strong>{{ index + 1 }}. {{ step.title }}</strong>
            <span>{{ step.desc }}</span>
          </li>
        </ol>
      </div>
    </section>

    <section class="section section--tight" aria-labelledby="feature-list">
      <div class="container">
        <h2 id="feature-list" class="visually-hidden">功能列表</h2>
        <div class="stack">
          <article
            v-for="item in features"
            :id="item.id"
            :key="item.id"
            class="feature surface"
            :aria-labelledby="`${item.id}-title`"
          >
            <h2 :id="`${item.id}-title`">{{ item.title }}</h2>
            <p>{{ item.lead }}</p>
            <ul class="points">
              <li v-for="point in item.points" :key="point">{{ point }}</li>
            </ul>
            <p class="feature__links">
              <NuxtLink :to="item.help.to">{{ item.help.label }}</NuxtLink>
              ·
              <NuxtLink to="/scenarios">适用场景</NuxtLink>
            </p>
          </article>
        </div>
      </div>
    </section>

    <section id="clients" class="section section--tight" aria-labelledby="clients-title">
      <div class="container">
        <h2 id="clients-title">电脑、手机浏览器与微信小程序</h2>
        <p class="lead">
          三端注册字段相同。小程序注册成功会绑定当前微信并直接进入，之后可静默登录。手机浏览器使用账号密码，不走微信绑定。
        </p>
        <div class="table-scroll surface">
          <table class="matrix">
            <caption class="visually-hidden">三端能力对照</caption>
            <thead>
              <tr>
                <th scope="col">能力</th>
                <th scope="col">电脑网页</th>
                <th scope="col">手机浏览器</th>
                <th scope="col">微信小程序</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="row in clients" :key="row.ability">
                <th scope="row">{{ row.ability }}</th>
                <td>{{ row.pc }}</td>
                <td>{{ row.h5 }}</td>
                <td>{{ row.mini }}</td>
              </tr>
            </tbody>
          </table>
        </div>
        <p class="feature__links">
          <NuxtLink to="/help/which-client">怎么选一端来记</NuxtLink>
        </p>
      </div>
    </section>

    <section class="section">
      <div class="container">
        <ConversionCta label="立即开始" />
      </div>
    </section>
  </div>
</template>

<style scoped>
.anchors {
  display: flex;
  flex-wrap: wrap;
  gap: var(--space-3) var(--space-4);
  margin-top: var(--space-5);
}

.anchors a {
  color: var(--color-ink);
}

.steps {
  list-style: none;
  margin: 0;
  padding: 0;
  display: grid;
  gap: var(--space-4);
}

.steps li {
  padding: var(--space-4) var(--space-5);
}

.steps strong {
  display: block;
  margin-bottom: var(--space-2);
  color: var(--color-ink);
  font-family: var(--font-display);
}

.steps span {
  color: var(--color-muted);
}

.stack {
  display: grid;
  gap: var(--space-5);
}

.feature {
  padding: var(--space-6);
  scroll-margin-top: calc(var(--header-h) + 1rem);
}

.feature h2 {
  font-size: var(--text-xl);
}

.points {
  margin: 0;
  padding-left: 1.15rem;
  color: var(--color-muted);
}

.points li + li {
  margin-top: var(--space-2);
}

.feature__links {
  margin-top: var(--space-4);
  margin-bottom: 0;
  font-size: var(--text-sm);
}

#clients,
#start-title {
  scroll-margin-top: calc(var(--header-h) + 1rem);
}

.table-scroll {
  overflow-x: auto;
  margin-top: var(--space-5);
}

.matrix {
  width: 100%;
  min-width: 40rem;
  border-collapse: collapse;
  font-size: var(--text-sm);
}

.matrix th,
.matrix td {
  padding: 0.85rem 1rem;
  text-align: left;
  vertical-align: top;
  border-bottom: 1px solid var(--color-line);
}

.matrix thead th {
  color: var(--color-ink);
  font-weight: 600;
  background: var(--color-accent-soft);
}

.matrix tbody th {
  color: var(--color-ink);
  font-weight: 600;
  white-space: nowrap;
}

.matrix td {
  color: var(--color-muted);
}

.visually-hidden {
  position: absolute;
  width: 1px;
  height: 1px;
  padding: 0;
  margin: -1px;
  overflow: hidden;
  clip: rect(0, 0, 0, 0);
  border: 0;
}

@media (min-width: 700px) {
  .steps {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (min-width: 1100px) {
  .steps {
    grid-template-columns: repeat(4, minmax(0, 1fr));
  }
}
</style>
