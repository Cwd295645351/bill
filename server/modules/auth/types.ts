import type { UploadFile } from '../../types/domain'

/**
 * 登录模块各路由的入参，以及放进响应 data 的结果。
 * 入参只包含该路由从请求体或查询串读到的字段。
 * 结果只包含现在就会返回的字段，用户资料不下发口令。
 */

/** 拉取滑块。此接口不读请求体或查询串。 */
export interface CaptchaInput {}

/** 滑块题，与当前下发的字段一致。 */
export interface CaptchaResult {
  /** 本题编号 */
  captchaId: string
  /** 背景图，base64 */
  backgroundImage: string
  /** 拼图块，base64 */
  puzzleImage: string
  /** 缺口的纵坐标 */
  y: number
  /** 背景图宽度 */
  width: number
  /** 背景图高度 */
  height: number
  /** 拼图块边长 */
  puzzleSize: number
  /** 缺口的横坐标。客户端用来对齐，不是答案校验的唯一依据 */
  targetX: number
  /** 允许的横向误差 */
  tolerance: number
  /** 本题有效秒数 */
  expiresIn: number
}

/** 账号密码登录。滑块横坐标按数字或数字字符串读取。 */
export interface LoginInput {
  /** 登录账号 */
  username?: string
  /** 加密后的口令 */
  password?: string
  /** 滑块题编号 */
  captchaId?: string
  /** 用户拖到的横坐标 */
  captchaX?: number | string
}

/** 下发给客户端的用户资料。不含口令。 */
export interface ClientUser {
  /** 用户编号 */
  id: string
  /** 昵称 */
  nickName: string
  /** 头像地址。没有头像时为空字符串 */
  avatarUrl: string
  /** 累计收入，单位元 */
  incomes: number
  /** 累计支出，单位元 */
  expenses: number
}

/** 登录成功时的用户资料，附带是否管理员。 */
export interface LoginUserInfo extends ClientUser {
  /** 是否管理员 */
  isAdmin: boolean
}

/** 密码登录成功后的令牌。 */
export interface LoginResult {
  /** 访问凭证 */
  accessToken: string
  /** 刷新凭证 */
  refreshToken: string
  /** 访问凭证有效秒数 */
  expiresIn: number
  /** 当前用户资料 */
  userInfo: LoginUserInfo
}

/** 小程序静默登录。 */
export interface WxLoginInput {
  /** 微信登录 code */
  code?: string
}

/** 微信尚未绑定账号。 */
export interface WxNeedBindResult {
  /** 需要先绑定已有账号或注册 */
  needBind: true
  /** 绑定票据。后续绑定和注册都要带上 */
  bindTicket: string
}

/** 微信登录、绑定或注册成功后的令牌。 */
export interface WxAuthedResult extends LoginResult {
  /** 已经完成绑定 */
  needBind: false
}

/** 把当前微信绑定到已有账号。 */
export interface WxBindInput {
  /** 静默登录下发的绑定票据 */
  bindTicket?: string
  /** 已有账号 */
  username?: string
  /** 加密后的口令 */
  password?: string
  /** 滑块题编号 */
  captchaId?: string
  /** 用户拖到的横坐标 */
  captchaX?: number | string
}

/** 注册账号。 */
export interface RegisterInput {
  /** 登录账号 */
  username?: string
  /** 加密后的口令 */
  password?: string
  /** 昵称 */
  nickName?: string
  /** 滑块题编号 */
  captchaId?: string
  /** 用户拖到的横坐标 */
  captchaX?: number | string
}

/** 注册成功后回传的账号。 */
export interface RegisterResult {
  /** 用户编号 */
  id: string
  /** 登录账号 */
  username: string
  /** 昵称 */
  nickName: string
}

/** 小程序注册并绑定。 */
export interface WxRegisterInput {
  /** 静默登录下发的绑定票据 */
  bindTicket?: string
  /** 登录账号 */
  username?: string
  /** 加密后的口令 */
  password?: string
  /** 昵称 */
  nickName?: string
  /** 滑块题编号 */
  captchaId?: string
  /** 用户拖到的横坐标 */
  captchaX?: number | string
}

/** 账号已创建，但微信绑定失败。 */
export interface WxRegisterPendingResult {
  /** 账号已经创建 */
  accountCreated: true
  /** 刚创建的登录账号 */
  username: string
}

/** 修改昵称。 */
export interface UpdateProfileInput {
  /** 新昵称 */
  nickName?: string
}

/** 修改口令。 */
export interface ChangePasswordInput {
  /** 加密后的旧口令 */
  oldPassword?: string
  /** 加密后的新口令 */
  newPassword?: string
}

/** 改口令成功，客户端需要重新登录。 */
export interface ChangePasswordResult {
  /** 客户端应清除凭证并重新登录 */
  requireRelogin: true
}

/** 刷新访问凭证。 */
export interface RefreshTokenInput {
  /** 当前刷新凭证 */
  refreshToken?: string
}

/** 刷新成功后的凭证。 */
export interface RefreshTokenResult {
  /** 新的访问凭证 */
  accessToken: string
  /** 新的刷新凭证 */
  refreshToken: string
  /** 访问凭证有效秒数 */
  expiresIn: number
  /** 凭证所属用户 */
  userId: string
}

/**
 * 上传头像。
 * 文件来自 multipart，不在 JSON 请求体里；同名字段有多份时是数组。
 */
export interface AvatarUploadInput {
  /** 上传的头像文件 */
  file?: UploadFile | UploadFile[]
}

/** 按签名读取头像。三项都来自查询串，路由先收成单个字符串。 */
export interface AvatarFileInput {
  /** 用户编号 */
  userId?: string
  /** 签名过期时间 */
  exp?: string
  /** 签名 */
  sig?: string
}

/** 签名校验通过后读出的头像字节。 */
export interface AvatarFileResult {
  /** 文件类型 */
  contentType: string
  /** 文件内容 */
  buffer: Buffer
}

/** 读取登录配置。此接口不读请求体或查询串。 */
export interface LoginConfigInput {}

/** 登录页使用的公钥。 */
export interface LoginConfigResult {
  /** 加密口令用的公钥。尚未配置时为空 */
  publicKey?: string
}

/** 更换密钥。此接口不读请求体或查询串，成功时 data 为空。 */
export interface UpdateEncryptionInput {}
