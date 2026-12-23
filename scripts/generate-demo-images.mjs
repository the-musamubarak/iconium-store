// Generates the flat demo product illustrations in public/seed/demo/ (800x800 transparent PNG).
// Usage: node scripts/generate-demo-images.mjs   — only needed if you want to regenerate them.
import fs from 'node:fs'
import path from 'node:path'
import sharp from 'sharp'

const OUT = path.resolve('public/seed/demo')
fs.mkdirSync(OUT, { recursive: true })

export const PHONE_COLOURS = {
    black: ['#2b2d33', '#16171b', '#4b5563'], blue: ['#3b82f6', '#1e40af', '#60a5fa'], green: ['#34d399', '#047857', '#6ee7b7'],
    gold: ['#e6c98a', '#b8954f', '#f5e2b5'], purple: ['#a78bfa', '#6d28d9', '#c4b5fd'], silver: ['#e5e7eb', '#9ca3af', '#f9fafb'],
    orange: ['#fb923c', '#c2410c', '#fdba74'], teal: ['#2dd4bf', '#0f766e', '#99f6e4'], pink: ['#f9a8d4', '#be185d', '#fbcfe8'],
    red: ['#f87171', '#b91c1c', '#fecaca'], grey: ['#9ca3af', '#4b5563', '#d1d5db'], cyan: ['#67e8f9', '#0e7490', '#cffafe'],
}
const SCREENS = { black: ['#6366f1', '#1e1b4b'], blue: ['#38bdf8', '#1e3a8a'], green: ['#4ade80', '#065f46'], gold: ['#f59e0b', '#7c2d12'], purple: ['#c084fc', '#3b0764'],
    silver: ['#94a3b8', '#1e293b'], orange: ['#fb923c', '#7c2d12'], teal: ['#2dd4bf', '#134e4a'], pink: ['#f472b6', '#831843'], red: ['#f87171', '#7f1d1d'], grey: ['#a1a1aa', '#27272a'], cyan: ['#22d3ee', '#164e63'] }

const svg = (body, defs = '') => `<svg xmlns="http://www.w3.org/2000/svg" width="800" height="800" viewBox="0 0 800 800"><defs>${defs}</defs>${body}</svg>`
const grad = (id, a, b, x2 = 1, y2 = 1) => `<linearGradient id="${id}" x1="0" y1="0" x2="${x2}" y2="${y2}"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient>`
const lens = (cx, cy, r) => `<circle cx="${cx}" cy="${cy}" r="${r}" fill="#1f2128"/><circle cx="${cx}" cy="${cy}" r="${r * 0.62}" fill="#3a4152"/><circle cx="${cx - r * 0.3}" cy="${cy - r * 0.3}" r="${r * 0.18}" fill="#8b93a7"/>`

