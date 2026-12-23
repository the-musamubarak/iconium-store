// Placeholder shown instantly while a product listing (shop, category, brand, search) loads.
export function GridSkeleton({ count = 8 }) {
    return (
        <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-4 gap-4 sm:gap-6" aria-hidden="true">
            {Array.from({ length: count }, (_, i) => (
                <div key={i} className="animate-pulse">
                    <div className="aspect-square rounded-lg bg-slate-100" />
                    <div className="h-3.5 bg-slate-100 rounded mt-3 w-4/5" />
                    <div className="h-3.5 bg-slate-100 rounded mt-2 w-1/3" />
                </div>
            ))}
        </div>
    )
}

export default function ListingSkeleton() {
    return (
        <div className="mx-6" role="status" aria-label="Loading products">
            <div className="max-w-7xl mx-auto">
                <div className="h-4 w-40 bg-slate-100 rounded mt-6 animate-pulse" />
                <div className="my-6 space-y-2 animate-pulse">
                    <div className="h-7 w-64 bg-slate-100 rounded" />
                    <div className="h-4 w-24 bg-slate-100 rounded" />
                </div>
                <div className="flex gap-8">
                    <aside className="hidden lg:block w-56 shrink-0 space-y-3 animate-pulse">
                        {Array.from({ length: 7 }, (_, i) => <div key={i} className="h-4 bg-slate-100 rounded" style={{ width: `${60 + ((i * 17) % 35)}%` }} />)}
                    </aside>
                    <div className="flex-1 min-w-0"><GridSkeleton /></div>
                </div>
            </div>
        </div>
    )
}
