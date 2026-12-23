import { assets } from '@/assets/assets'
import { ArrowRightIcon, ChevronRightIcon } from 'lucide-react'
import Image from 'next/image'
import Link from 'next/link'
import CategoriesMarquee from './CategoriesMarquee'
import { naira } from '@/lib/money'

// Layout, colours, spacing and imagery preserved from the original GoCart hero; only the mint panel copy changed.
const Hero = ({ startingPriceKobo = 500000, announcement, categories = [] }) => {
    return (
        <div className='mx-6'>
            <div className='flex max-xl:flex-col gap-8 max-w-7xl mx-auto my-10'>
                <div className='relative flex-1 flex flex-col bg-green-200 rounded-3xl xl:min-h-100 group'>
                    <div className='p-5 sm:p-16'>
                        <Link href='/shop?sort=newest' className='inline-flex items-center gap-3 bg-green-300 text-green-600 pr-4 p-1 rounded-full text-xs sm:text-sm'>
                            <span className='bg-green-600 px-3 py-1 max-sm:ml-1 rounded-full text-white text-xs whitespace-nowrap'>JUST LAUNCHED</span> {announcement || 'Welcome to ICONIUM — discover your next favourite gadget.'} <ChevronRightIcon className='group-hover:ml-2 transition-all shrink-0' size={16} />
                        </Link>
                        <h1 className='text-3xl sm:text-5xl leading-[1.2] my-3 font-medium bg-gradient-to-r from-slate-600 to-[#A0FF74] bg-clip-text text-transparent max-w-xs sm:max-w-md'>
                            Gadgets you&apos;ll love. Prices you&apos;ll trust.
                        </h1>
                        <p className='text-slate-700 text-sm sm:text-base font-medium'>The right tech. The right price.</p>
                        <div className='text-slate-800 text-sm font-medium mt-4 sm:mt-8'>
                            <p>Starts from</p>
                            <p className='text-3xl'>{naira(startingPriceKobo)}</p>
                        </div>
                        <Link href='/shop' className='inline-block bg-slate-800 text-white text-sm py-2.5 px-7 sm:py-5 sm:px-12 mt-4 sm:mt-10 rounded-md hover:bg-slate-900 hover:scale-103 active:scale-95 transition'>SHOP NOW</Link>
                    </div>
                    <Image className='sm:absolute bottom-0 right-0 md:right-10 w-full sm:max-w-sm' src={assets.hero_model_img} alt='Happy customer listening to music on wireless headphones' priority sizes='(max-width: 640px) 100vw, 384px' />
                </div>
                <div className='flex flex-col md:flex-row xl:flex-col gap-5 w-full xl:max-w-sm text-sm text-slate-600'>
                    <Link href='/shop?sort=popular' className='flex-1 flex items-center justify-between w-full bg-orange-200 rounded-3xl p-6 px-8 group'>
                        <div>
                            <p className='text-3xl font-medium bg-gradient-to-r from-slate-800 to-[#FFAD51] bg-clip-text text-transparent max-w-40'>Best products</p>
                            <p className='flex items-center gap-1 mt-4'>View more <ArrowRightIcon className='group-hover:ml-2 transition-all' size={18} /> </p>
                        </div>
                        <Image className='w-35' src={assets.hero_product_img1} alt='Wireless earbuds' sizes='140px' />
                    </Link>
                    <Link href='/shop?sort=discount' className='flex-1 flex items-center justify-between w-full bg-blue-200 rounded-3xl p-6 px-8 group'>
                        <div>
                            <p className='text-3xl font-medium bg-gradient-to-r from-slate-800 to-[#78B2FF] bg-clip-text text-transparent max-w-40'>20% discounts</p>
                            <p className='flex items-center gap-1 mt-4'>View more <ArrowRightIcon className='group-hover:ml-2 transition-all' size={18} /> </p>
                        </div>
                        <Image className='w-35' src={assets.hero_product_img2} alt='Smart watch' sizes='140px' />
                    </Link>
                </div>
            </div>
            <CategoriesMarquee categories={categories} />
        </div>
    )
}

export default Hero