// Camera module styles: square (3 lenses), ring (big circle), pill (vertical)
function cameraModule(style, x, y, tone) {
    if (style === 'ring') return `<circle cx="${x + 75}" cy="${y + 75}" r="78" fill="${tone}" opacity=".55"/><circle cx="${x + 75}" cy="${y + 75}" r="70" fill="none" stroke="#1f2128" stroke-width="6" opacity=".35"/>${lens(x + 45, y + 50, 26)}${lens(x + 105, y + 50, 26)}${lens(x + 75, y + 108, 22)}<circle cx="${x + 120}" cy="${y + 110}" r="8" fill="#fff7d6"/>`
    if (style === 'pill') return `<rect x="${x + 20}" y="${y}" width="70" height="190" rx="35" fill="${tone}" opacity=".55"/>${lens(x + 55, y + 38, 24)}${lens(x + 55, y + 98, 24)}${lens(x + 55, y + 155, 18)}`
    return `<rect x="${x}" y="${y}" width="140" height="150" rx="28" fill="${tone}" opacity=".55"/>${lens(x + 42, y + 42, 26)}${lens(x + 98, y + 42, 26)}${lens(x + 42, y + 104, 26)}<circle cx="${x + 100}" cy="${y + 104}" r="9" fill="#fff7d6"/>`
}
function phoneFront(x, y, colour, w = 300, h = 620) {
    const [, dark] = PHONE_COLOURS[colour]; const [s1, s2] = SCREENS[colour]
    return `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="46" fill="${dark}"/><rect x="${x + 10}" y="${y + 10}" width="${w - 20}" height="${h - 20}" rx="38" fill="#0b0b0f"/>
<rect x="${x + 20}" y="${y + 20}" width="${w - 40}" height="${h - 40}" rx="30" fill="url(#scr-${colour})"/>
<circle cx="${x + w / 2}" cy="${y + 44}" r="10" fill="#0b0b0f"/>
<circle cx="${x + w / 2 - 50}" cy="${y + 250}" r="90" fill="#fff" opacity=".08"/><circle cx="${x + w / 2 + 40}" cy="${y + 300}" r="70" fill="#fff" opacity=".08"/>
<rect x="${x + w / 2 - 55}" y="${y + 130}" width="110" height="34" rx="10" fill="#fff" opacity=".85"/>
${[0, 1].map((r) => [0, 1, 2, 3].map((c) => `<rect x="${x + 45 + c * 55}" y="${y + h - 190 + r * 60}" width="40" height="40" rx="10" fill="#fff" opacity=".22"/>`).join('')).join('')}`
        + `<!--${s1}${s2}-->`
}
function phoneBack(x, y, colour, style, rot = -6, w = 300, h = 620) {
    const [main, dark, light] = PHONE_COLOURS[colour]
    return `<g transform="rotate(${rot} ${x + w / 2} ${y + h / 2})"><rect x="${x}" y="${y}" width="${w}" height="${h}" rx="46" fill="url(#back-${colour})" stroke="${dark}" stroke-width="5"/>
<path d="M${x + 30} ${y + 40} L${x + 90} ${y + 40} L${x + 30} ${y + 300} Z" fill="${light}" opacity=".25"/>
${cameraModule(style, x + 30, y + 35, dark)}</g>`
}
const phoneDefs = (c) => grad(`back-${c}`, PHONE_COLOURS[c][2], PHONE_COLOURS[c][0]) + grad(`scr-${c}`, SCREENS[c][0], SCREENS[c][1], 0.3, 1)

const images = {}
for (const c of Object.keys(PHONE_COLOURS)) {
    for (const style of ['square', 'ring', 'pill']) {
        images[`phone-${style}-${c}`] = svg(phoneBack(130, 110, c, style, -6) + phoneFront(370, 90, c), phoneDefs(c))
    }
    images[`phone-back-${c}`] = svg(phoneBack(250, 90, c, 'square', 0) , phoneDefs(c))
}

// ---------- chargers ----------
const plugPins = (x, y) => `<rect x="${x}" y="${y}" width="30" height="70" rx="6" fill="#c3c6cc"/><rect x="${x + 90}" y="${y}" width="30" height="70" rx="6" fill="#c3c6cc"/>`
const brick = (fill1, fill2, ports, x = 260, y = 230) => `<rect x="${x}" y="${y}" width="280" height="300" rx="44" fill="url(#br)"/>${ports.map((p, i) => p === 'C'
    ? `<rect x="${x + 110}" y="${y + 70 + i * 70}" width="60" height="24" rx="12" fill="#3a3c44"/>`
    : `<rect x="${x + 100}" y="${y + 64 + i * 70}" width="80" height="34" rx="6" fill="#3a3c44"/><rect x="${x + 112}" y="${y + 72 + i * 70}" width="56" height="10" fill="#9aa0aa"/>`).join('')}${plugPins(x + 80, y + 300)}<!--${fill1}${fill2}-->`
