// Demo catalogue: 150 products — Tecno & Infinix phones, chargers, earphones and screen guards.
// Used by `npm run db:seed:demo` on an empty shop, or run on its own to load it into an existing shop:
//   npm run db:seed:catalog   -> adds the 150 demo products, ARCHIVES all other products (reversible in Admin → Products)
//                                and hides categories/brands that end up empty.
// Prices, specs and IMEIs are DEMO data (test IMEIs start with 35999). Replace before going live.
import { pathToFileURL } from 'node:url'
import { eq, sql, inArray, notInArray } from 'drizzle-orm'

const slugify = (x) => x.toLowerCase().replace(/\+/g, ' plus').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
const K = (naira) => Math.round(naira * 100)
let seed = 20261220
const rnd = () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648 }
const pick = (arr) => arr[Math.floor(rnd() * arr.length)]
const roundTo = (n, step = 500) => Math.round(n / step) * step
const COLOUR_NAMES = { black: 'Starry Black', blue: 'Ocean Blue', green: 'Mint Green', gold: 'Sunset Gold', purple: 'Lavender Purple', silver: 'Glacier Silver',
    orange: 'Sunrise Orange', teal: 'Lagoon Teal', pink: 'Blossom Pink', red: 'Flame Red', grey: 'Titanium Grey', cyan: 'Aurora Cyan' }

// ---------------------------------------------------------------- phones
const TIERS = {
    entry: { ram: [['3GB', '64GB'], ['4GB', '128GB']], price: [72000, 98000], display: '6.6" HD+ IPS, 90Hz', chips: ['Unisoc T606', 'MediaTek Helio G36', 'Unisoc T615'], cams: ['13MP AI dual camera', '13MP + depth'], battery: '5,000 mAh, 10W', os: 'Android 14 (Go edition)',
        blurb: (n) => `${n}: big screen, long-lasting 5,000 mAh battery and a clear 13MP camera at a friendly price.` },
    budget: { ram: [['8GB', '128GB'], ['8GB', '256GB']], price: [135000, 215000], display: '6.78" FHD+ IPS, 120Hz', chips: ['MediaTek Helio G85', 'MediaTek Helio G88', 'MediaTek Helio G91', 'MediaTek Helio G99'], cams: ['50MP AI camera', '108MP main camera', '50MP + 2MP'], battery: '5,000 mAh, 18W–33W', os: 'Android 14',
        blurb: (n) => `${n}: smooth 120Hz display, sharp AI camera and a 5,000 mAh battery that lasts all day.` },
    mid: { ram: [['8GB', '256GB'], ['12GB', '256GB']], price: [250000, 390000], display: '6.78" AMOLED, 120Hz', chips: ['MediaTek Helio G99 Ultimate', 'MediaTek Dimensity 6080', 'MediaTek Dimensity 7020', 'MediaTek Helio G100'], cams: ['108MP main + 2MP', '50MP OIS + 50MP selfie', '64MP main + 8MP ultra wide'], battery: '5,000 mAh, 45W–70W', os: 'Android 14',
        blurb: (n) => `${n}: AMOLED display, flagship-style camera and super-fast charging — great value in the mid range.` },
    upper: { ram: [['12GB', '256GB'], ['12GB', '512GB']], price: [420000, 640000], display: '6.78" curved AMOLED, 144Hz', chips: ['MediaTek Dimensity 8020', 'MediaTek Dimensity 8200 Ultimate', 'MediaTek Dimensity 8350'], cams: ['50MP OIS + 50MP ultra wide + 50MP selfie', '108MP OIS + 13MP', '50MP periscope portrait system'], battery: '5,000 mAh, 70W–100W', os: 'Android 14',
        blurb: (n) => `${n}: premium curved AMOLED, powerful 5G chip and pro-grade cameras for creators and gamers.` },
    flagship: { ram: [['8GB', '256GB'], ['12GB', '512GB']], price: [690000, 1350000], display: 'Foldable LTPO AMOLED, 120Hz + cover screen', chips: ['MediaTek Dimensity 8050', 'MediaTek Dimensity 9000+'], cams: ['50MP + 50MP ultra wide + 32MP selfie', '64MP + 13MP'], battery: '4,000–5,000 mAh, 45W–70W', os: 'Android 14',
        blurb: (n) => `${n}: a stylish foldable 5G phone with a large inner display, handy cover screen and flagship cameras.` },
}
const TECNO = [
    ['Pop 8', 'entry', 'square'], ['Pop 9', 'entry', 'ring', true], ['Spark Go 2024', 'entry', 'square'], ['Spark Go 1', 'entry', 'pill', true], ['Spark 20', 'budget', 'square'],
    ['Spark 10', 'budget', 'ring'], ['Spark 10 Pro', 'budget', 'ring'], ['Spark 20C', 'budget', 'square'], ['Spark 20 Pro', 'budget', 'square'],
    ['Spark 20 Pro+', 'budget', 'ring'], ['Spark 30C', 'budget', 'pill', true], ['Spark 30', 'budget', 'square', true], ['Spark 30 Pro', 'budget', 'square', true],
    ['Pova 5', 'budget', 'pill'], ['Pova 6 Neo', 'budget', 'pill', true], ['Pova 5 Pro', 'mid', 'pill'], ['Pova 6 Pro', 'mid', 'pill', true],
    ['Camon 20', 'mid', 'ring'], ['Camon 20 Pro', 'mid', 'ring'], ['Camon 20 Premier', 'upper', 'ring'], ['Camon 30 Pro', 'mid', 'square'],
    ['Camon 30', 'mid', 'square'], ['Camon 30 Premier', 'upper', 'square'], ['Camon 40', 'mid', 'ring', true], ['Camon 40 Pro', 'upper', 'ring', true],
    ['Phantom X2', 'upper', 'pill'], ['Phantom X2 Pro', 'upper', 'pill'], ['Phantom V Flip', 'flagship', 'ring'], ['Phantom V Fold', 'flagship', 'square'], ['Phantom V Flip 2', 'flagship', 'ring', true],
]
const INFINIX = [
    ['Smart 8', 'entry', 'ring'], ['Smart 8 Pro', 'entry', 'ring'], ['Hot 40i', 'budget', 'pill'], ['Smart 9', 'entry', 'ring', true], ['Smart 9 HD', 'entry', 'pill', true],
    ['Hot 30i', 'budget', 'pill'], ['Hot 30', 'budget', 'pill'], ['Hot 30 Play', 'budget', 'square'], ['Hot 40', 'budget', 'square'], ['Hot 40 Pro', 'budget', 'square'],
    ['Hot 50i', 'budget', 'pill', true], ['Hot 50', 'budget', 'pill', true], ['Hot 50 Pro', 'budget', 'pill', true], ['Hot 50 Pro+', 'mid', 'pill', true],
    ['Note 30', 'mid', 'ring'], ['Note 30 Pro', 'mid', 'ring'], ['Note 30 VIP', 'upper', 'ring'], ['Note 40', 'mid', 'ring'], ['Note 40 Pro', 'mid', 'ring'],
    ['Note 40 Pro+ 5G', 'upper', 'ring'], ['Note 50', 'mid', 'square', true], ['Note 50 Pro', 'mid', 'square', true],
    ['Zero 30 4G', 'mid', 'square'], ['Zero 30 5G', 'upper', 'square'], ['Zero 40 4G', 'mid', 'square', true], ['Zero 40 5G', 'upper', 'square', true],
    ['GT 20 Pro', 'upper', 'pill'], ['GT 30 Pro', 'upper', 'pill', true], ['Zero Flip', 'flagship', 'ring', true], ['Note 40S', 'mid', 'ring'],
]
const ALL_COLOURS = Object.keys(COLOUR_NAMES)

