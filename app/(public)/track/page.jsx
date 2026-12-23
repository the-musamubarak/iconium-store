import TrackForm from '@/components/TrackForm'
export const metadata = { title: 'Track your order', description: 'Check the status of your ICONIUM order with your order number and phone number.', alternates: { canonical: '/track' } }
export default function TrackPage() {
    return (
        <div className="mx-6 min-h-[60vh] grid place-items-center">
            <div className="w-full max-w-md my-12">
                <h1 className="text-2xl font-semibold text-slate-800">Track your order</h1>
                <p className="text-slate-500 text-sm mt-1">Enter the order number from your confirmation (e.g. ICN-2026-000123) and the phone number you used at checkout.</p>
                <TrackForm />
            </div>
        </div>
    )
}
