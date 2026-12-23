'use client'
import { useEffect, useRef } from 'react'
import { Provider } from 'react-redux'
import { makeStore } from '../lib/store'
import { hydrate } from '../lib/features/cart/cartSlice'
import { hydrateWishlist } from '../lib/features/wishlist/wishlistSlice'

const CART_KEY = 'iconium.cart.v1'
const WISH_KEY = 'iconium.wishlist.v1'
const read = (k) => { try { return JSON.parse(localStorage.getItem(k) || 'null') } catch { return null } }
const write = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)) } catch { /* storage unavailable */ } }

export default function StoreProvider({ children }) {
    const storeRef = useRef(undefined)
    if (!storeRef.current) storeRef.current = makeStore()

    useEffect(() => {
        const store = storeRef.current
        store.dispatch(hydrate(read(CART_KEY) || {}))
        store.dispatch(hydrateWishlist(read(WISH_KEY) || []))
        let last = store.getState()
        const unsub = store.subscribe(() => {
            const s = store.getState()
            if (s.cart.items !== last.cart.items && s.cart.hydrated) write(CART_KEY, s.cart.items)
            if (s.wishlist.slugs !== last.wishlist.slugs) write(WISH_KEY, s.wishlist.slugs)
            last = s
        })
        // keep tabs in sync
        const onStorage = (e) => {
            if (e.key === CART_KEY) store.dispatch(hydrate(read(CART_KEY) || {}))
            if (e.key === WISH_KEY) store.dispatch(hydrateWishlist(read(WISH_KEY) || []))
        }
        window.addEventListener('storage', onStorage)
        return () => { unsub(); window.removeEventListener('storage', onStorage) }
    }, [])

    return <Provider store={storeRef.current}>{children}</Provider>
}
