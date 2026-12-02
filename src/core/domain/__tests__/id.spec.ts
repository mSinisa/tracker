import { describe, it, expect } from 'vitest'
import { freeId, isValidId, slugify } from '../id'

describe('slugify', () => {
  it('turns a name into an id', () => {
    expect(slugify('Office days')).toBe('office-days')
    expect(slugify('Lectura nocturna!')).toBe('lectura-nocturna')
  })
})

describe('freeId', () => {
  it('adds -2, -3 when the id is taken', () => {
    expect(freeId('Mortgage', new Set())).toBe('mortgage')
    expect(freeId('Mortgage', new Set(['mortgage']))).toBe('mortgage-2')
    expect(freeId('Mortgage', new Set(['mortgage', 'mortgage-2']))).toBe('mortgage-3')
  })
  it('refuses a name without letters or digits', () => {
    expect(() => freeId('€€€', new Set())).toThrow('Name must contain letters or digits')
  })
})

describe('isValidId', () => {
  it('accepts lowercase letters, digits and dashes only', () => {
    expect(isValidId('health-insurance-2')).toBe(true)
    expect(isValidId('Health Insurance')).toBe(false)
    expect(isValidId('')).toBe(false)
  })
})
