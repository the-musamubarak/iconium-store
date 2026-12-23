import { Truck, ShieldCheck, BadgeCheck, Headset, Landmark, RotateCcw } from 'lucide-react'
import Title from './Title'

const specs = [
    { title: 'Nationwide Delivery', description: 'We deliver to all 36 states and the FCT, with fast same-city delivery.', icon: Truck, accent: '#05DF72' },
    { title: 'Original Products', description: 'Genuine devices only — every phone is checked and its IMEI recorded.', icon: BadgeCheck, accent: '#4F39F6' },
    { title: 'Real Warranty', description: 'Clear warranty on every device, backed by our store and our records.', icon: ShieldCheck, accent: '#FF8904' },
    { title: 'Simple Bank Transfer', description: 'Pay by transfer, upload your receipt, and we confirm quickly.', icon: Landmark, accent: '#0EA5E9' },
    { title: 'Easy Returns', description: 'Something wrong? We make returns and replacements straightforward.', icon: RotateCcw, accent: '#EC4899' },
    { title: 'WhatsApp Support', description: 'Chat with a real person before and after you buy.', icon: Headset, accent: '#22C55E' },
]

export default function OurSpecs() {
    return (
        <div className='px-6 my-20 max-w-6xl mx-auto'>
            <Title visibleButton={false} title='Why shop with ICONIUM' description='Top-tier service and convenience so buying your next gadget is smooth, secure and hassle-free.' />
            <div className='grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-7 gap-y-10 mt-16'>
                {specs.map((spec) => (
                    <div className='relative h-40 px-8 flex flex-col items-center justify-center w-full text-center border rounded-lg group' style={{ backgroundColor: spec.accent + '10', borderColor: spec.accent + '30' }} key={spec.title}>
                        <h3 className='text-slate-800 font-medium'>{spec.title}</h3>
                        <p className='text-sm text-slate-600 mt-3'>{spec.description}</p>
                        <div className='absolute -top-5 text-white size-10 flex items-center justify-center rounded-md group-hover:scale-105 transition' style={{ backgroundColor: spec.accent }}><spec.icon size={20} /></div>
                    </div>
                ))}
            </div>
        </div>
    )
}
