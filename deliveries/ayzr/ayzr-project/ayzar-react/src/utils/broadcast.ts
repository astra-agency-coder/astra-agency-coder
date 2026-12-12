/* ============================================================
   مزامنة فورية بين النوافذ/التبويبات:
   - BroadcastChannel('ayzr_channel_v1') القناة الأساسية
   - storage event كخطة بديلة (Fallback) — تعمل حتى بين ملفات file://
   ============================================================ */

export const BC_NAME = 'ayzr_channel_v1'
export const STATE_KEY = 'ayzr_state_v1'

let bc: BroadcastChannel | null = null
try {
  if (typeof BroadcastChannel !== 'undefined') bc = new BroadcastChannel(BC_NAME)
} catch {
  bc = null
}

/** بث حدث مزامنة لكل التبويبات الأخرى (لا يرجع للمرسل) */
export function publishChange(): void {
  try {
    bc?.postMessage({ type: 'ayzr:sync', at: Date.now() })
  } catch {
    /* لا شيء — البيانات تصل عبر storage event كخطة بديلة */
  }
}

/** الاستماع لأحداث التبويبات الأخرى — يعيد دالة إلغاء الاشتراك */
export function onRemoteChange(cb: () => void): () => void {
  const bcHandler = () => cb()
  const storageHandler = (e: StorageEvent) => {
    if (!e.key || e.key === STATE_KEY) cb()
  }
  try {
    bc?.addEventListener('message', bcHandler)
  } catch {
    /* ignore */
  }
  window.addEventListener('storage', storageHandler)
  return () => {
    try {
      bc?.removeEventListener('message', bcHandler)
    } catch {
      /* ignore */
    }
    window.removeEventListener('storage', storageHandler)
  }
}
