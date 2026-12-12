/* خطاف الصوت: يغلف playSound باحترام الكتم + التبويب المخفي + أول تفاعل + مستوى الصوت */
import { useCallback, useMemo, useState } from 'react'
import { useChannel } from '@/store/channelStore'
import { canPlay, getVolume, playSound, setVolume as persistVolume, type SoundName } from '@/utils/sound'

export interface SoundApi {
  muted: boolean
  volume: number
  play(name: SoundName): void
  toggleMute(): boolean
  setVolume(v: number): void
}

export function useSound(): SoundApi {
  const muted = useChannel((s) => s.muted)
  const [volume, setVolState] = useState<number>(() => getVolume())

  const updateVolume = useCallback((v: number) => {
    const next = persistVolume(v)
    setVolState(next)
  }, [])

  return useMemo(
    () => ({
      muted,
      volume,
      play(name: SoundName) {
        if (canPlay(muted)) playSound(name)
      },
      toggleMute() {
        const next = !muted
        useChannel.getState().setMuted(next)
        return next
      },
      setVolume: updateVolume,
    }),
    [muted, volume, updateVolume],
  )
}