const cable = (d, col) => `<path d="${d}" fill="none" stroke="${col}" stroke-width="16" stroke-linecap="round"/>`
const chargerSet = {
    'charger-white-c': ['#fafafa', '#d9dbe0', ['C']], 'charger-black-c': ['#4b4f58', '#1f2126', ['C']], 'charger-white-a': ['#fafafa', '#d9dbe0', ['A']],
    'charger-black-a': ['#4b4f58', '#1f2126', ['A']], 'charger-white-dual': ['#fafafa', '#d9dbe0', ['C', 'A']], 'charger-black-dual': ['#4b4f58', '#1f2126', ['C', 'A']],
}
for (const [k, [a, b, ports]] of Object.entries(chargerSet)) {
    const cc = a === '#fafafa' ? '#e7e8eb' : '#2f3238'
    images[k] = svg(cable('M400 230 C 400 120, 560 110, 620 200 S 640 380, 600 420', cc) + brick(a, b, ports), grad('br', a, b))
}
images['charger-kit-white'] = svg(cable('M330 470 C 300 600, 520 650, 560 560 S 640 420, 600 360', '#e7e8eb') + `<rect x="560" y="300" width="70" height="90" rx="14" fill="#f1f2f4"/><rect x="580" y="380" width="30" height="40" rx="6" fill="#9aa0aa"/>` + brick('#fafafa', '#d9dbe0', ['A'], 180, 170), grad('br', '#fafafa', '#d9dbe0'))
images['charger-kit-black'] = svg(cable('M330 470 C 300 600, 520 650, 560 560 S 640 420, 600 360', '#2f3238') + `<rect x="560" y="300" width="70" height="90" rx="14" fill="#3a3d45"/><rect x="580" y="380" width="30" height="40" rx="6" fill="#9aa0aa"/>` + brick('#4b4f58', '#1f2126', ['C'], 180, 170), grad('br', '#4b4f58', '#1f2126'))
images['car-charger'] = svg(`<rect x="330" y="160" width="140" height="120" rx="30" fill="url(#br)"/><rect x="350" y="180" width="100" height="24" rx="6" fill="#3a3c44"/><rect x="360" y="225" width="80" height="22" rx="11" fill="#3a3c44"/><path d="M345 280 h110 l-15 300 h-80 z" fill="url(#br)"/><rect x="380" y="580" width="40" height="50" rx="10" fill="#c3c6cc"/><rect x="330" y="380" width="20" height="40" rx="8" fill="#c3c6cc"/><rect x="450" y="380" width="20" height="40" rx="8" fill="#c3c6cc"/>`, grad('br', '#4b4f58', '#1f2126'))
for (const [k, a, b] of [['powerbank-black', '#4b4f58', '#1f2126'], ['powerbank-white', '#fafafa', '#cfd2d8'], ['powerbank-blue', '#60a5fa', '#1e40af']]) {
    images[k] = svg(`<rect x="250" y="150" width="300" height="500" rx="50" fill="url(#br)"/><rect x="330" y="170" width="140" height="18" rx="9" fill="#3a3c44"/>${[0, 1, 2, 3].map((i) => `<circle cx="${340 + i * 40}" cy="560" r="9" fill="${i < 3 ? '#4ade80' : '#6b7280'}"/>`).join('')}<path d="M280 190 L340 190 L280 450 Z" fill="#fff" opacity=".12"/>`, grad('br', a, b))
}
images['wireless-charger'] = svg(`<ellipse cx="400" cy="470" rx="250" ry="70" fill="#1f2126"/><ellipse cx="400" cy="450" rx="250" ry="70" fill="url(#br)"/><ellipse cx="400" cy="440" rx="150" ry="38" fill="none" stroke="#9aa0aa" stroke-width="4" opacity=".6"/><circle cx="400" cy="440" r="8" fill="#60a5fa"/>` + cable('M640 470 C 700 500, 700 600, 620 640', '#2f3238'), grad('br', '#4b4f58', '#1f2126', 0, 1))
for (const [k, col, tip] of [['cable-c-white', '#e7e8eb', 'C'], ['cable-c-black', '#2f3238', 'C'], ['cable-micro-black', '#2f3238', 'M'], ['cable-micro-white', '#e7e8eb', 'M']]) {
    const head = (x, y, r) => `<g transform="rotate(${r} ${x} ${y})"><rect x="${x - 35}" y="${y - 60}" width="70" height="110" rx="16" fill="${col === '#e7e8eb' ? '#f4f5f7' : '#3a3d45'}" stroke="#c3c6cc" stroke-width="2"/><rect x="${x - (tip === 'C' ? 20 : 18)}" y="${y - 100}" width="${tip === 'C' ? 40 : 36}" height="42" rx="${tip === 'C' ? 14 : 4}" fill="#b8bcc4"/></g>`
    images[k] = svg(cable('M260 330 C 200 520, 420 640, 520 520 S 620 300, 540 260', col) + head(260, 330, -10) + `<g transform="rotate(20 540 260)"><rect x="500" y="200" width="80" height="110" rx="14" fill="${col === '#e7e8eb' ? '#f4f5f7' : '#3a3d45'}" stroke="#c3c6cc" stroke-width="2"/><rect x="512" y="150" width="56" height="52" rx="4" fill="#b8bcc4"/></g>`)
}