function phone(brand, [model, tier, style, isNew]) {
    const t = TIERS[tier]
    const name = `${brand} ${model}`
    const base = roundTo(t.price[0] + rnd() * (t.price[1] - t.price[0]), 1000)
    const colours = [pick(ALL_COLOURS)]
    while (colours.length < 2) { const c = pick(ALL_COLOURS); if (!colours.includes(c)) colours.push(c) }
    const chip = pick(t.chips), cam = pick(t.cams)
    const code = slugify(model).replace(/-/g, '').toUpperCase()
    const bp = brand === 'Tecno' ? 'TEC' : 'INF'
    const variants = t.ram.map(([ram, storage], i) => {
        const price = roundTo(base * (i ? 1.12 : 1), 1000)
        const c = colours[i]
        return {
            sku: `${bp}-${code}-${ram.replace('GB', '')}${storage.replace('GB', '')}-${c.slice(0, 3).toUpperCase()}`,
            name: `${ram} / ${storage} • ${COLOUR_NAMES[c]}`,
            attributes: { ram, storage, colour: COLOUR_NAMES[c], condition: 'Brand new', network: /5G|Phantom V|Flip|Fold|upper/.test(name + tier) ? '5G' : '4G' },
            price, compare: rnd() < 0.6 ? roundTo(price * (1.06 + rnd() * 0.1), 1000) : null, cost: roundTo(price * 0.87, 500), units: 2 + Math.floor(rnd() * 4),
        }
    })
    return {
        name, brand, cat: 'Smartphones', type: 'PHONE', isNew: !!isNew, featured: tier === 'upper' && rnd() < 0.5, warranty: 12,
        images: [`demo/phone-${style}-${colours[0]}`, `demo/phone-${style}-${colours[1]}`, `demo/phone-back-${colours[0]}`],
        short: t.blurb(name),
        specs: [
            { label: 'Display', value: t.display }, { label: 'Processor', value: chip }, { label: 'Main camera', value: cam },
            { label: 'Battery', value: t.battery }, { label: 'Operating system', value: `${t.os}, ${brand === 'Tecno' ? 'HiOS' : 'XOS'}` },
            { label: 'SIM', value: 'Dual Nano SIM' }, { label: 'In the box', value: 'Phone, charger, USB cable, case, SIM tool' },
        ],
        variants,
    }
}

// ---------------------------------------------------------------- accessories
const acc = (name, brand, cat, img, short, specs, variants, extra = {}) => ({ name, brand, cat, type: 'ACCESSORY', images: Array.isArray(img) ? img.map((i) => `demo/${i}`) : [`demo/${img}`], short, specs, variants, warranty: extra.warranty ?? 6, isNew: !!extra.isNew, featured: !!extra.featured })
const v = (sku, name, attributes, price, cost, qty, compare) => ({ sku, name, attributes, price, cost, qty, compare })

