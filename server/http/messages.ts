import type { Locale } from './locale'

const EXACT_MESSAGES: Record<string, string> = {
  // 通用与校验
  '参数不正确': 'Invalid parameter',
  'id不能为空': 'ID is required',
  '账本id不能为空': 'Ledger ID is required',
  '计划id不能为空': 'Plan ID is required',
  '规则ID不能为空': 'Rule ID is required',
  '年份不能为空': 'Year is required',
  '年份不正确': 'Invalid year',
  '年份不合法': 'Invalid year',
  '时区不正确': 'Invalid timezone',
  'code不能为空': 'Code is required',
  'userId不能为空': 'User ID is required',
  '查询成功': 'Query succeeded',
  '查询失败': 'Query failed',
  '查找成功': 'Found',
  '查看成功': 'Loaded',
  '获取成功': 'Loaded',
  '创建成功': 'Created',
  '创建失败': 'Failed to create',
  '新增成功': 'Added',
  '新增失败': 'Failed to add',
  '更新成功': 'Updated',
  '更新失败': 'Failed to update',
  '编辑成功': 'Updated',
  '编辑失败': 'Failed to update',
  '保存成功': 'Saved',
  '删除成功': 'Deleted',
  '删除失败': 'Failed to delete',
  '切换成功': 'Switched',
  '上传成功': 'Uploaded',
  '导入成功': 'Imported',
  '导入失败': 'Failed to import',
  '刷新成功': 'Refreshed',
  '移除成功': 'Removed',
  '退出成功': 'Left ledger',
  '登录成功': 'Logged in',
  '登出成功': 'Logged out',
  '注册成功': 'Signed up',
  '注册失败': 'Sign up failed',
  '绑定成功': 'WeChat linked',
  '解析成功': 'Parsed',
  '批量解析成功': 'Batch parsed',
  '批量新增成功': 'Batch added',
  '批量新增失败': 'Batch add failed',
  '盘点成功': 'Check-in saved',
  '生成邀请码成功': 'Invite code generated',
  '生成邀请码失败': 'Failed to generate invite code',
  '加入账本成功': 'Joined ledger',
  '加入账本失败': 'Failed to join ledger',
  '更新密钥成功': 'Encryption key updated',
  '更新密钥失败': 'Failed to update encryption key',
  '系统异常,请稍后再试': 'System error, please try again later',
  '上传总大小超限，请缩小图片或减少张数': 'Total upload size exceeded. Please reduce image size or count.',

  // 鉴权与用户
  '接口鉴权失败，请重新登录': 'Authentication failed, please log in again',
  '请先登录': 'Please log in first',
  '账号密码不匹配': 'Incorrect username or password',
  '账号已登出': 'Account has been logged out',
  '用户不存在': 'User not found',
  '找不到用户': 'User not found',
  '用户名不符合规范': 'Invalid username format',
  '用户名已存在': 'Username already exists',
  '密码不符合规范': 'Invalid password format',
  '用户昵称不能为空': 'Nickname is required',
  '昵称须为 1～20 位中文、英文、数字或下划线': 'Nickname must be 1–20 letters, numbers, underscores, or Chinese characters',
  '旧密码不正确': 'Current password is incorrect',
  '新密码不能与旧密码相同': 'New password cannot be the same as the current password',
  '请填写旧密码和新密码': 'Please enter both current and new passwords',
  '密码已更新，请重新登录': 'Password updated, please log in again',
  '修改密码失败': 'Failed to change password',
  '无效参数refreshToken': 'Invalid refresh token',
  '密钥不正确': 'Invalid encryption key',
  '获取滑块失败': 'Failed to load captcha',
  '请完成滑块验证': 'Please complete the slider verification',
  '滑块验证失败或已过期': 'Slider verification failed or has expired',
  '系统繁忙，请稍后再试': 'System is busy. Please try again later.',
  '密码至少需要8位': 'Password must be at least 8 characters',
  '密码必须包含小写字母': 'Password must contain a lowercase letter',
  '密码必须包含大写字母': 'Password must contain an uppercase letter',
  '密码必须包含数字': 'Password must contain a number',
  '登录密钥未初始化，请联系管理员': 'Login key is not initialized. Please contact the administrator.',
  '微信登录失败': 'WeChat login failed',
  '账号已创建但绑定失败，请使用该账号完成绑定': 'Account created, but binding failed. Please bind with this account.',
  '邀请码无效': 'Invalid invite code',
  '无权查看该账本': 'You do not have access to this ledger',
  '退出账本失败': 'Failed to leave the ledger',
  '仅账本创建者可移除成员': 'Only the ledger owner can remove members',
  '切换失败': 'Failed to update visibility',
  '删除概览规则失败': 'Failed to delete overview rule',
  '获取年度配置失败': 'Failed to load annual settings',
  '支付方式不存在': 'Payment method not found',
  '收入类型不存在': 'Income category not found',
  '一笔最多附 9 张照片': 'Each record can have at most 9 photos',
  '当前版本过旧，请更新后再记账': 'This app version is outdated. Please update before adding records.',
  'imageIds 必须是数组': 'imageIds must be an array',
  '资产属性保存失败': 'Failed to save asset attributes',
  '最新金额不能为空': 'Latest amount is required',
  '最新金额必须大于等于0': 'Latest amount must be 0 or greater',
  '要换币种需删除后重新登记': 'To change the currency, delete this asset and add it again',
  '创建资产记录失败': 'Failed to create asset record',
  '资产主表更新失败，资产可能已被删除': 'Failed to update asset; it may have been deleted',
  '删除资产记录失败，资产记录可能已被删除': 'Failed to delete asset record; it may have been deleted',
  '只剩一条记录时不能删除': 'Cannot delete the only remaining record',
  '盘点记录创建失败': 'Failed to create check-in',
  '该成员已停用': 'This member is disabled',
  '该成员没有对应的记账账号': 'This member has no linked account',
  '这一年还没有记账': 'No records for this year yet',
  '还没有可统计的记账': 'No records available for statistics yet',
  '账本不一致': 'Ledger mismatch',
  '获取登录配置失败': 'Failed to load login configuration',
  '登录防护暂时不可用': 'Login protection is temporarily unavailable',
  '头像已更新': 'Avatar updated',
  '头像没有保存成功': 'Failed to save avatar',
  '需要管理员权限': 'Administrator permission required',
  '无权查看': 'Permission denied',
  '无权访问该账本': 'You do not have access to this ledger',
  '无权访问该账本数据': 'You do not have access to this ledger',
  '无权管理该账本数据': 'You do not have permission to manage this ledger',
  '需要绑定账号': 'Account binding required',
  '绑定凭证不能为空': 'Binding ticket is required',
  '绑定凭证无效或已过期，请重新进入小程序': 'Binding ticket is invalid or expired',
  '绑定的账号不存在': 'The linked account does not exist',
  '当前微信已绑定账号，请直接进入或重新打开小程序': 'This WeChat account is already bound',
  '该账号已绑定其他微信，请联系管理员': 'This account is already bound to another WeChat account',
  '微信未返回 openid': 'WeChat did not return an openid',
  '未配置微信小程序 WX_APPID / WX_SECRET': 'WeChat mini-program credentials are not configured',
  '请求微信登录接口失败': 'WeChat login request failed',
  '渠道不在可选范围内': 'Invalid channel',

  // 账本与成员
  '不是该账本成员': 'You are not a member of this ledger',
  '您并未加入该账本': 'You have not joined this ledger',
  '该用户并未加入此账本': 'This user is not a member of this ledger',
  '已加入该账本': 'Already a member of this ledger',
  '找不到账本': 'Ledger not found',
  '未找到账本': 'Ledger not found',
  '该账本不存在': 'Ledger does not exist',
  '该名称的账本已存在': 'A ledger with this name already exists',
  '账本名称不符合规范': 'Invalid ledger name',
  '默认类型模板未配置完整，无法创建账本': 'Default category templates are incomplete; cannot create ledger',
  '只有账本创建者才能修改账本名称': 'Only the ledger owner can rename the ledger',
  '只有账本创建者才能管理类型': 'Only the ledger owner can manage categories',
  '只有账本创建者才能管理概览规则': 'Only the ledger owner can manage overview rules',
  '只有账本创建者才能移除成员': 'Only the ledger owner can remove members',
  '只有账本创建者才能删除账本': 'Only the ledger owner can delete the ledger',
  '只有账本创建者才能生成邀请码': 'Only the ledger owner can generate an invite code',
  '创建者不能退出账本': 'The ledger owner cannot leave the ledger',
  '不能移除自己，请使用退出账本': 'You cannot remove yourself; please leave the ledger instead',
  '不能移除账本创建者': 'Cannot remove the ledger owner',
  '移除成员失败': 'Failed to remove member',
  '邀请码不能为空': 'Invite code is required',
  '邀请码已失效': 'Invite code has expired or is invalid',

  // 分类与默认模板
  '分类不能为空': 'Category is required',
  '类型不能为空': 'Type is required',
  '类型不正确': 'Invalid type',
  '类型名称不能为空': 'Category name is required',
  '类型种类无效': 'Invalid category kind',
  '名称不能为空': 'Name is required',
  '名称不能超过 64 个字符': 'Name cannot exceed 64 characters',
  '英文名称不能超过 64 个字符': 'English name cannot exceed 64 characters',
  '同类未删除项中名称已存在': 'An active item with this name already exists in this category',
  '找不到该类型': 'Category not found',
  '找不到该项': 'Item not found',
  '已删除项不可改名': 'Deleted items cannot be renamed',
  '至少保留一项': 'At least one item must remain active',
  '系统内置类型不可删除': 'Built-in categories cannot be deleted',
  '支出类型不能为空': 'Expense category is required',
  '请选择支出类型': 'Please select an expense category',
  '支出类型不存在': 'Expense category does not exist',
  '支出类型不存在或不属于该账本': 'Expense category does not exist or does not belong to this ledger',
  '该支出类型已关联调整规则': 'This expense category is linked to an overview rule',
  '新增支出类型失败': 'Failed to add expense category',
  '编辑支出类型失败': 'Failed to update expense category',
  '删除支出类型失败': 'Failed to delete expense category',
  '新增收入类型失败': 'Failed to add income category',
  '编辑收入类型失败': 'Failed to update income category',
  '删除收入类型失败': 'Failed to delete income category',

  // 流水与图片与导入
  '该明细不存在': 'Record not found',
  '只能编辑自己记的账单': 'You can only edit records you created',
  '只能删除自己记的账单': 'You can only delete records you created',
  '金额不能为空': 'Amount is required',
  '金额不正确': 'Invalid amount',
  '记账时间不能为空': 'Record date is required',
  '记账时间不正确': 'Invalid record date',
  '日期不能为空': 'Date is required',
  '游标日期不能为空': 'Cursor date is required',
  '归属人不是该账本成员': 'The selected Belongs To member is not in this ledger',
  '归属人不能重复': 'Duplicate Belongs To members are not allowed',
  '归属人列表无效': 'Invalid Belongs To list',
  '归属人过多': 'Too many Belongs To members',
  '收入只能选一名归属人': 'Income records can only belong to one member',
  '批量数据不能为空': 'Batch data is required',
  '一次最多新增 100 条': 'You can add at most 100 records at once',
  '请上传 Excel 文件': 'Please upload an Excel file',
  '没有可导入的数据': 'No data available to import',
  '单张照片不能超过 10MB': 'Each image cannot exceed 10 MB',
  '图片内容为空': 'Image content is empty',
  '图片读取失败，请重试': 'Failed to read image, please try again',
  '无法当作照片打开': 'Unable to open file as an image',
  '请更换为 jpeg/png/webp 或缩小图片': 'Please use a JPEG/PNG/WebP image or reduce its size',
  '照片列表无效': 'Invalid image list',
  '照片没有保存成功': 'Failed to save image',
  '请选择 1～9 张图片': 'Please select 1 to 9 images',

  // 概览、规则与结算
  '开始时间不能为空': 'Start date is required',
  '开始时间不正确': 'Invalid start date',
  '结束时间不能为空': 'End date is required',
  '结束时间不正确': 'Invalid end date',
  '开始时间不能晚于结束时间': 'Start date cannot be later than end date',
  '时间范围过大，请缩小到 20 年以内': 'Date range is too large; please narrow it to within 20 years',
  '起止月份格式须为 YYYY-MM': 'Start and end months must use YYYY-MM format',
  '起止月份颠倒': 'Start month cannot be after end month',
  '按累计收入分参数不正确': 'Invalid cumulative income parameter',
  '跨年时不能按累计收入分': 'Cumulative income split is not supported across multiple years',
  '不支持的规则类型': 'Unsupported rule type',
  '规则名称不能为空': 'Rule name is required',
  '单位名称不能为空': 'Unit name is required',
  '单价必须为正数': 'Unit price must be a positive number',
  '找不到该规则': 'Rule not found',
  '找不到该记录': 'Record not found',
  '只有数量型规则可以配置年度数据': 'Only quantity-based rules support yearly settings',
  '数量不能为负': 'Quantity cannot be negative',
  '数量规则不存在或未启用': 'Quantity rule does not exist or is disabled',
  '新增概览规则失败': 'Failed to add overview rule',
  '编辑概览规则失败': 'Failed to update overview rule',
  '保存年度配置失败': 'Failed to save yearly configuration',
  '删除年度配置失败': 'Failed to delete yearly configuration',

  // 预算与计划
  '预算年份不正确': 'Invalid budget year',
  '已存在相关预算': 'A budget for this category already exists',
  '不存在相关预算': 'Budget item not found',
  '不存在该年度预算': 'Annual budget not found',
  '不存在该计划': 'Plan not found',
  '标题不能为空': 'Title is required',
  '内容不能为空': 'Content is required',
  '优先级不能为空': 'Priority is required',

  // 家庭资产
  '资产id不能为空': 'Asset ID is required',
  '资产不存在': 'Asset not found',
  '资产名称不能为空': 'Asset name is required',
  '资产类型不能为空': 'Asset type is required',
  '四笔钱类型不能为空': 'Money bucket type is required',
  '币种只能是人民币、港币或美元': 'Currency must be CNY, HKD, or USD',
  '周转周期只能是T+0、T+1、长期或不可提现': 'Liquidity must be T+0, T+1, Long-term, or Locked',
  '年交保费不能小于0': 'Annual premium cannot be negative',
  '汇率必须大于0': 'Exchange rate must be greater than 0',
  '创建资产失败': 'Failed to create asset',
  '编辑资产失败，资产可能已被删除': 'Failed to update asset; it may have been deleted',
  '删除资产失败，资产可能已被删除': 'Failed to delete asset; it may have been deleted',
  '资产记录id不能为空': 'Asset record ID is required',
  '资产记录不存在': 'Asset record not found',
  '编辑资产记录失败，资产记录可能已被删除': 'Failed to update asset record; it may have been deleted',
  '盘点不存在': 'Check-in not found',
  '盘点不属于该资产': 'Check-in does not belong to this asset',
  '盘点金额必须大于等于0': 'Check-in amount must be 0 or greater',
  '成员id不能为空': 'Member ID is required',
  '成员不存在': 'Member not found',
  '成员名称不能为空': 'Member name is required',
  '成员名称不能超过64个字': 'Member name cannot exceed 64 characters',
  '与当前名单里的成员同名，不能再添加': 'A member with this name already exists',
  '名字随昵称变化，不能在这里修改': 'This name syncs with the user nickname and cannot be edited here',
  '该成员名下还有资产，不能删除': 'This member still has assets and cannot be deleted',
  '账本成员不能在资产页隐藏，请使用退出账本': 'Ledger members cannot be hidden on the Assets page; leave the ledger instead',
  '编辑成员失败，成员可能已被删除': 'Failed to update member; it may have been deleted',
  '删除成员失败，成员可能已被删除': 'Failed to delete member; it may have been deleted',
  '开始月份不能为空': 'Start month is required',
  '开始月份不能晚于本月': 'Start month cannot be later than the current month',
  '目标月份不正确': 'Invalid target month',
  '目标月份必须晚于本月': 'Target month must be later than the current month',
  '目标金额必须大于0': 'Target amount must be greater than 0',

  // AI 与 OCR
  'AI 服务未配置，请联系管理员': 'AI service is not configured. Please contact the administrator.',
  'AI 调用过于频繁，请稍后再试或明天再试': 'AI rate limit reached. Please try again later or tomorrow.',
  '服务繁忙，请稍后再试': 'Service is busy. Please try again later.',
  'AI 服务请求超时，请稍后重试': 'AI request timed out. Please try again later.',
  'AI 服务请求失败，请稍后重试': 'AI service request failed. Please try again later.',
  'AI 解析失败，请稍后重试': 'AI parsing failed. Please try again later.',
  '请求已取消': 'Request cancelled',
  '年度文字与年报不一致': 'Annual narrative did not match the report data',
  '请输入问题': 'Please enter a question',
  '账本和会话不能为空': 'Ledger ID and session ID are required',
  '会话不存在': 'Session not found',
  '请至少提供一项偏好': 'Please provide at least one preference',
  '解析内容不能为空': 'Text to parse is required',
  '当前账本没有可解析的类型': 'No available categories in this ledger for parsing',
  '无法解析时间范围，请说明今天/本周/这个月等': 'Unable to parse time range. Please specify today, this week, this month, etc.',
  '无法解析时间范围，请说明这个月/上个月等': 'Unable to parse time range. Please specify this month, last month, etc.',
  '文字识别未配置，请联系管理员': 'OCR service is not configured. Please contact the administrator.',
  '文字识别失败，请稍后重试': 'OCR failed. Please try again later.',
  '文字识别超时，请稍后重试': 'OCR timed out. Please try again later.',
  '未能识别出可用文字，请换一张更清晰的列表截图': 'No usable text recognized. Please try a clearer screenshot.'
}

