import { useTranslation } from 'react-i18next'

const ROWS = [
  ['1', '2', '3'],
  ['4', '5', '6'],
  ['7', '8', '9'],
  ['.', '0', 'del'],
]

export default function MoneyKeyboard({
  showAgain = false,
  confirmText,
  onKey,
  onConfirm,
  onAgain,
}: {
  showAgain?: boolean
  confirmText?: string
  onKey: (key: string) => void
  onConfirm: () => void
  onAgain?: () => void
}) {
  const { t } = useTranslation('common')
  return (
    <div className="kb">
      <div className="kb__rows">
        {ROWS.map((row, ri) => (
          <div key={ri} className="kb__row">
            {row.map((key) => (
              <button key={key} type="button" className="kb__key" onClick={() => onKey(key)}>
                {key === 'del' ? t('keyboard.delete') : key}
              </button>
            ))}
          </div>
        ))}
      </div>
      <div className="kb__actions">
        {showAgain ? (
          <button type="button" className="kb__again" onClick={() => onAgain?.()}>
            {t('keyboard.addAgain')}
          </button>
        ) : null}
        <button type="button" className="kb__ok" onClick={onConfirm}>
          {confirmText || (showAgain ? t('keyboard.done') : t('keyboard.save'))}
        </button>
      </div>
      <style>{`
        .kb {
          position: fixed;
          left: 0;
          right: 0;
          bottom: 0;
          z-index: 100;
          display: flex;
          background: #e8eaed;
          padding: 6px 6px calc(6px + env(safe-area-inset-bottom));
          box-shadow: 0 -4px 16px rgba(0, 0, 0, 0.08);
        }
        .kb__rows { flex: 3; }
        .kb__row { display: flex; }
        .kb__key, .kb__again, .kb__ok {
          display: flex;
          align-items: center;
          justify-content: center;
          height: 48px;
          margin: 4px;
          border: none;
          border-radius: 6px;
          background: #fff;
          font-size: 18px;
          cursor: pointer;
        }
        .kb__key { flex: 1; }
        .kb__key:active, .kb__again:active { background: #f2f3f5; }
        .kb__actions { flex: 1; display: flex; flex-direction: column; }
        .kb__again, .kb__ok { flex: 1; font-size: 14px; padding: 0 4px; text-align: center; line-height: 1.2; }
        .kb__ok { background: #1f6f5b; color: #fff; }
        .kb__ok:active { background: #195949; }
      `}</style>
    </div>
  )
}