const CHARGERS = [
    acc('Oraimo 10W USB Charger with Micro-USB Cable', 'Oraimo', 'Chargers & Power Banks', ['charger-kit-white', 'charger-white-a'], 'Reliable everyday charger with a 1m micro-USB cable for older Tecno & Infinix phones.', [{ label: 'Output', value: '10W USB-A' }, { label: 'Cable', value: 'Micro-USB, 1m' }], [v('D-ORM-10W-MU', 'White • Micro-USB kit', { colour: 'White', compatibility: 'Micro-USB phones' }, 3500, 2000, 60, 4500)]),
    acc('Oraimo 18W Fast Charger with Type-C Cable', 'Oraimo', 'Chargers & Power Banks', ['charger-kit-white', 'charger-white-a'], 'Quick charge your phone up to 2× faster. Type-C cable included.', [{ label: 'Output', value: '18W QC3.0' }, { label: 'Plug', value: 'UK 3-pin' }], [v('D-ORM-18W-C', 'White • Type-C kit', { colour: 'White', compatibility: 'Android Type-C' }, 6500, 4000, 50, 8000)]),
    acc('Oraimo 20W PD USB-C Charger', 'Oraimo', 'Chargers & Power Banks', 'charger-white-c', 'Compact USB-C PD charger for fast charging Android phones and iPhone.', [{ label: 'Output', value: '20W USB-C PD' }], [v('D-ORM-20W-PD-W', 'White', { colour: 'White', compatibility: 'Android / iPhone' }, 8500, 5200, 40, 10500), v('D-ORM-20W-PD-B', 'Black', { colour: 'Black', compatibility: 'Android / iPhone' }, 8500, 5200, 30, 10500)], { isNew: true }),
    acc('Oraimo 25W Super Fast Charger', 'Oraimo', 'Chargers & Power Banks', 'charger-black-c', '25W PD charging for Samsung, Tecno and Infinix phones.', [{ label: 'Output', value: '25W USB-C PD/PPS' }], [v('D-ORM-25W', 'Black', { colour: 'Black', compatibility: 'Android Type-C' }, 10500, 6800, 35, 12500)]),
    acc('Oraimo 33W Dual-Port Fast Charger', 'Oraimo', 'Chargers & Power Banks', ['charger-white-dual', 'charger-black-dual'], 'Charge two devices at once with USB-C and USB-A ports.', [{ label: 'Output', value: '33W total (USB-C + USB-A)' }], [v('D-ORM-33W-DUAL', 'White', { colour: 'White', compatibility: 'Universal' }, 13500, 8800, 30, 16000)]),
    acc('Oraimo 65W GaN Charger', 'Oraimo', 'Chargers & Power Banks', 'charger-black-dual', 'Small GaN charger powerful enough for phones, tablets and laptops.', [{ label: 'Output', value: '65W GaN, 2× USB-C + 1× USB-A' }], [v('D-ORM-65W-GAN', 'Black', { colour: 'Black', compatibility: 'Phones / laptops' }, 24500, 16500, 15, 28000)], { featured: true }),
    acc('Tecno 18W Original Charger', 'Tecno', 'Chargers & Power Banks', ['charger-kit-white', 'charger-white-a'], 'Original-spec Tecno 18W charger with Type-C cable for Spark and Pop phones.', [{ label: 'Output', value: '18W' }, { label: 'Cable', value: 'Type-C, 1m' }], [v('D-TEC-18W', 'White • Type-C kit', { colour: 'White', compatibility: 'Tecno' }, 5500, 3300, 45)]),
    acc('Tecno 33W Flash Charger', 'Tecno', 'Chargers & Power Banks', ['charger-kit-white', 'charger-white-a'], 'Tecno 33W flash charging for Spark 20 Pro, Camon and Pova series.', [{ label: 'Output', value: '33W' }], [v('D-TEC-33W', 'White • Type-C kit', { colour: 'White', compatibility: 'Tecno' }, 9500, 6000, 30, 11500)]),
    acc('Tecno 45W Super Charger', 'Tecno', 'Chargers & Power Banks', ['charger-kit-black', 'charger-black-a'], '45W super charging kit for Pova 5 Pro, Camon 20 Pro and newer.', [{ label: 'Output', value: '45W' }], [v('D-TEC-45W', 'Black • Type-C kit', { colour: 'Black', compatibility: 'Tecno' }, 13500, 8700, 20)]),
    acc('Tecno 70W Ultra Charger', 'Tecno', 'Chargers & Power Banks', ['charger-kit-white', 'charger-white-a'], 'Fill up a Camon 30 from 1% to 100% in under an hour.', [{ label: 'Output', value: '70W' }], [v('D-TEC-70W', 'White • Type-C kit', { colour: 'White', compatibility: 'Tecno Camon / Phantom' }, 18500, 12000, 15, 21000)], { isNew: true }),
    acc('Infinix 18W Charger with Type-C Cable', 'Infinix', 'Chargers & Power Banks', ['charger-kit-white', 'charger-white-a'], 'Everyday 18W charger for Infinix Hot and Smart phones.', [{ label: 'Output', value: '18W' }], [v('D-INF-18W', 'White • Type-C kit', { colour: 'White', compatibility: 'Infinix' }, 5500, 3300, 45)]),
    acc('Infinix 33W Fast Charger', 'Infinix', 'Chargers & Power Banks', ['charger-kit-white', 'charger-white-a'], '33W fast charging kit for Hot 40 Pro, Note 30 and more.', [{ label: 'Output', value: '33W' }], [v('D-INF-33W', 'White • Type-C kit', { colour: 'White', compatibility: 'Infinix' }, 9500, 6000, 30)]),
    acc('Infinix 45W All-Round FastCharge', 'Infinix', 'Chargers & Power Banks', ['charger-kit-black', 'charger-black-a'], '45W charger for Note 40 and Zero series.', [{ label: 'Output', value: '45W' }], [v('D-INF-45W', 'Black • Type-C kit', { colour: 'Black', compatibility: 'Infinix' }, 13500, 8700, 20, 15500)]),
    acc('Infinix 70W Hyper Charger', 'Infinix', 'Chargers & Power Banks', ['charger-kit-white', 'charger-white-a'], 'Fast 70W charging for Note 40 Pro and GT 20 Pro.', [{ label: 'Output', value: '70W' }], [v('D-INF-70W', 'White • Type-C kit', { colour: 'White', compatibility: 'Infinix Note / GT / Zero' }, 18500, 12000, 12)]),
    acc('ICONIUM Select 12W Dual USB Charger', 'ICONIUM Select', 'Chargers & Power Banks', 'charger-white-dual', 'Budget dual-USB wall charger — charge a phone and earbuds together.', [{ label: 'Output', value: '12W, 2× USB-A' }], [v('D-ISEL-12W-DUAL', 'White', { colour: 'White', compatibility: 'Universal' }, 3000, 1500, 80)]),
    acc('ICONIUM Select 20W USB-C Charger', 'ICONIUM Select', 'Chargers & Power Banks', 'charger-black-c', 'Affordable 20W PD charger, tested and certified safe.', [{ label: 'Output', value: '20W USB-C PD' }], [v('D-ISEL-20W', 'Black', { colour: 'Black', compatibility: 'Universal' }, 5500, 3000, 50, 7000)]),
    acc('Oraimo Car Charger 36W Dual Port', 'Oraimo', 'Chargers & Power Banks', 'car-charger', 'Fast charge two phones on the road. Fits any car socket.', [{ label: 'Output', value: '36W (USB-C PD + USB-A QC)' }], [v('D-ORM-CAR36', 'Black', { colour: 'Black', compatibility: 'Universal' }, 7500, 4500, 30)]),
    acc('ICONIUM Select Car Charger 18W', 'ICONIUM Select', 'Chargers & Power Banks', 'car-charger', 'Simple, safe 18W car charger with LED ring.', [{ label: 'Output', value: '18W' }], [v('D-ISEL-CAR18', 'Black', { colour: 'Black', compatibility: 'Universal' }, 4000, 2200, 40)]),
    acc('Oraimo Traveler 10000mAh Power Bank', 'Oraimo', 'Chargers & Power Banks', ['powerbank-white', 'powerbank-black'], 'Slim pocket power bank — about 2 full charges for most phones.', [{ label: 'Capacity', value: '10,000 mAh' }, { label: 'Output', value: '12W' }], [v('D-ORM-PB10K-W', 'White', { colour: 'White' }, 12500, 8500, 30, 14500), v('D-ORM-PB10K-B', 'Black', { colour: 'Black' }, 12500, 8500, 25, 14500)]),
    acc('Oraimo 20000mAh Fast Power Bank 22.5W', 'Oraimo', 'Chargers & Power Banks', ['powerbank-black', 'powerbank-blue'], '22.5W fast charging, charges 3 devices together.', [{ label: 'Capacity', value: '20,000 mAh' }, { label: 'Output', value: '22.5W' }], [v('D-ORM-PB20K-225', 'Black', { colour: 'Black' }, 19500, 13500, 25, 23000)], { featured: true }),
    acc('Oraimo 27000mAh Power Bank', 'Oraimo', 'Chargers & Power Banks', 'powerbank-black', 'Massive capacity for long trips and power outages.', [{ label: 'Capacity', value: '27,000 mAh' }, { label: 'Output', value: '22.5W' }], [v('D-ORM-PB27K', 'Black', { colour: 'Black' }, 26500, 18500, 15)]),
    acc('Tecno 10000mAh Power Bank', 'Tecno', 'Chargers & Power Banks', 'powerbank-white', 'Light and compact power bank with dual USB output.', [{ label: 'Capacity', value: '10,000 mAh' }], [v('D-TEC-PB10K', 'White', { colour: 'White' }, 11000, 7400, 25)]),
    acc('Infinix 20000mAh Power Bank 18W', 'Infinix', 'Chargers & Power Banks', 'powerbank-blue', '18W two-way fast charging and LED power indicator.', [{ label: 'Capacity', value: '20,000 mAh' }, { label: 'Output', value: '18W' }], [v('D-INF-PB20K', 'Blue', { colour: 'Blue' }, 17500, 12000, 20, 20000)]),
    acc('ICONIUM Select 30000mAh Power Bank', 'ICONIUM Select', 'Chargers & Power Banks', 'powerbank-black', 'Up to 7 phone charges — perfect backup for NEPA days.', [{ label: 'Capacity', value: '30,000 mAh' }, { label: 'Output', value: '22.5W' }], [v('D-ISEL-PB30K', 'Black', { colour: 'Black' }, 24000, 16000, 12, 28000)]),
    acc('ICONIUM Select 15W Wireless Charging Pad', 'ICONIUM Select', 'Chargers & Power Banks', 'wireless-charger', 'Drop-and-charge wireless pad for Qi-enabled phones and earbuds.', [{ label: 'Output', value: '15W Qi' }], [v('D-ISEL-WPAD15', 'Black', { colour: 'Black', compatibility: 'Qi phones' }, 9000, 5500, 20)], { isNew: true }),
    acc('Oraimo Type-C Fast Charging Cable 1m', 'Oraimo', 'Chargers & Power Banks', ['cable-c-white', 'cable-c-black'], 'Tough 3A Type-C cable for fast charging and data transfer.', [{ label: 'Length', value: '1m' }, { label: 'Current', value: '3A' }], [v('D-ORM-CC-1M-W', 'White • 1m', { colour: 'White', size: '1m', compatibility: 'Type-C' }, 2500, 1300, 80), v('D-ORM-CC-1M-B', 'Black • 1m', { colour: 'Black', size: '1m', compatibility: 'Type-C' }, 2500, 1300, 70)]),
    acc('Oraimo Braided Type-C Cable 2m', 'Oraimo', 'Chargers & Power Banks', 'cable-c-black', 'Extra-long braided cable — charge from the bed or the couch.', [{ label: 'Length', value: '2m' }], [v('D-ORM-CC-2M', 'Black • 2m', { colour: 'Black', size: '2m', compatibility: 'Type-C' }, 3800, 2100, 50)]),
    acc('Oraimo Micro-USB Cable 1m', 'Oraimo', 'Chargers & Power Banks', ['cable-micro-black', 'cable-micro-white'], 'Durable micro-USB charging cable for older phones and accessories.', [{ label: 'Length', value: '1m' }], [v('D-ORM-MU-1M', 'Black • 1m', { colour: 'Black', size: '1m', compatibility: 'Micro-USB' }, 1800, 900, 80)]),
    acc('USB-C to USB-C 60W Cable 1m', 'ICONIUM Select', 'Chargers & Power Banks', 'cable-c-white', 'C-to-C cable for PD fast charging phones, tablets and laptops.', [{ label: 'Power', value: '60W PD' }, { label: 'Length', value: '1m' }], [v('D-ISEL-CTC60', 'White • 1m', { colour: 'White', size: '1m', compatibility: 'USB-C' }, 3500, 1800, 60)]),
    acc('USB-C to USB-C 100W Braided Cable 2m', 'ICONIUM Select', 'Chargers & Power Banks', 'cable-c-black', 'Heavy-duty 100W cable with e-marker chip.', [{ label: 'Power', value: '100W PD' }, { label: 'Length', value: '2m' }], [v('D-ISEL-CTC100', 'Black • 2m', { colour: 'Black', size: '2m', compatibility: 'USB-C' }, 6000, 3300, 30)]),
    acc('Tecno Type-C Original Cable', 'Tecno', 'Chargers & Power Banks', 'cable-c-white', 'Replacement Type-C cable for Tecno flash charging.', [{ label: 'Length', value: '1m' }], [v('D-TEC-CABLE-C', 'White • 1m', { colour: 'White', size: '1m', compatibility: 'Tecno' }, 2500, 1300, 60)]),
    acc('Infinix Type-C Original Cable', 'Infinix', 'Chargers & Power Banks', 'cable-c-white', 'Replacement Type-C cable for Infinix fast charging.', [{ label: 'Length', value: '1m' }], [v('D-INF-CABLE-C', 'White • 1m', { colour: 'White', size: '1m', compatibility: 'Infinix' }, 2500, 1300, 60)]),
    acc('3-in-1 Charging Cable (Type-C, Micro, Lightning)', 'ICONIUM Select', 'Chargers & Power Banks', 'cable-micro-black', 'One cable for every phone in the house.', [{ label: 'Connectors', value: 'Type-C, Micro-USB, Lightning' }], [v('D-ISEL-3IN1', 'Black • 1.2m', { colour: 'Black', size: '1.2m', compatibility: 'Universal' }, 3500, 1800, 50, 4500)]),
    acc('Oraimo 4-Port USB Charging Station', 'Oraimo', 'Chargers & Power Banks', 'charger-white-dual', 'Charge the whole family\'s phones from one plug with smart current sharing.', [{ label: 'Output', value: '40W total, 3× USB-A + 1× USB-C' }], [v('D-ORM-4PORT40', 'White', { colour: 'White', compatibility: 'Universal' }, 15500, 10000, 15)]),
    acc('Oraimo 18W Car Charger Kit with Cable', 'Oraimo', 'Chargers & Power Banks', 'car-charger', 'Car charger and Type-C cable in one box.', [{ label: 'Output', value: '18W' }], [v('D-ORM-CARKIT18', 'Black', { colour: 'Black', compatibility: 'Type-C' }, 6000, 3600, 25)]),
]

