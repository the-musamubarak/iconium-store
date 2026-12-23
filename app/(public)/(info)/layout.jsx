export default function InfoLayout({ children }) {
    return <div className="mx-6"><article className="max-w-3xl mx-auto my-10 text-slate-600 leading-relaxed [&_h1]:text-3xl [&_h1]:font-semibold [&_h1]:text-slate-800 [&_h2]:text-lg [&_h2]:font-semibold [&_h2]:text-slate-800 [&_h2]:mt-8 [&_h2]:mb-2 [&_p]:mt-3 [&_ul]:list-disc [&_ul]:pl-5 [&_ul]:mt-3 [&_li]:mt-1 [&_ol]:list-decimal [&_ol]:pl-5 [&_ol]:mt-3">{children}</article></div>
}
