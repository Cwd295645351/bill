import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { extractErrorMessage } from '../../http/validate'
import {
  changePasswordBodySchema,
  loginBodySchema,
  refreshTokenBodySchema,
  registerBodySchema,
  updateProfileBodySchema,
  wxBindBodySchema,
  wxLoginBodySchema,
  wxRegisterBodySchema
} from '../../modules/auth/schema'

function errOf(schema: Parameters<typeof extractErrorMessage>[1], input: unknown): string {
  const res = (schema as { safeParse: (v: unknown) => { success: boolean; error?: { issues: any[] } } }).safeParse(input)
  assert.equal(res.success, false, `expected failure for ${JSON.stringify(input)}`)
  return extractErrorMessage(res.error!.issues, schema)
}

describe('auth schema', () => {
  it('FR-008：口令密文原样保留，不做 trim 或清洗', () => {
    const rawCipher = '  <enc>a+b/c==  '
    const loginOk = loginBodySchema.parse({ username: 'wade_01', password: rawCipher, captchaId: 'c1', captchaX: 42 })
    assert.equal(loginOk.password, rawCipher)

    const regOk = registerBodySchema.parse({ username: 'wade_02', password: rawCipher })
    assert.equal(regOk.password, rawCipher)
    assert.equal(regOk.nickName, '')

    const pwdOk = changePasswordBodySchema.parse({ oldPassword: rawCipher, newPassword: '  new<pwd>  ' })
    assert.equal(pwdOk.oldPassword, rawCipher)
    assert.equal(pwdOk.newPassword, '  new<pwd>  ')
  })

  it('保留客户端依赖文案与降级规则', () => {
    assert.equal(errOf(loginBodySchema, { username: 'ab', password: 'x' }), '用户名不符合规范')
    assert.equal(errOf(loginBodySchema, { username: 'wade_01', password: '' }), '密码不符合规范')
    assert.equal(errOf(wxLoginBodySchema, {}), 'code不能为空')
    // 小程序 pages/bind 依赖「绑定凭证不能为空」
    assert.equal(errOf(wxBindBodySchema, { username: 'wade_01', password: 'p' }), '绑定凭证不能为空')
    assert.equal(errOf(wxRegisterBodySchema, { username: 'wade_01', password: 'p' }), '绑定凭证不能为空')
    assert.equal(errOf(refreshTokenBodySchema, {}), '无效参数refreshToken')
    assert.equal(errOf(changePasswordBodySchema, { oldPassword: 'a' }), '请填写旧密码和新密码')
    // PUT /profile 非字符串昵称降级为空串
    assert.equal(updateProfileBodySchema.parse({ nickName: 12345 }).nickName, '')
    assert.equal(updateProfileBodySchema.parse({ nickName: '小明' }).nickName, '小明')
  })
})
