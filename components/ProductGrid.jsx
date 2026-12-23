import ProductCard from './ProductCard'

export default function ProductGrid({ products, priorityCount = 0 }) {
    if (!products?.length) return <p className="text-center text-slate-500 py-16">No products found.</p>
    return (
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-4">
            {products.map((p, i) => <ProductCard key={p.id} product={p} priority={i < priorityCount} />)}
        </div>
    )
}
