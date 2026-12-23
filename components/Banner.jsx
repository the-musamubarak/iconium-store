'use client'
import { useEffect, useState } from 'react'
import toast from 'react-hot-toast'
import { XIcon } from 'lucide-react'
import { naira } from '@/lib/money'

// Shows the newest *public* coupon from the database (Admin → Coupons → "Show in banner").
export default function Banner({ coupon }) {
    const [isOpen, setIsOpen] = useState(false)
    useEffect(() => { try { setIsOpen(!!coupon && sessionStorage.getItem('icn.banner') !== coupon.code) } catch { setIsOpen(!!coupon) } }, [coupon])
    if (!coupon || !isOpen) return null
    const close = () => { setIsOpen(false); try { sessionStorage.setItem('icn.banner', coupon.code) } catch {} }
    const claim = async () => {
        try { await navigator.clipboard.writeText(coupon.code); toast.success(`Code ${coupon.code} copied — use it at checkout`) } catch { toast(`Use code ${coupon.code} at checkout`) }
        close()
    }
    const label = coupon.description || (coupon.type === 'PERCENT' ? `${coupon.value}% off your order` : `${naira(coupon.value)} off your order`)
    return (
        <div className="w-full px-6 py-1 font-medium text-sm text-white text-center bg-gradient-to-r from-violet-500 via-[#9938CA] to-[#E0724A]">
            <div className="flex items-center justify-between max-w-7xl mx-auto gap-3">
                <p className="truncate">{label} — use code <b>{coupon.code}</b></p>
                <div className="flex items-center space-x-4 shrink-0">
                    <button onClick={claim} type="button" className="font-normal text-gray-800 bg-white px-6 py-1.5 rounded-full max-sm:hidden">Claim Offer</button>
                    <button onClick={close} type="button" aria-label="Close offer" className="py-2"><XIcon size={16} /></button>
                </div>
            </div>
        </div>
    )
}
