import type { EdutEvent } from "~/lib/ics"

/**
 * Typage des jours lundi -> vendredi
 */
export type DayKey = "mon" | "tue" | "wed" | "thu" | "fri"

/**
 * Definition des colonnes jour (label & offset)
 */
export const DAYS: Array<{ key: DayKey; label: string; offset: number }> = [
    { key: "mon", label: "Lundi", offset: 0 },
    { key: "tue", label: "Mardi", offset: 1 },
    { key: "wed", label: "Mercredi", offset: 2 },
    { key: "thu", label: "Jeudi", offset: 3 },
    { key: "fri", label: "Vendredi", offset: 4 },
]

/**
 * Event enrichi pour le layout (lanes)
 * _lane = colonne dans la journée (overlaps)
 * _laneCount = nb total de lanes ==> pour calculer width
 */
export type LayoutEvent = EdutEvent & { _lane: number; _laneCount: number }

/**
 * Bucket events par jour ==> lundi --> vendredi
 * @param events Events semaine
 * @returns Record dayKey -> events triés
 */
export function bucketByDay(events: EdutEvent[]): Record<DayKey, EdutEvent[]>
{
    const out: Record<DayKey, EdutEvent[]> = { mon: [], tue: [], wed: [], thu: [], fri: [] }

    for (const e of events)
    {
        const k = toDayKey(e.start)
        if (!k) continue
        out[k].push(e)
    }

    for (const k of Object.keys(out) as DayKey[])
    {
        out[k].sort((a, b) => a.start.getTime() - b.start.getTime())
    }

    return out
}

/**
 * Calcule un layout lanes pour une journée
 * @param events Events du jour
 * @returns Events enrichis ==> _lane & _laneCount
 */
export function layoutDay(events: EdutEvent[]): LayoutEvent[]
{
    const sorted = [...events].sort((a, b) => a.start.getTime() - b.start.getTime())

    const lanesEnd: number[] = []
    const out: LayoutEvent[] = []

    for (const e of sorted)
    {
        const start = e.start.getTime()
        const end = e.end.getTime()

        let lane = -1
        for (let i = 0; i < lanesEnd.length; i++)
        {
            if (start >= lanesEnd[i])
            {
                lane = i
                break
            }
        }

        if (lane === -1)
        {
            lane = lanesEnd.length
            lanesEnd.push(end)
        } else
        {
            lanesEnd[lane] = end
        }

        out.push({ ...e, _lane: lane, _laneCount: 1 })
    }

    const laneCount = Math.max(1, lanesEnd.length)
    for (const e of out) e._laneCount = laneCount

    return out
}

/**
 * Supprime les champs de layout avant d'envoyer un EdutEvent à un autre composant
 * @param e LayoutEvent
 * @returns EdutEvent clean
 */
export function stripLayoutFields(e: LayoutEvent): EdutEvent
{
    const base = { ...(e as any) }
    delete base._lane
    delete base._laneCount
    return base as EdutEvent
}

/**
 * Construit les labels heures
 * @param startHour Heure min
 * @param endHour Heure max exclusive
 * @returns Labels
 */
export function buildHourLabels(startHour: number, endHour: number): Array<{ key: string; label: string }>
{
    const out: Array<{ key: string; label: string }> = []
    for (let h = startHour; h < endHour; h++)
    {
        out.push({ key: String(h), label: `${String(h).padStart(2, "0")}:00` })
    }
    return out
}

/**
 * Map Date.getDay() -> DayKey
 * @param d Date
 * @returns DayKey ou null si hors lundi -> vendredi
 */
function toDayKey(d: Date): DayKey | null
{
    const day = d.getDay()
    if (day === 1) return "mon"
    if (day === 2) return "tue"
    if (day === 3) return "wed"
    if (day === 4) return "thu"
    if (day === 5) return "fri"
    return null
}