const cap = (x) => x.charAt(0).toUpperCase() + x.slice(1)
const tws = (name, brand, img, short, battery, price, qty, extra) => acc(name, brand, 'Wireless Earbuds', img, short, [{ label: 'Battery', value: battery }, { label: 'Connectivity', value: 'Bluetooth 5.3' }, { label: 'Water resistance', value: 'IPX4' }], [v(`D-${slugify(name).toUpperCase()}`.slice(0, 64), cap(img[0].split('-')[1]), { type: 'Earbuds', colour: cap(img[0].split('-')[1]), compatibility: 'Android / iOS' }, price, roundTo(price * 0.66, 100), qty, roundTo(price * 1.18, 500))], extra)
const EARPHONES = [
    tws('Oraimo FreePods 4 ANC Earbuds', 'Oraimo', ['tws-black', 'tws-white'], 'Active noise cancellation, deep bass and 35 hours total playtime.', 'Up to 35 hours with case', 28500, 20, { featured: true }),
    tws('Oraimo FreePods 3C Earbuds', 'Oraimo', ['tws-white', 'tws-black'], 'Clear calls with 4 mics and 36-hour battery life.', 'Up to 36 hours with case', 17500, 30),
    tws('Oraimo FreePods Lite Earbuds', 'Oraimo', ['tws-grey'], 'Light, comfortable earbuds with punchy sound.', 'Up to 40 hours with case', 12500, 35),
    tws('Oraimo Riff 2 Earbuds', 'Oraimo', ['tws-blue'], 'Small and stylish earbuds for everyday music.', 'Up to 30 hours with case', 9500, 40),
    tws('Oraimo SpaceBuds ENC', 'Oraimo', ['tws-green'], 'Environmental noise cancellation for clear calls anywhere.', 'Up to 45 hours with case', 15000, 25, { isNew: true }),
    tws('Tecno Sonic 1 Earbuds', 'Tecno', ['tws-white'], 'Tecno true wireless earbuds with low-latency game mode.', 'Up to 28 hours with case', 13500, 25),
    tws('Tecno Buds 3', 'Tecno', ['tws-black'], 'Comfortable fit, touch controls and fast pairing with Tecno phones.', 'Up to 30 hours with case', 16500, 20, { isNew: true }),
    tws('Tecno Minipods M1', 'Tecno', ['tws-pink'], 'Mini earbuds in fun colours with 25-hour battery.', 'Up to 25 hours with case', 8500, 30),
    tws('Infinix XBuds XE23', 'Infinix', ['tws-white'], 'Infinix earbuds with ENC calls and quick charge.', 'Up to 30 hours with case', 12000, 25),
    tws('Infinix XBuds XE27 ANC', 'Infinix', ['tws-black', 'tws-grey'], 'Hybrid ANC and transparency mode for focus or awareness.', 'Up to 32 hours with case', 21500, 15, { isNew: true }),
    tws('Infinix Buds Neo', 'Infinix', ['tws-blue'], 'Budget-friendly earbuds with rich bass.', 'Up to 24 hours with case', 8000, 35),
    tws('ICONIUM Select Pro Earbuds ANC', 'ICONIUM Select', ['tws-white', 'tws-black'], 'Premium feel with ANC, wireless charging case and 30-hour battery.', 'Up to 30 hours with case', 19500, 20),
    tws('ICONIUM Select Air Earbuds', 'ICONIUM Select', ['tws-white'], 'Everyday earbuds that just work with any phone.', 'Up to 20 hours with case', 6500, 50),
    tws('ICONIUM Select Sport Earbuds', 'ICONIUM Select', ['tws-green'], 'Sweat-resistant earbuds with secure fit for workouts.', 'Up to 28 hours with case', 9000, 30),
    tws('ICONIUM Select Kids Earbuds', 'ICONIUM Select', ['tws-pink'], 'Volume-limited earbuds sized for smaller ears.', 'Up to 18 hours with case', 7000, 25),
    tws('ICONIUM Select Gaming Earbuds', 'ICONIUM Select', ['tws-black'], '45ms low-latency mode for PUBG, CODM and Free Fire.', 'Up to 24 hours with case', 11000, 25),
    acc('Oraimo Necklace 4 Neckband', 'Oraimo', 'Headphones', 'neckband-black', 'Magnetic neckband with 30-hour battery and fast charge.', [{ label: 'Battery', value: 'Up to 30 hours' }, { label: 'Type', value: 'Neckband' }], [v('D-ORM-NECK4', 'Black', { type: 'Neckband', colour: 'Black' }, 9500, 6000, 30, 11500)]),
    acc('Oraimo Necklace Lite Neckband', 'Oraimo', 'Headphones', 'neckband-blue', 'Light neckband earphones for the gym and commute.', [{ label: 'Battery', value: 'Up to 20 hours' }], [v('D-ORM-NECKL', 'Blue', { type: 'Neckband', colour: 'Blue' }, 7000, 4300, 30)]),
    acc('Tecno Neckband N1', 'Tecno', 'Headphones', 'neckband-black', 'Bluetooth neckband with vibrating call alert.', [{ label: 'Battery', value: 'Up to 25 hours' }], [v('D-TEC-NECK1', 'Black', { type: 'Neckband', colour: 'Black' }, 7500, 4600, 25)]),
    acc('Infinix Neckband Sport', 'Infinix', 'Headphones', 'neckband-blue', 'Sporty neckband with magnetic earbuds and IPX5 sweat resistance.', [{ label: 'Battery', value: 'Up to 22 hours' }], [v('D-INF-NECKS', 'Blue', { type: 'Neckband', colour: 'Blue' }, 7000, 4300, 25)]),
    acc('Oraimo Wired Earphones with Mic', 'Oraimo', 'Headphones', ['wired-black', 'wired-white'], 'Classic 3.5mm earphones with mic and volume control.', [{ label: 'Connector', value: '3.5mm' }], [v('D-ORM-WIRED-B', 'Black', { type: 'Wired', colour: 'Black' }, 2500, 1300, 80), v('D-ORM-WIRED-W', 'White', { type: 'Wired', colour: 'White' }, 2500, 1300, 70)]),
    acc('Oraimo Type-C Wired Earphones', 'Oraimo', 'Headphones', 'wired-white', 'Type-C earphones for phones without a headphone jack.', [{ label: 'Connector', value: 'USB Type-C' }], [v('D-ORM-WIRED-C', 'White', { type: 'Wired', colour: 'White', compatibility: 'Type-C' }, 4500, 2600, 40)]),
    acc('Tecno Original Earpiece', 'Tecno', 'Headphones', 'wired-white', 'Original-style Tecno earpiece with clear calls.', [{ label: 'Connector', value: '3.5mm' }], [v('D-TEC-WIRED', 'White', { type: 'Wired', colour: 'White' }, 2000, 1000, 80)]),
    acc('Infinix Original Earpiece', 'Infinix', 'Headphones', 'wired-black', 'Original-style Infinix earpiece with in-line mic.', [{ label: 'Connector', value: '3.5mm' }], [v('D-INF-WIRED', 'Black', { type: 'Wired', colour: 'Black' }, 2000, 1000, 80)]),
    acc('ICONIUM Select Bass Wired Earphones', 'ICONIUM Select', 'Headphones', 'wired-red', 'Metal-housing earphones with heavy bass.', [{ label: 'Connector', value: '3.5mm' }], [v('D-ISEL-WIRED-BASS', 'Red', { type: 'Wired', colour: 'Red' }, 3500, 1800, 40)]),
    acc('Oraimo BoomPop 2 Wireless Headphones', 'Oraimo', 'Headphones', ['headphones-black', 'headphones-blue'], 'Foldable over-ear headphones with booming bass and 60-hour battery.', [{ label: 'Battery', value: 'Up to 60 hours' }, { label: 'Type', value: 'Over-ear' }], [v('D-ORM-BOOMPOP2', 'Black', { type: 'Over-ear', colour: 'Black' }, 18500, 12500, 20, 22000)], { featured: true }),
    acc('Oraimo SoundGo Headphones', 'Oraimo', 'Headphones', 'headphones-white', 'Comfortable on-ear headphones with built-in mic.', [{ label: 'Battery', value: 'Up to 40 hours' }], [v('D-ORM-SOUNDGO', 'White', { type: 'On-ear', colour: 'White' }, 13500, 8800, 20)]),
    acc('ICONIUM Select ANC Headphones', 'ICONIUM Select', 'Headphones', 'headphones-black', 'Active noise cancelling over-ear headphones for travel and work.', [{ label: 'Battery', value: 'Up to 45 hours' }], [v('D-ISEL-ANC-HP', 'Black', { type: 'Over-ear', colour: 'Black' }, 29500, 19500, 12, 34000)], { isNew: true }),
    acc('ICONIUM Select Kids Headphones', 'ICONIUM Select', 'Headphones', 'headphones-blue', 'Safe 85dB volume limit, soft padding and fun colours.', [{ label: 'Battery', value: 'Up to 30 hours' }], [v('D-ISEL-KIDS-HP', 'Blue', { type: 'On-ear', colour: 'Blue' }, 11000, 7000, 15)]),
    acc('ICONIUM Select Gaming Headset', 'ICONIUM Select', 'Headphones', 'headphones-black', 'Wired gaming headset with boom mic for phone, PC and console.', [{ label: 'Connector', value: '3.5mm' }], [v('D-ISEL-GAMING-HS', 'Black', { type: 'Over-ear', colour: 'Black' }, 14500, 9000, 15)]),
]

