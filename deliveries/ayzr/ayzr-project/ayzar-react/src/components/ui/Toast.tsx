/* تنبيهات Toast — بديل AYZR.ui.toast في React (Context) */
import { createContext, useCallback, useContext, useRef, useState, type ReactNode } from 'react'
import { Icon } from '@/utils/icons'

type ToastType = 'gold' | 'success' | 'error'
interface ToastItem {
  id: number
  title: string
  body?: string
  type: ToastType
}

const Ctx = createContext<{ push: (title: string, body?: string, type?: ToastType) => void }>({ push: () => {} })

export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([])
  const seq = useRef(0)

  const push = useCallback((title: string, body?: string, type: ToastType = 'gold') => {
    const id = ++seq.current
    setItems((xs) => [...xs, { id, title, body, type }])
    window.setTimeout(() => setItems((xs) => xs.filter((t) => t.id !== id)), 3400)
  }, [])

  return (
    <Ctx.Provider value={{ push }}>
      {children}
      <div className="toast-zone" aria-live="polite">
        {items.map((t) => (
          <div key={t.id} className={`toast toast-${t.type}`}>
            <span className="t-ico">
              <Icon name={t.type === 'success' ? 'check' : t.type === 'error' ? 'alert' : 'spark'} size={20} />
            </span>
            <div>
              <div className="toast-title">{t.title}</div>
              {t.body ? <div className="toast-body">{t.body}</div> : null}
            </div>
          </div>
        ))}
      </div>
    </Ctx.Provider>
  )
}

export const useToast = () => useContext(Ctx).push
