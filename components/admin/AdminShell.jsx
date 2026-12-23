'use client'
import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { useEffect, useState } from 'react'
import {
    LayoutDashboard, ShoppingBag, Store, Package, Boxes, Barcode, Truck, Users, Wallet, BarChart3, TicketPercent, MapPin, Star, UserCog, Settings, ScrollText,
    Bell, Menu, X, LogOut, KeyRound, ExternalLink, FolderTree, ClipboardList, Volume2, VolumeX,
} from 'lucide-react'
import Logo from '@/components/Logo'
import { ReauthDialog } from './client'
import { useStaffNotifications, AlertPopups } from './OrderAlerts'
import { api } from '@/lib/client/api'
import { cx } from './ui'

const NAV = [
    { group: 'Overview', items: [{ href: '/admin', label: 'Dashboard', icon: LayoutDashboard, perm: 'dashboard.view', exact: true }] },
    { group: 'Sales', items: [
        { href: '/admin/orders', label: 'Orders', icon: ShoppingBag, perm: 'orders.view' },
        { href: '/admin/pos', label: 'New in-store sale', icon: Store, perm: 'pos.sell' },
        { href: '/admin/customers', label: 'Customers', icon: Users, perm: 'customers.view' },
        { href: '/admin/coupons', label: 'Coupons', icon: TicketPercent, perm: 'coupons.manage' },
        { href: '/admin/reviews', label: 'Reviews', icon: Star, perm: 'reviews.manage' },
    ] },
    { group: 'Catalogue & stock', items: [
        { href: '/admin/products', label: 'Products', icon: Package, perm: 'products.view' },
        { href: '/admin/catalog', label: 'Categories & brands', icon: FolderTree, perm: 'catalog.manage' },
        { href: '/admin/inventory', label: 'Inventory', icon: Boxes, perm: 'inventory.view' },
        { href: '/admin/imei', label: 'IMEI / serials', icon: Barcode, perm: 'imei.view' },
    ] },
    { group: 'Purchasing', items: [
        { href: '/admin/suppliers', label: 'Suppliers', icon: Truck, perm: 'suppliers.view' },
        { href: '/admin/purchase-orders', label: 'Purchase orders', icon: ClipboardList, perm: 'suppliers.view' },
    ] },
    { group: 'Finance', items: [
        { href: '/admin/reports', label: 'Reports', icon: BarChart3, perm: 'reports.view' },
        { href: '/admin/expenses', label: 'Expenses', icon: Wallet, perm: 'finance.view' },
    ] },
    { group: 'Settings', items: [
        { href: '/admin/delivery', label: 'Delivery zones', icon: MapPin, perm: 'delivery.manage' },
        { href: '/admin/staff', label: 'Staff & roles', icon: UserCog, perm: 'staff.view' },
        { href: '/admin/settings', label: 'Store settings', icon: Settings, perm: 'settings.manage' },
        { href: '/admin/audit', label: 'Audit log', icon: ScrollText, perm: 'audit.view' },
    ] },
]

