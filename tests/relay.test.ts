import { describe, expect, it } from 'vitest'
import { admit, BURST, KEY_RE, newBucket, originAllowed, sanitize, take } from '../server/src/validate'
import { cleanText, parseAction } from '../src/net/validate'

describe('relais : origine', () => {
  it('accepte le site et le local, refuse les autres', () => {
    expect(originAllowed('https://zwyss1234.github.io', undefined)).toBe(true)
    expect(originAllowed('http://localhost:5173', undefined)).toBe(true)
    expect(originAllowed('https://evil.example', undefined)).toBe(false)
    expect(originAllowed(null, undefined)).toBe(false)
    expect(originAllowed('https://op11.example', 'https://op11.example')).toBe(true)
  })
})

describe('relais : débit', () => {
  it('laisse passer une rafale puis limite', () => {
    let b = newBucket(0)
    let passed = 0
    for (let i = 0; i < BURST + 10; i++) {
      const r = take(b, 0)
      b = r.bucket
      if (r.ok) passed++
    }
    expect(passed).toBe(BURST)
    expect(b.strikes).toBe(10)
    expect(take(b, 1000).ok).toBe(true) // le seau se remplit avec le temps
  })
})

describe('relais : messages', () => {
  it('nettoie pseudo et chat', () => {
    expect(JSON.parse(sanitize(JSON.stringify({ type: 'hello', name: 'x'.repeat(100) }))!).name).toHaveLength(20)
    expect(JSON.parse(sanitize(JSON.stringify({ type: 'chat', name: 'a', text: 'b\u0000c', extra: 1 }))!)).toEqual({ type: 'chat', name: 'a', text: 'b c' })
  })
  it('refuse les messages mal formés', () => {
    expect(sanitize('pas du json')).toBeNull()
    expect(sanitize('[]')).toBeNull()
    expect(sanitize(JSON.stringify({ type: 'admin' }))).toBeNull()
    expect(sanitize(JSON.stringify({ type: 'chat', name: 'a', text: '   ' }))).toBeNull()
    expect(sanitize('x'.repeat(20000))).toBeNull()
  })
})

describe("hôte : actions de l'ami", () => {
  it('garde les actions valides sans champ en trop', () => {
    expect(parseAction({ kind: 'play', cell: 4, characterId: 'zoro', hack: true })).toEqual({ kind: 'play', cell: 4, characterId: 'zoro' })
    expect(parseAction({ kind: 'pass' })).toEqual({ kind: 'pass' })
  })
  it('refuse les actions mal formées', () => {
    expect(parseAction({ kind: 'play', cell: '4', characterId: 'zoro' })).toBeNull()
    expect(parseAction({ kind: 'play', cell: 9, characterId: 'zoro' })).toBeNull()
    expect(parseAction({ kind: 'place', cell: 1.5 })).toBeNull()
    expect(parseAction({ kind: 'win' })).toBeNull()
    expect(parseAction(null)).toBeNull()
  })
  it('borne les textes', () => {
    expect(cleanText('a'.repeat(50), 20)).toHaveLength(20)
    expect(cleanText(42, 20)).toBe('')
  })
})

describe('relais : places et reconnexion', () => {
  const empty = { hostLive: false, guestLive: false, hostKey: null, guestKey: null }
  const K1 = 'a'.repeat(24)
  const K2 = 'b'.repeat(24)
  it('ouvre une partie libre, refuse un invité sans hôte', () => {
    expect(admit('host', K1, empty)).toBe('accept')
    expect(admit('guest', K2, empty)).toBe('not-found')
  })
  it('garde la place d’un joueur déconnecté pour lui seul', () => {
    const away = { hostLive: true, guestLive: false, hostKey: K1, guestKey: K2 }
    expect(admit('guest', K2, away)).toBe('reconnect')
    expect(admit('guest', 'c'.repeat(24), away)).toBe('full')
    expect(admit('guest', null, away)).toBe('full')
    expect(admit('host', 'c'.repeat(24), away)).toBe('taken')
    expect(admit('host', K1, away)).toBe('reconnect')
  })
  it('l’invité peut rejoindre pendant que l’hôte se reconnecte', () => {
    expect(admit('guest', K2, { hostLive: false, guestLive: false, hostKey: K1, guestKey: null })).toBe('accept')
  })
  it('les clés ont un format strict', () => {
    expect(KEY_RE.test(K1)).toBe(true)
    expect(KEY_RE.test('court')).toBe(false)
    expect(KEY_RE.test('a'.repeat(20) + '&x=1')).toBe(false)
  })
  it('l’action « abandon » passe la vérification', () => {
    expect(parseAction({ kind: 'resign', extra: 1 })).toEqual({ kind: 'resign' })
  })
})
