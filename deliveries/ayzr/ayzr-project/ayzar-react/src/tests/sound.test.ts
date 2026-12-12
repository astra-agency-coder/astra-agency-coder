/* اختبارات محرك الأصوات ومستوى الصوت */
import { describe, expect, it } from 'vitest'
import { getVolume, playSound, setVolume, soundForTarget } from '@/utils/sound'

describe('محرك الأصوات', () => {
  it('soundForTarget يعيد اسم الصوت الصحيح لكل حدث', () => {
    expect(soundForTarget(1)).toBe('tp1')
    expect(soundForTarget(2)).toBe('tp2')
    expect(soundForTarget(3)).toBe('tp3')
    expect(soundForTarget('sl')).toBe('sl')
    expect(soundForTarget('entry')).toBe('entry')
  })

  it('setVolume وgetVolume يحصران القيمة بين 0 و 1', () => {
    expect(setVolume(0.5)).toBe(0.5)
    expect(getVolume()).toBe(0.5)
    expect(setVolume(1.5)).toBe(1)
    expect(setVolume(-0.2)).toBe(0)
    expect(setVolume(0.85)).toBe(0.85)
  })

  it('playSound لا يرمي أخطاء في بيئة بدون AudioContext', () => {
    expect(() => {
      playSound('tp1')
      playSound('tp2')
      playSound('tp3')
      playSound('sl')
      playSound('entry')
      playSound('signal')
      playSound('like')
      playSound('take')
      playSound('boost')
    }).not.toThrow()
  })
})
