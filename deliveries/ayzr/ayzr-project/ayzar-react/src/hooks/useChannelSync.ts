/* مزامنة فورية: BroadcastChannel + storage event → إعادة ترطيب المتجر من localStorage.
   تُستخدم في صفحات القناة واللوحات حتى تظهر التعديلات فوراً في كل التبويبات المفتوحة. */
import { useEffect, useRef } from 'react'
import { useChannel } from '@/store/channelStore'
import { onRemoteChange } from '@/utils/broadcast'

export function useChannelSync(onSync?: () => void): void {
  const cbRef = useRef(onSync)
  cbRef.current = onSync
  useEffect(() => {
    let scheduled = false
    const off = onRemoteChange(() => {
      if (scheduled) return
      scheduled = true
      window.setTimeout(() => {
        scheduled = false
        try {
          void useChannel.persist.rehydrate()
        } catch {
          /* ignore */
        }
        cbRef.current?.()
      }, 50)
    })
    return off
  }, [])
}
