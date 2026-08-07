/**
 * Couleurs cours + contraste
 */

export const COURSE_COLORS: Record<string, string> = {
    "App++": "#8E1B6C",
    "Maint.App": "#4B1CFF",
    Spring: "#A33614",
    DroitNum: "#A33614",
    CommInfo: "#66E600",
    CommS5: "#66E600",
    "Eco++": "#22D7FF",
    Eco: "#1733B8",
    IA: "#1733B8",
    DevQua: "#82C98A",
    MultiM: "#2F6DCB",
    MM: "#2F6DCB",
    "Prog++": "#66E600",
    "Virt++": "#5A2B3A",
    English5: "#5A2B3A",
    PFolio5: "#FF94A6",
    PFolio6: "#168AAD",
    PPP5: "#8AA800",
    PPP6: "#8E1B6C",
    SAE5: "#82C98A",
    TOEIC: "#999999",
    NewDB: "#555555",
    "Qual.Algo": "#66E600",
    "Manag.": "#777777",
    Ouverture: "#1733B8",
    AccueilB3: "#1733B8",
}

/**
 * Choisit une couleur pour un cours
 * 
 * @param courseName Nom cours
 * @returns Couleur hex
 */
export function pickCourseColor(courseName: string): string
{
    const name = (courseName || "").trim()
    if (!name) return "#777777"

    if (COURSE_COLORS[name]) return COURSE_COLORS[name]

    const keys = Object.keys(COURSE_COLORS)
    for (const k of keys)
    {
        if (name.toLowerCase().startsWith(k.toLowerCase())) return COURSE_COLORS[k]
    }

    return hashToReadableHex(name)
}

/**
 * Choisit noir/blanc selon luminance relative pour un bon contraste
 * @param bgHex Background hex
 * @returns "#FFFFFF" ou "#111111"
 */
export function pickTextColor(bgHex: string): string
{
    const rgb = hexToRgb(bgHex)
    if (!rgb) return "#111111"

    const lum = relativeLuminance(rgb.r, rgb.g, rgb.b)
    return lum < 0.45 ? "#FFFFFF" : "#111111"
}

/**
 * Hash stable -> couleur HSL -> RGB
 * @param input String stable
 * @returns Hex
 */
function hashToReadableHex(input: string): string
{
    const h = simpleHash(input)
    const hue = h % 360

    const sat = 62
    const light = 42

    const { r, g, b } = hslToRgb(hue / 360, sat / 100, light / 100)
    return rgbToHex(r, g, b)
}

/**
 * Hash simple
 * @param s input
 * @returns positive int
 */
function simpleHash(s: string): number
{
    let h = 0
    for (let i = 0; i < s.length; i++)
    {
        h = (h << 5) - h + s.charCodeAt(i)
        h |= 0
    }
    return Math.abs(h)
}

/**
 * Convert hex -> rgb
 * @param hex "#RRGGBB" ou "#RGB"
 * @returns rgb ou null si invalide
 */
function hexToRgb(hex: string): { r: number; g: number; b: number } | null
{
    const clean = hex.replace("#", "").trim()
    const full = clean.length === 3 ? clean.split("").map((c) => c + c).join("") : clean
    if (!/^[0-9a-fA-F]{6}$/.test(full)) return null

    const r = Number.parseInt(full.slice(0, 2), 16)
    const g = Number.parseInt(full.slice(2, 4), 16)
    const b = Number.parseInt(full.slice(4, 6), 16)

    return { r, g, b }
}

/**
 * Convert rgb -> hex
 * @param r red
 * @param g green
 * @param b blue
 * @returns "#RRGGBB"
 */
function rgbToHex(r: number, g: number, b: number): string
{
    return "#" + [r, g, b].map((n) => clampByte(n).toString(16).padStart(2, "0")).join("")
}

/**
 * Clamp 0 -> 255
 * @param n number
 * @returns byte
 */
function clampByte(n: number): number
{
    if (n < 0) return 0
    if (n > 255) return 255
    return Math.round(n)
}

/**
 * Convert HSL -> RGB
 * @param h 0..1
 * @param s 0..1
 * @param l 0..1
 * @returns rgb
 */
function hslToRgb(h: number, s: number, l: number): { r: number; g: number; b: number }
{
    if (s === 0)
    {
        const v = Math.round(l * 255)
        return { r: v, g: v, b: v }
    }

    const q = l < 0.5 ? l * (1 + s) : l + s - l * s
    const p = 2 * l - q

    const r = hueToRgb(p, q, h + 1 / 3)
    const g = hueToRgb(p, q, h)
    const b = hueToRgb(p, q, h - 1 / 3)

    return { r: Math.round(r * 255), g: Math.round(g * 255), b: Math.round(b * 255) }
}

/**
 * Helper HSL
 * @param p p
 * @param q q
 * @param t t
 * @returns channel
 */
function hueToRgb(p: number, q: number, t: number): number
{
    let tt = t
    if (tt < 0) tt += 1
    if (tt > 1) tt -= 1
    if (tt < 1 / 6) return p + (q - p) * 6 * tt
    if (tt < 1 / 2) return q
    if (tt < 2 / 3) return p + (q - p) * (2 / 3 - tt) * 6
    return p
}

/**
 * Luminance relative
 * @param r red
 * @param g green
 * @param b blue
 * @returns 0..1
 */
function relativeLuminance(r: number, g: number, b: number): number
{
    const srgb = [r, g, b]
        .map((v) => v / 255)
        .map((v) => (v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4)))

    return 0.2126 * srgb[0] + 0.7152 * srgb[1] + 0.0722 * srgb[2]
}