// ---------- earphones ----------
const bud = (x, y, a, b, flip = 1) => `<g transform="translate(${x} ${y}) scale(${flip} 1)"><ellipse cx="0" cy="0" rx="58" ry="52" fill="url(#bd)"/><rect x="-20" y="20" width="40" height="150" rx="20" fill="url(#bd)"/><ellipse cx="-28" cy="-8" rx="22" ry="20" fill="#2b2d33" opacity=".75"/></g><!--${a}${b}-->`
for (const [k, a, b] of [['tws-white', '#ffffff', '#d4d7dd'], ['tws-black', '#4b4f58', '#17181c'], ['tws-blue', '#93c5fd', '#2563eb'], ['tws-pink', '#fbcfe8', '#db2777'], ['tws-green', '#a7f3d0', '#059669'], ['tws-grey', '#e5e7eb', '#6b7280']]) {
    images[k] = svg(`<rect x="170" y="330" width="330" height="260" rx="120" fill="url(#bd)"/><path d="M170 430 h330" stroke="#000" stroke-opacity=".15" stroke-width="4"/><circle cx="335" cy="520" r="8" fill="#4ade80"/>${bud(560, 260, a, b)}${bud(640, 400, a, b, -1)}`, grad('bd', a, b))
}
for (const [k, a, b] of [['wired-white', '#ffffff', '#cfd2d8'], ['wired-black', '#4b4f58', '#17181c'], ['wired-red', '#fca5a5', '#dc2626']]) {
    const c = a === '#ffffff' ? '#e1e3e7' : b
    images[k] = svg(`<path d="M300 260 C 300 420, 400 430, 400 500 M500 260 C 500 420, 400 430, 400 500 M400 500 C 400 600, 330 620, 360 690" fill="none" stroke="${c}" stroke-width="10" stroke-linecap="round"/><rect x="385" y="470" width="30" height="60" rx="10" fill="url(#bd)"/><rect x="345" y="680" width="30" height="60" rx="8" fill="#c3c6cc"/>${bud(300, 200, a, b)}${bud(500, 200, a, b, -1)}`, grad('bd', a, b))
}
for (const [k, a, b] of [['neckband-black', '#4b4f58', '#17181c'], ['neckband-blue', '#93c5fd', '#1d4ed8']]) {
    images[k] = svg(`<path d="M200 420 C 200 680, 600 680, 600 420" fill="none" stroke="url(#bd)" stroke-width="44" stroke-linecap="round"/><rect x="170" y="360" width="60" height="120" rx="28" fill="url(#bd)"/><rect x="570" y="360" width="60" height="120" rx="28" fill="url(#bd)"/><path d="M200 360 C 200 280, 260 250, 290 230 M600 360 C 600 280, 540 250, 510 230" fill="none" stroke="${b}" stroke-width="8"/><circle cx="290" cy="215" r="34" fill="url(#bd)"/><circle cx="510" cy="215" r="34" fill="url(#bd)"/>`, grad('bd', a, b))
}
for (const [k, a, b] of [['headphones-black', '#4b4f58', '#17181c'], ['headphones-white', '#ffffff', '#cfd2d8'], ['headphones-blue', '#93c5fd', '#1e40af']]) {
    images[k] = svg(`<path d="M200 430 C 200 150, 600 150, 600 430" fill="none" stroke="url(#bd)" stroke-width="40" stroke-linecap="round"/><rect x="150" y="400" width="120" height="200" rx="50" fill="url(#bd)"/><rect x="530" y="400" width="120" height="200" rx="50" fill="url(#bd)"/><rect x="250" y="420" width="40" height="160" rx="18" fill="#2b2d33" opacity=".7"/><rect x="510" y="420" width="40" height="160" rx="18" fill="#2b2d33" opacity=".7"/>`, grad('bd', a, b))
}

