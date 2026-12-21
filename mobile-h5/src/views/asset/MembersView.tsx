import { useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router'
import { Dialog, NavBar, Popup } from 'antd-mobile'
import type { AssetMember } from '@/api/asset'
import { useAssetViewStore } from '@/stores/asset-view'
import { useAssetMembersQuery, useAssetMutations, useExchangeRateQuery } from '@/queries/asset'
import './asset.css'

export default function MembersView() {
  const { id = '' } = useParams()
  const navigate = useNavigate()
  const billId = id
  const view = useAssetViewStore()
  const membersQuery = useAssetMembersQuery(billId)
  const rateQuery = useExchangeRateQuery(billId)
  const mutations = useAssetMutations(billId)
  const members = membersQuery.data || []
  const [name, setName] = useState('')
  const [nextName, setNextName] = useState('')
  const [renaming, setRenaming] = useState(false)
  const [renameId, setRenameId] = useState('')
  const [error, setError] = useState('')
  const [hkd, setHkd] = useState('')
  const [usd, setUsd] = useState('')
  const [saved, setSaved] = useState(true)
  const rateNote = saved ? '右边填折合多少人民币。' : '还没有保存过汇率，当前展示的是大于 0 的初始值。'

  useEffect(() => {
    view.bindBill(billId)
  }, [billId, view.bindBill])

  useEffect(() => {
    if (membersQuery.isError) setError((membersQuery.error as Error).message || '无权查看该账本')
  }, [membersQuery.isError, membersQuery.error])

  useEffect(() => {
    const rate = rateQuery.data
    if (!rate) return
    setHkd(String(rate.hkdRate ?? ''))
    setUsd(String(rate.usdRate ?? ''))
    setSaved(!!rate.saved)
  }, [rateQuery.data])

  async function add() {
    const text = name.trim()
    if (!text) return setError('请填写名字')
    if (members.some((item) => item.name === text)) return setError('已经有这个名字')
    const res = await mutations.addMember.mutateAsync(text)
    if (res.retCode !== 0) return setError(res.message || '没有添加')
    setName('')
    setError('')
  }

  function openRename(item: AssetMember) {
    setRenameId(item.id)
    setNextName(item.name)
    setRenaming(true)
  }

  async function rename() {
    const text = nextName.trim()
    if (!text || members.some((item) => item.name === text && item.id !== renameId)) {
      setError('已经有这个名字')
      setRenaming(false)
      return
    }
    const res = await mutations.editMember.mutateAsync({ id: renameId, name: text })
    if (res.retCode !== 0) setError(res.message || '没有改名')
    setRenaming(false)
  }

  async function hide(item: AssetMember) {
    try {
      await Dialog.confirm({
        title: '隐藏成员',
        content: '隐藏后名字离开名单，名下不能再有资产。',
      })
    } catch {
      return
    }
    const res = await mutations.hideMember.mutateAsync(item.id)
    if (res.retCode !== 0) return setError(res.message || '没有隐藏')
    if (view.memberId === item.id) view.setMemberId('')
  }

  async function saveRates() {
    if (!(Number(hkd) > 0) || !(Number(usd) > 0)) return setError('汇率必须大于 0')
    const res = await mutations.saveExchangeRate.mutateAsync({ hkdRate: hkd, usdRate: usd })
    if (res.retCode !== 0) setError(res.message || '没有保存')
    else {
      setSaved(true)
      setError('')
    }
  }

  return (
    <div className="asset-screen">
      <div style={{ position: 'sticky', top: 0, zIndex: 10, background: '#f6f5f2' }}>
        <NavBar onBack={() => navigate(-1)}>成员与汇率</NavBar>
      </div>
      <div className="panel">
        <div className="field">
          <label>新成员</label>
          <input value={name} placeholder="没有账号也可以" onChange={(e) => setName(e.target.value)} />
        </div>
      </div>
      <div style={{ padding: 12 }}>
        <button type="button" className="btn" onClick={() => void add()}>
          添加
        </button>
      </div>
      {error ? <p className="a-hint warn">{error}</p> : null}
      <div className="a-group">
        {!members.length ? <div className="a-note" style={{ padding: 12 }}>还没有资产成员</div> : null}
        {members.map((item) => (
          <div key={item.id} className="a-arow">
            <span className="grow">{item.name}</span>
            {!item.linked ? (
              <button type="button" className="a-link" style={{ margin: '0 10px 0 0' }} onClick={() => openRename(item)}>
                改名
              </button>
            ) : null}
            {!item.linked ? (
              <button type="button" className="a-link" style={{ margin: 0, color: '#c2413a' }} onClick={() => void hide(item)}>
                隐藏
              </button>
            ) : null}
          </div>
        ))}
      </div>
      <div className="a-hint">
        账本成员默认就在这份名单里，名字跟随昵称，不能在这里改或隐藏。没有账号的家人可以另外添加。自定义成员名下还有资产时不能隐藏；隐藏后离开名单，也不再计入家庭合计。退出账本后，对应的资产和盘点会先藏起来，再次加入时恢复。这里不列出已隐藏成员，也不能恢复。
      </div>
      <div className="panel">
        <div className="field">
          <label>1 港币</label>
          <input value={hkd} inputMode="decimal" onChange={(e) => setHkd(e.target.value)} />
        </div>
        <div className="field">
          <label>1 美元</label>
          <input value={usd} inputMode="decimal" onChange={(e) => setUsd(e.target.value)} />
        </div>
      </div>
      <div className="a-hint">{rateNote}汇总和图表按当前汇率折算，改汇率会重画历史曲线，不会改原币金额。</div>
      <div className="submit-bar">
        <button type="button" className="ok" onClick={() => void saveRates()}>
          保存汇率
        </button>
      </div>
      <Popup visible={renaming} onMaskClick={() => setRenaming(false)} position="bottom" bodyStyle={{ borderTopLeftRadius: 12, borderTopRightRadius: 12 }}>
        <div className="sheet-bar">
          <button type="button" className="cancel" onClick={() => setRenaming(false)}>
            取消
          </button>
          <div className="sheet-title">改名</div>
          <button type="button" className="confirm" onClick={() => void rename()}>
            确定
          </button>
        </div>
        <div className="field">
          <label>名字</label>
          <input value={nextName} onChange={(e) => setNextName(e.target.value)} />
        </div>
      </Popup>
    </div>
  )
}
