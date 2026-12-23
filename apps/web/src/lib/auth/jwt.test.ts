import { describe, expect, it } from 'vitest'
import { readJwtExpiry } from './jwt'

const make = (payload: object) =>
  `eyJhbGciOiJIUzI1NiJ9.${Buffer.from(JSON.stringify(payload)).toString('base64url')}.firma`

describe('readJwtExpiry', () => {
  it('convierte exp (segundos) a milisegundos', () => {
    expect(readJwtExpiry(make({ exp: 1_800_000_000 }))).toBe(1_800_000_000_000)
  })

  it('devuelve undefined si no hay exp o no es numérico', () => {
    expect(readJwtExpiry(make({ userId: 1 }))).toBeUndefined()
    expect(readJwtExpiry(make({ exp: 'mañana' }))).toBeUndefined()
  })

  it('no lanza con tokens malformados', () => {
    expect(readJwtExpiry('no-es-un-jwt')).toBeUndefined()
    expect(readJwtExpiry('a.%%%.c')).toBeUndefined()
  })
})