const GUARD_PHONES = ['Tecno Spark 20', 'Tecno Spark 20 Pro', 'Tecno Camon 20', 'Tecno Camon 30', 'Tecno Pova 6 Pro', 'Tecno Pop 8', 'Infinix Hot 40i', 'Infinix Hot 40 Pro', 'Infinix Hot 50', 'Infinix Note 30', 'Infinix Note 40', 'Infinix Note 40 Pro', 'Infinix Smart 8']
const guard = (name, img, short, kind, price, qty, compatibility, extra) => acc(name, 'ICONIUM Select', 'Screen Guards', [img, 'screen-guard-pack'], short,
    [{ label: 'Type', value: kind }, { label: 'Hardness', value: '9H' }, { label: 'Fits', value: compatibility }, { label: 'In the pack', value: 'Guard, cleaning kit, dust stickers' }],
    [v(`D-SG-${slugify(name).toUpperCase()}`.slice(0, 64), compatibility, { type: kind, compatibility }, price, roundTo(price * 0.35, 100), qty, roundTo(price * 1.4, 500))], { warranty: 0, ...extra })
const SCREEN_GUARDS = [
    ...GUARD_PHONES.map((p, i) => guard(`9D Full Glue Tempered Glass for ${p}`, i % 2 ? 'glass-9d' : 'glass-clear', `Edge-to-edge 9H tempered glass for ${p}. Bubble-free, case-friendly.`, '9D full glue tempered glass', 2000, 40 + (i % 3) * 20, p)),
    guard('Privacy Screen Guard for Tecno Camon 30', 'glass-privacy', 'Keeps your screen private — people beside you see only black.', 'Privacy tempered glass', 3500, 25, 'Tecno Camon 30'),
    guard('Privacy Screen Guard for Infinix Note 40', 'glass-privacy', 'Anti-spy privacy glass for banking and chats in public.', 'Privacy tempered glass', 3500, 25, 'Infinix Note 40'),
    guard('Privacy Screen Guard for Tecno Spark 20', 'glass-privacy', 'Privacy glass that blocks side views.', 'Privacy tempered glass', 3500, 25, 'Tecno Spark 20'),
    guard('Matte Anti-Glare Screen Guard for Infinix Hot 40i', 'glass-matte', 'Matte finish reduces glare and fingerprints — great for gaming.', 'Matte tempered glass', 2500, 30, 'Infinix Hot 40i'),
    guard('Matte Anti-Glare Screen Guard for Tecno Spark 20 Pro', 'glass-matte', 'Smooth matte feel with no fingerprints.', 'Matte tempered glass', 2500, 30, 'Tecno Spark 20 Pro'),
    guard('Curved UV Glass for Infinix Note 40 Pro', 'glass-clear', 'UV-cured liquid glue glass made for curved screens. Fingerprint sensor friendly.', 'UV curved glass', 5500, 15, 'Infinix Note 40 Pro'),
    guard('Curved UV Glass for Tecno Camon 30 Premier', 'glass-clear', 'Perfect fit for the curved Camon 30 Premier display.', 'UV curved glass', 5500, 15, 'Tecno Camon 30 Premier'),
    guard('Ceramic Unbreakable Screen Guard (Universal 6.7")', 'glass-ceramic', 'Flexible ceramic film that bends instead of shattering.', 'Ceramic film', 2500, 40, 'Most 6.6"–6.8" phones'),
    guard('Blue-Light Eye Protection Glass (Universal 6.6")', 'glass-blue-light', 'Filters harmful blue light for comfortable night-time use.', 'Anti-blue-light glass', 3000, 30, 'Most 6.5"–6.7" phones'),
    guard('Camera Lens Protector for Tecno Camon 30', 'lens-protector', 'Protect your camera lenses from scratches without affecting photos.', 'Camera lens glass', 1500, 40, 'Tecno Camon 30'),
    guard('Camera Lens Protector for Infinix Note 40', 'lens-protector', 'Clear lens glass that keeps photos sharp and lenses safe.', 'Camera lens glass', 1500, 40, 'Infinix Note 40'),
    guard('Camera Lens Protector for Tecno Spark 20 Pro', 'lens-protector', 'Ultra-thin lens protector with full coverage.', 'Camera lens glass', 1500, 40, 'Tecno Spark 20 Pro'),
]

