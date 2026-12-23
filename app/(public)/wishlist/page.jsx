import WishlistView from '@/components/WishlistView'
import { listProducts } from '@/lib/server/services/catalog'
export const revalidate = 300
export const metadata = { title: "My wishlist", robots: { index: false } }
export default async function WishlistPage() {
    // Wishlist slugs live on the device; we send a catalogue snapshot and filter client-side.
    const all = await listProducts({ perPage: 60, sort: 'newest' })
    return <WishlistView products={all.items} />
}