// ---------- screen guards ----------
const outline = (x, y) => `<rect x="${x}" y="${y}" width="300" height="600" rx="44" fill="#1f2128"/><rect x="${x + 14}" y="${y + 14}" width="272" height="572" rx="34" fill="url(#scr)"/><circle cx="${x + 150}" cy="${y + 40}" r="9" fill="#0b0b0f"/>`
const glass = (x, y, tint, edge) => `<g transform="rotate(8 ${x + 150} ${y + 300})"><rect x="${x}" y="${y}" width="300" height="600" rx="44" fill="${tint}" stroke="${edge}" stroke-width="6"/><path d="M${x + 40} ${y + 30} L${x + 140} ${y + 30} L${x + 40} ${y + 420} Z" fill="#fff" opacity=".45"/><path d="M${x + 190} ${y + 560} L${x + 270} ${y + 560} L${x + 270} ${y + 300} Z" fill="#fff" opacity=".25"/></g>`
for (const [k, tint, edge, s1, s2] of [
    ['glass-clear', '#e0f2fe', '#bae6fd', '#38bdf8', '#1e3a8a'], ['glass-9d', '#e0f2fe', '#111827', '#818cf8', '#312e81'],
    ['glass-privacy', '#111827', '#374151', '#475569', '#0f172a'], ['glass-matte', '#f1f5f9', '#cbd5e1', '#94a3b8', '#334155'],
    ['glass-blue-light', '#fef3c7', '#fcd34d', '#fb923c', '#7c2d12'], ['glass-ceramic', '#f8fafc', '#94a3b8', '#2dd4bf', '#134e4a'],
]) {
    const op = k === 'glass-privacy' ? '.6' : '.55'
    images[k] = svg(outline(200, 110) + `<g opacity="${op}">${glass(300, 90, tint, edge)}</g>`, grad('scr', s1, s2, 0.3, 1))
}
images['lens-protector'] = svg(`<rect x="230" y="170" width="340" height="460" rx="60" fill="#2b2d33"/>${lens(330, 280, 50)}${lens(470, 280, 50)}${lens(330, 420, 50)}<g transform="rotate(-10 430 420)" opacity=".55"><rect x="230" y="200" width="320" height="300" rx="50" fill="#e0f2fe" stroke="#7dd3fc" stroke-width="5"/><path d="M260 220 L330 220 L260 420 Z" fill="#fff" opacity=".6"/></g>`)
images['screen-guard-pack'] = svg(`${[0, 1, 2].map((i) => `<g transform="translate(${i * 60} ${i * 40}) rotate(${-8 + i * 6} 400 400)"><rect x="200" y="120" width="300" height="560" rx="40" fill="#e0f2fe" stroke="#93c5fd" stroke-width="5" opacity=".75"/><path d="M240 150 L320 150 L240 450 Z" fill="#fff" opacity=".55"/></g>`).join('')}`)

let n = 0
for (const [name, markup] of Object.entries(images)) {
    await sharp(Buffer.from(markup)).png({ compressionLevel: 9, palette: true, quality: 90 }).toFile(path.join(OUT, `${name}.png`))
    n++
}
console.log(`✔ ${n} images written to public/seed/demo`)
