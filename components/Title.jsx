import { ArrowRight } from 'lucide-react'
import Link from 'next/link'

const Title = ({ title, description, visibleButton = true, href = '/shop', as: H = 'h2' }) => (
    <div className='flex flex-col items-center'>
        <H className='text-2xl font-semibold text-slate-800 text-center'>{title}</H>
        <div className='flex flex-wrap justify-center items-center gap-x-5 gap-y-1 text-sm text-slate-600 mt-2'>
            {description && <p className='max-w-lg text-center'>{description}</p>}
            {visibleButton && <Link href={href} className='text-green-600 flex items-center gap-1'>View more <ArrowRight size={14} /></Link>}
        </div>
    </div>
)
export default Title
