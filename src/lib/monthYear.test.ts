import { describe, expect, it } from 'vitest'
import { dateRange, formatDuration, formatMonth, monthFromTerm, monthsBetween } from './monthYear'

const NOW = new Date(2026, 11, 8) // Dec 8, 2026

describe('month/year dates', () => {
  it('formats a month', () => {
    expect(formatMonth('2026-03')).toBe('Mar 2026')
    expect(formatMonth('2026-13')).toBe('')
    expect(formatMonth('')).toBe('')
  })

  it('counts months the way LinkedIn does, including the start month', () => {
    expect(monthsBetween('2026-03', '', NOW)).toBe(10) // Mar to Dec
    expect(monthsBetween('2026-03', '2026-03', NOW)).toBe(1)
    expect(monthsBetween('2024-01', '2024-05', NOW)).toBe(5)
    expect(monthsBetween('2023-09', '2025-11', NOW)).toBe(27)
    expect(monthsBetween('2026-05', '2026-01', NOW)).toBe(0)
    expect(monthsBetween('', '2026-01', NOW)).toBe(0)
  })

  it('writes durations in years and months', () => {
    expect(formatDuration(27)).toBe('2 yrs 3 mos')
    expect(formatDuration(12)).toBe('1 yr')
    expect(formatDuration(13)).toBe('1 yr 1 mo')
    expect(formatDuration(1)).toBe('1 mo')
    expect(formatDuration(0)).toBe('')
  })

  it('builds the date line under a role', () => {
    expect(dateRange('2026-03', '', true, NOW)).toBe('Mar 2026 - Present · 10 mos')
    expect(dateRange('2024-01', '2024-05', false, NOW)).toBe('Jan 2024 - May 2024 · 5 mos')
    expect(dateRange('2023-08', '2026-12', false, NOW, false)).toBe('Aug 2023 - Dec 2026')
    expect(dateRange('', '2026-12', false, NOW)).toBe('Dec 2026')
    expect(dateRange('2025-02', '', false, NOW)).toBe('Feb 2025')
  })

  it('reads a graduation term', () => {
    expect(monthFromTerm('December 2026')).toBe('2026-12')
    expect(monthFromTerm('May 2027')).toBe('2027-05')
    expect(monthFromTerm('Fall 2026')).toBe('')
  })
})