export function buildCatalogue() {
    seed = 20261220
    return [...TECNO.map((m) => phone('Tecno', m)), ...INFINIX.map((m) => phone('Infinix', m)), ...CHARGERS, ...EARPHONES, ...SCREEN_GUARDS]
}

/**
 * Insert the demo catalogue. Products whose slug already exists are re-published, not duplicated.
 * opts.archiveOthers: archive every product not in this catalogue, and hide categories/brands left empty.
 */
export async function loadDemoCatalogue(db, s, { archiveOthers = false, log = console.log } = {}) {
    const products = buildCatalogue()
    // categories & brands used by the catalogue
    const cats = {}, brands = {}
    for (const [i, name] of ['Smartphones', 'Wireless Earbuds', 'Headphones', 'Chargers & Power Banks', 'Screen Guards'].entries()) {
        const row = (await db.insert(s.categories).values({ name, slug: slugify(name), sortOrder: name === 'Screen Guards' ? 6 : i, isActive: true,
            seoTitle: name === 'Screen Guards' ? 'Screen Guards & Tempered Glass in Nigeria' : null,
            description: name === 'Screen Guards' ? 'Tempered glass, privacy, matte and camera lens protectors for Tecno, Infinix and more.' : null,
            seoDescription: name === 'Screen Guards' ? 'Buy 9D tempered glass, privacy screen guards and lens protectors for Tecno and Infinix phones in Nigeria.' : null,
        }).onConflictDoUpdate({ target: s.categories.slug, set: { isActive: true } }).returning())[0]
        cats[name] = row.id
    }
    for (const name of ['Tecno', 'Infinix', 'Oraimo', 'ICONIUM Select']) {
        const row = (await db.insert(s.brands).values({ name, slug: slugify(name), description: `Genuine ${name} products at ICONIUM.`, isActive: true })
            .onConflictDoUpdate({ target: s.brands.slug, set: { isActive: true } }).returning())[0]
        brands[name] = row.id
    }
    // continue test IMEIs after the highest existing 35999… number
    const maxImei = (await db.execute(sql`select max(imei1) as m from serial_units where imei1 like '35999%'`)).rows[0].m
    let imeiSeq = maxImei ? Number(String(maxImei).slice(5, 14)) + 1 : 1
    const testImei = () => {
        const body = '35999' + String(imeiSeq++).padStart(9, '0')
        let sum = 0
        for (let i = 0; i < 14; i++) { let n = +body[13 - i]; if (i % 2 === 0) { n *= 2; if (n > 9) n -= 9 } sum += n }
        return body + ((10 - (sum % 10)) % 10)
    }
    const keepIds = []
    let added = 0, republished = 0
    for (const p of products) {
        const slug = slugify(p.name)
        const existing = (await db.select({ id: s.products.id }).from(s.products).where(eq(s.products.slug, slug)).limit(1))[0]
        if (existing) {
            await db.update(s.products).set({ status: 'PUBLISHED', categoryId: cats[p.cat], brandId: brands[p.brand], publishedAt: new Date(), updatedAt: new Date() }).where(eq(s.products.id, existing.id))
            keepIds.push(existing.id); republished++; continue
        }
        const prow = (await db.insert(s.products).values({
            name: p.name, slug, type: p.type, brandId: brands[p.brand], categoryId: cats[p.cat],
            shortDescription: p.short, description: `${p.short}\n\nBought from ICONIUM: genuine product, checked before dispatch, with ${p.warranty ? p.warranty + '-month warranty' : 'a 7-day replacement guarantee'}. Nationwide delivery or free pickup.`,
            specs: p.specs, warrantyMonths: p.warranty, warrantyText: p.warranty ? `${p.warranty}-month ICONIUM warranty` : null, status: 'PUBLISHED', publishedAt: new Date(),
            isFeatured: !!p.featured, isNewArrival: !!p.isNew, isOfficialStore: true,
            seoTitle: `${p.name} Price in Nigeria`, seoDescription: p.short.slice(0, 155),
        }).returning())[0]
        keepIds.push(prow.id)
        await db.insert(s.productImages).values(p.images.map((img, i) => ({ productId: prow.id, url: `/seed/${img}.png`, alt: p.name, sortOrder: i })))
        for (const [i, vv] of p.variants.entries()) {
            const tracking = p.type === 'PHONE' ? 'SERIALIZED' : 'QUANTITY'
            const qty = tracking === 'SERIALIZED' ? vv.units : vv.qty
            const vrow = (await db.insert(s.productVariants).values({
                productId: prow.id, sku: vv.sku, name: vv.name, attributes: vv.attributes, priceKobo: K(vv.price), compareAtKobo: vv.compare ? K(vv.compare) : null,
                costKobo: K(vv.cost), tracking, onHand: qty, lowStockThreshold: tracking === 'SERIALIZED' ? 1 : 5, sortOrder: i,
            }).returning())[0]
            if (tracking === 'SERIALIZED') {
                const units = await db.insert(s.serialUnits).values(Array.from({ length: qty }, () => ({ variantId: vrow.id, imei1: testImei(), costKobo: K(vv.cost) }))).returning({ id: s.serialUnits.id })
                await db.insert(s.stockMovements).values(units.map((u) => ({ variantId: vrow.id, type: 'OPENING', quantity: 1, unitCostKobo: K(vv.cost), reason: 'Demo opening stock', serialUnitId: u.id })))
            } else {
                await db.insert(s.stockMovements).values({ variantId: vrow.id, type: 'OPENING', quantity: qty, unitCostKobo: K(vv.cost), reason: 'Demo opening stock' })
            }
        }
        added++
        if (added % 25 === 0) log(`  … ${added} products added`)
    }
    let archived = 0
    if (archiveOthers) {
        const r = await db.update(s.products).set({ status: 'ARCHIVED', updatedAt: new Date() })
            .where(sql`${notInArray(s.products.id, keepIds)} and ${s.products.status} <> 'ARCHIVED'`).returning({ id: s.products.id })
        archived = r.length
        await db.execute(sql`update categories c set is_active = false where not exists (select 1 from products p where p.category_id = c.id and p.status = 'PUBLISHED')`)
        await db.execute(sql`update brands b set is_active = false where not exists (select 1 from products p where p.brand_id = b.id and p.status = 'PUBLISHED')`)
    }
    void inArray
    log(`✔ demo catalogue: ${added} added, ${republished} re-published${archiveOthers ? `, ${archived} other products archived, empty categories/brands hidden` : ''} (${products.length} total; test IMEIs start with 35999)`)
    return { total: products.length, added, republished, archived }
}

// Run directly: node scripts/demo-catalogue.mjs
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
    const pg = (await import('pg')).default
    const { drizzle } = await import('drizzle-orm/node-postgres')
    const { loadEnv } = await import('./load-env.mjs')
    const s = await import('../lib/server/db/schema.js')
    loadEnv()
    const url = process.env.DATABASE_URL_UNPOOLED || process.env.DATABASE_URL
    if (!url) { console.error('DATABASE_URL is not set'); process.exit(1) }
    const u = new URL(url); u.searchParams.delete('sslmode'); u.searchParams.delete('channel_binding')
    const pool = new pg.Pool({ connectionString: u.toString(), max: 2, ssl: /neon\.tech/.test(url) ? { rejectUnauthorized: false } : undefined })
    const db = drizzle(pool)
    await loadDemoCatalogue(db, s, { archiveOthers: !process.argv.includes('--keep-others') })
    await pool.end()
}