function Notifications({ n }) {
    const { data, markRead, sound, toggleSound, desktop, enableDesktop } = n
    const [open, setOpen] = useState(false)
    const markAll = () => markRead(data.items.filter((x) => !x.is_read).map((x) => x.id))
    return (
        <div className="relative">
            <button onClick={() => setOpen((v) => !v)} className="relative p-2 rounded-full hover:bg-slate-100" aria-label="Notifications">
                <Bell size={20} />{data.unread > 0 && <span className="absolute top-0.5 right-0.5 min-w-4 h-4 px-1 text-[10px] rounded-full bg-red-500 text-white grid place-items-center">{data.unread}</span>}
            </button>
            {open && (
                <div className="absolute right-0 mt-2 w-80 max-h-[70vh] overflow-auto bg-white border border-slate-200 rounded-xl shadow-xl z-50">
                    <div className="flex items-center justify-between px-4 py-2.5 border-b border-slate-100 text-sm"><b>Notifications</b>{data.unread > 0 && <button onClick={markAll} className="text-xs text-blue-700">Mark all read</button>}</div>
                    <div className="flex items-center gap-3 px-4 py-2 border-b border-slate-100 text-xs text-slate-600 bg-slate-50">
                        <button onClick={toggleSound} className="flex items-center gap-1 hover:text-slate-900">{sound ? <Volume2 size={14} /> : <VolumeX size={14} />} Sound {sound ? 'on' : 'off'}</button>
                        {desktop === 'default' && <button onClick={enableDesktop} className="text-blue-700">Turn on desktop alerts</button>}
                        {desktop === 'granted' && <span className="text-green-700">Desktop alerts on</span>}
                        {desktop === 'denied' && <span className="text-slate-400" title="Allow notifications for this site in your browser settings">Desktop alerts blocked</span>}
                    </div>
                    {data.items.length ? data.items.map((x) => (
                        <Link key={x.id} href={x.link || '#'} onClick={() => { setOpen(false); markRead([x.id]) }} className={cx('block px-4 py-3 border-b border-slate-50 hover:bg-slate-50', !x.is_read && 'bg-blue-50/50')}>
                            <p className="text-sm font-medium text-slate-800">{x.title}</p>
                            {x.body && <p className="text-xs text-slate-500 mt-0.5">{x.body}</p>}
                            <p className="text-[10px] text-slate-400 mt-1">{new Date(x.created_at).toLocaleString('en-NG', { dateStyle: 'short', timeStyle: 'short' })}</p>
                        </Link>
                    )) : <p className="px-4 py-8 text-center text-sm text-slate-400">You're all caught up.</p>}
                </div>
            )}
        </div>
    )
}

export default function AdminShell({ user, children }) {
    const pathname = usePathname()
    const router = useRouter()
    const [open, setOpen] = useState(false)
    const [menu, setMenu] = useState(false)
    const notif = useStaffNotifications()
    useEffect(() => { setOpen(false); setMenu(false) }, [pathname])
    const logout = async () => { await api('auth/logout', { method: 'POST' }).catch(() => {}); router.push('/admin/login'); router.refresh() }
    const isActive = (it) => (it.exact ? pathname === it.href : pathname === it.href || pathname.startsWith(it.href + '/'))
    const nav = NAV.map((g) => ({ ...g, items: g.items.filter((i) => user.permissions.includes(i.perm)) })).filter((g) => g.items.length)

    const Sidebar = (
        <nav className="flex flex-col gap-5 py-5 text-sm">
            {nav.map((g) => (
                <div key={g.group}>
                    <p className="px-5 text-[10px] uppercase tracking-wider text-slate-400 mb-1.5">{g.group}</p>
                    {g.items.map((it) => (
                        <Link key={it.href} href={it.href} className={cx('flex items-center gap-3 px-5 py-2 border-r-4 transition', isActive(it) ? 'bg-slate-100 text-slate-900 border-green-600 font-medium' : 'border-transparent text-slate-600 hover:bg-slate-50')}>
                            <it.icon size={17} /> {it.label}
                        </Link>
                    ))}
                </div>
            ))}
        </nav>
    )
    return (
        <div className="min-h-screen bg-slate-50 flex flex-col">
            <header className="h-16 bg-white border-b border-slate-200 flex items-center justify-between px-4 sm:px-6 sticky top-0 z-40 print:hidden">
                <div className="flex items-center gap-3">
                    <button className="lg:hidden" onClick={() => setOpen(true)} aria-label="Open menu"><Menu size={22} /></button>
                    <Logo href="/admin" compact />
                    <span className="hidden sm:inline text-xs font-medium px-2 py-0.5 rounded-full bg-slate-800 text-white">Admin</span>
                </div>
                <div className="flex items-center gap-2">
                    <Link href="/" target="_blank" className="hidden sm:flex items-center gap-1 text-xs text-slate-500 hover:text-slate-800 mr-2">View store <ExternalLink size={12} /></Link>
                    <Notifications n={notif} />
                    <div className="relative">
                        <button onClick={() => setMenu((v) => !v)} className="flex items-center gap-2 pl-2 pr-1 py-1 rounded-full hover:bg-slate-100">
                            <span className="size-8 rounded-full bg-green-600 text-white grid place-items-center text-sm font-medium">{user.name.charAt(0)}</span>
                            <span className="hidden md:block text-left leading-tight"><span className="block text-sm text-slate-800">{user.name}</span><span className="block text-[11px] text-slate-500">{user.roleName}</span></span>
                        </button>
                        {menu && (
                            <div className="absolute right-0 mt-2 w-52 bg-white border border-slate-200 rounded-xl shadow-xl z-50 py-1 text-sm">
                                <Link href="/admin/account" className="flex items-center gap-2 px-4 py-2 hover:bg-slate-50"><KeyRound size={15} /> Change password</Link>
                                <button onClick={logout} className="w-full flex items-center gap-2 px-4 py-2 hover:bg-slate-50 text-red-600"><LogOut size={15} /> Sign out</button>
                            </div>
                        )}
                    </div>
                </div>
            </header>
            <div className="flex flex-1">
                <aside className="hidden lg:block w-60 shrink-0 bg-white border-r border-slate-200 print:hidden"><div className="sticky top-16 max-h-[calc(100vh-4rem)] overflow-y-auto">{Sidebar}</div></aside>
                {open && (
                    <div className="fixed inset-0 z-50 lg:hidden" onClick={() => setOpen(false)}>
                        <div className="absolute inset-0 bg-slate-900/40" />
                        <aside className="absolute left-0 top-0 bottom-0 w-72 bg-white overflow-y-auto" onClick={(e) => e.stopPropagation()}>
                            <div className="flex items-center justify-between px-5 h-16 border-b border-slate-100"><Logo href="/admin" compact /><button onClick={() => setOpen(false)} aria-label="Close menu"><X size={20} /></button></div>
                            {Sidebar}
                        </aside>
                    </div>
                )}
                <main className="flex-1 min-w-0 p-4 sm:p-6 lg:p-8">{children}</main>
            </div>
            <AlertPopups popups={notif.popups} dismiss={notif.dismiss} markRead={notif.markRead} />
            <ReauthDialog />
        </div>
    )
}