type PatternTranslator = {
  pattern: RegExp
  translate: (match: RegExpMatchArray) => string
}

const PATTERN_TRANSLATORS: PatternTranslator[] = [
  {
    pattern: /^该账号已暂停密码登录，请约\s*(\d+)\s*分钟后再试$/,
    translate: (m) => `Password login is temporarily paused for this account. Please try again in about ${m[1]} minute(s).`
  },
  {
    pattern: /^操作过于频繁，请约\s*(\d+)\s*分钟后再试$/,
    translate: (m) => `Too many requests. Please try again in about ${m[1]} minute(s).`
  },
  {
    pattern: /^AI 服务请求失败（(.+)）$/,
    translate: (m) => `AI service request failed (${m[1]}).`
  },
  {
    pattern: /^问题不能超过\s*(\d+)\s*字$/,
    translate: (m) => `Question cannot exceed ${m[1]} characters.`
  },
  {
    pattern: /^(.+)数量不能为负$/,
    translate: (m) => `Quantity for ${m[1]} cannot be negative.`
  }
  ,{
    pattern: /^一次最多导入\s*(\d+)\s*行$/,
    translate: (m) => `You can import at most ${m[1]} rows at once.`
  }
  ,{
    pattern: /^一次最多导出\s*(\d+)\s*条，请缩小日期范围$/,
    translate: (m) => `You can export at most ${m[1]} records at once. Please narrow the date range.`
  }
  ,{
    pattern: /^解析内容不能超过\s*(\d+)\s*个字符$/,
    translate: (m) => `Text to parse cannot exceed ${m[1]} characters.`
  }
  ,{
    pattern: /^每次最多解析\s*(\d+)\s*条记录$/,
    translate: (m) => `You can parse at most ${m[1]} records at a time.`
  }
  ,{
    pattern: /^每条记录不能超过\s*(\d+)\s*个字符$/,
    translate: (m) => `Each record cannot exceed ${m[1]} characters.`
  }
  ,{
    pattern: /^备注不能超过\s*(\d+)\s*字$/,
    translate: (m) => `Note cannot exceed ${m[1]} characters.`
  }
  ,{
    pattern: /^第\s*(\d+)\s*条([：:])(.+)$/,
    translate: (m) => `Record ${m[1]}: ${translateMessage(m[3].trim(), 'en-US')}`
  }
  ,{
    pattern: /^第\s*(\d+)\s*行(.+)$/,
    translate: (m) => `Row ${m[1]}: ${translateMessage(m[2].trim(), 'en-US')}`
  }
]

/** 将中文接口提示翻译为目标语言；zh-CN 或未命中时原样返回 */
export const translateMessage = (message: string, locale: Locale): string => {
  if (locale !== 'en-US' || !message) return message
  const exact = EXACT_MESSAGES[message]
  if (exact) return exact
  for (const rule of PATTERN_TRANSLATORS) {
    const match = message.match(rule.pattern)
    if (match) return rule.translate(match)
  }
  return message
}

