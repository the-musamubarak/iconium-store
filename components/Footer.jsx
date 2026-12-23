import Link from 'next/link'
import { Mail, MapPin, Phone, Clock } from 'lucide-react'
import Logo from './Logo'
import { waLink } from '@/lib/site'

export default function Footer({ settings, categories = [] }) {
    const year = new Date().getFullYear()
    const sections = [
        { title: 'SHOP', links: [...categories.map((c) => ({ text: c.name, path: `/c/${c.slug}` })), { text: 'All products', path: '/shop' }] },
        { title: 'HELP', links: [{ text: 'Track your order', path: '/track' }, { text: 'How to pay', path: '/how-to-pay' }, { text: 'Delivery & returns', path: '/delivery-returns' }, { text: 'Contact us', path: '/contact' }] },
        { title: 'COMPANY', links: [{ text: 'About ICONIUM', path: '/about' }, { text: 'Privacy policy', path: '/privacy' }, { text: 'Terms of sale', path: '/terms' }] },
    ]
    const socials = Object.entries(settings.socials || {}).filter(([, v]) => v)
    return (
        <footer className="mx-6 bg-white mt-20">
            <div className="max-w-7xl mx-auto">
                <div className="flex flex-col md:flex-row items-start justify-between gap-10 py-10 border-b border-slate-500/30 text-slate-500">
                    <div className="max-w-sm">
                        <Logo />
                        <p className="mt-6 text-sm">{settings.storeName} is your trusted source for original smartphones, gadgets and accessories in Nigeria — fair prices, real warranties and {settings.nationwideDeliveryText?.toLowerCase() || 'nationwide delivery'}.</p>
                        <div className="flex items-center gap-3 mt-5">
                            {socials.map(([k, v]) => <a key={k} href={v} target="_blank" rel="noopener noreferrer" className="text-xs uppercase px-3 py-1.5 bg-slate-100 rounded-full hover:scale-105 transition">{k}</a>)}
                        </div>
                    </div>
                    <div className="flex flex-wrap justify-between w-full md:w-[60%] gap-6 text-sm">
                        {sections.map((s) => (
                            <div key={s.title}>
                                <h3 className="font-medium text-slate-700 md:mb-5 mb-3">{s.title}</h3>
                                <ul className="space-y-2.5">{s.links.map((l) => <li key={l.text}><Link href={l.path} className="hover:underline transition">{l.text}</Link></li>)}</ul>
                            </div>
                        ))}
                        <div>
                            <h3 className="font-medium text-slate-700 md:mb-5 mb-3">CONTACT</h3>
                            <ul className="space-y-2.5">
                                <li className="flex items-center gap-2"><Phone size={15} /> <a href={`tel:${settings.phone}`}>{settings.phone}</a></li>
                                <li className="flex items-center gap-2"><svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor"><path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2Z" opacity=".25" /></svg> <a href={waLink(settings.whatsappNumber)} target="_blank" rel="noopener noreferrer">WhatsApp {settings.whatsappNumber}</a></li>
                                <li className="flex items-center gap-2"><Mail size={15} /> <a href={`mailto:${settings.email}`}>{settings.email}</a></li>
                                <li className="flex items-start gap-2 max-w-56"><MapPin size={15} className="mt-0.5 shrink-0" /> {settings.address}</li>
                                <li className="flex items-center gap-2"><Clock size={15} /> {settings.openingHours}</li>
                            </ul>
                        </div>
                    </div>
                </div>
                <p className="py-4 text-sm text-slate-500">Copyright {year} © {settings.storeName} — {settings.tagline}. All rights reserved.</p>
            </div>
        </footer>
    )
}
