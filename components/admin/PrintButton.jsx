'use client'
export default function PrintButton() {
    return <button onClick={() => window.print()} className="mt-6 print:hidden bg-slate-800 text-white px-5 py-2 rounded-lg">Print</button>
}
