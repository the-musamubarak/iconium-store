import { describe, it, expect } from 'vitest'
import { naira, toKobo, discountPercent } from '@/lib/money'
import { isValidImei, normalizePhone, phoneToWa, slugify } from '@/lib/ng'
import { couponDiscount, couponProblem, deliveryFeeFor } from '@/lib/server/services/orders'

describe('money', () => {
    it('formats kobo as naira', () => {
        expect(naira(426000)).toBe('₦4,260')
        expect(naira(125050)).toBe('₦1,251')
        expect(naira(125050, { decimals: true })).toBe('₦1,250.50')
    })
    it('parses naira to kobo', () => {
        expect(toKobo('₦1,250.5')).toBe(125050)
        expect(toKobo(5000)).toBe(500000)
    })
    it('computes Jumia-style discount %', () => {
        expect(discountPercent(426000, 612500)).toBe(30)
        expect(discountPercent(1000, 1000)).toBe(null)
    })
})

describe('Nigeria helpers', () => {
    it('validates IMEI with Luhn', () => {
        expect(isValidImei('490154203237518')).toBe(true)
        expect(isValidImei('490154203237519')).toBe(false)
        expect(isValidImei('12345')).toBe(false)
    })
    it('normalises phone numbers', () => {
        expect(normalizePhone('+234 803 123 4567')).toBe('08031234567')
        expect(normalizePhone('2348031234567')).toBe('08031234567')
        expect(normalizePhone('8031234567')).toBe('08031234567')
        expect(normalizePhone('0603')).toBe(null)
        expect(phoneToWa('08031234567')).toBe('2348031234567')
    })
    it('slugifies', () => expect(slugify('Apple iPhone 15 (UK Used)')).toBe('apple-iphone-15-uk-used'))
})

describe('pricing rules', () => {
    const pct = { type: 'PERCENT', value: 10, maxDiscountKobo: 500000, minOrderKobo: 100000, isActive: true, usedCount: 0 }
    it('applies percentage coupons with a cap', () => {
        expect(couponDiscount(pct, 2000000)).toBe(200000)
        expect(couponDiscount(pct, 9000000)).toBe(500000)
    })
    it('never discounts more than the subtotal', () => expect(couponDiscount({ type: 'FIXED', value: 999999 }, 5000)).toBe(5000))
    it('rejects expired / under-minimum coupons', () => {
        expect(couponProblem({ ...pct, expiresAt: new Date(Date.now() - 1000) }, 2000000)).toMatch(/expired/)
        expect(couponProblem(pct, 50000)).toMatch(/minimum/)
        expect(couponProblem({ ...pct, usageLimit: 1, usedCount: 1 }, 2000000)).toMatch(/limit/)
        expect(couponProblem(pct, 2000000)).toBe(null)
    })
    it('applies free-delivery thresholds', () => {
        const zone = { feeKobo: 450000, freeThresholdKobo: 30000000 }
        expect(deliveryFeeFor(zone, 10000000)).toBe(450000)
        expect(deliveryFeeFor(zone, 30000000)).toBe(0)
    })
})
