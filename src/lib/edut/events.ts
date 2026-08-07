import type { EdutEvent } from "~/lib/ics"
import { addDays, startOfWeekMonday } from "./date"

/**
 * Filter state
 */
export type FilterState = {
    searchText: string
    teacher: string
    room: string
}

/**
 * Détermine si au moins un filtre est actif
 * @param f Filters
 * @returns true si user filtre quelque chose
 */
export function isFilterActive(f: FilterState): boolean
{
    return Boolean(f.searchText.trim() || f.teacher.trim() || f.room.trim())
}

/**
 * Retourne les events de la semaine pour un weekStart donné
 * @param allEvents Tous les events
 * @param weekStart Lundi 00:00
 * @returns Events triés
 */
export function selectWeekEvents(allEvents: EdutEvent[], weekStart: Date): EdutEvent[]
{
    const start = weekStart
    const end = addDays(start, 7)

    const out: EdutEvent[] = []
    for (const e of allEvents)
    {
        const t = e.start.getTime()
        if (t < start.getTime() || t >= end.getTime()) continue

        const day = e.start.getDay()
        if (day < 1 || day > 5) continue

        out.push(e)
    }

    out.sort((a, b) => a.start.getTime() - b.start.getTime())
    return out
}

/**
 * Permet de construire une map (id -> 1) des events qui match les filtres
 * Important: si aucun filtre, tout match
 * @param weekEvents Events de la semaine
 * @param f Filters
 * @returns Map des ids match
 */
export function buildMatchMap(weekEvents: EdutEvent[], f: FilterState): Record<string, 1>
{
    const active = isFilterActive(f)
    const map: Record<string, 1> = {}

    if (!active)
    {
        for (const e of weekEvents) map[e.id] = 1
        return map
    }

    const search = f.searchText.trim().toLowerCase()
    const teacher = f.teacher.trim()
    const room = f.room.trim()

    for (const e of weekEvents)
    {
        if (teacher && e.teacher !== teacher) continue
        if (room && e.room !== room) continue

        if (search)
        {
            const hay = `${e.courseName} ${e.summary} ${e.teacher} ${e.room}`.toLowerCase()
            if (!hay.includes(search)) continue
        }

        map[e.id] = 1
    }

    return map
}

/**
 * Retourne la fenêtre horaire fixe de l'emploi du temps
 *
 * @param _weekEvents Events de la semaine
 * @returns Fenêtre horaire fixe
 */
export function computeTimeWindow(_weekEvents: EdutEvent[]): { startHour: number; endHour: number }
{
    return {
        startHour: 8,
        endHour: 18,
    }
}

/**
 * Construit une liste unique/triée de profs pour le select
 * @param allEvents Tous les events
 * @returns Liste triée
 */
export function buildTeacherOptions(allEvents: EdutEvent[]): string[]
{
    return uniqueSorted(allEvents.map((e) => e.teacher).filter(Boolean))
}

/**
 * Construit une liste unique/triée de salles pour le select
 * @param allEvents Tous les events
 * @returns Liste triée
 */
export function buildRoomOptions(allEvents: EdutEvent[]): string[]
{
    return uniqueSorted(allEvents.map((e) => e.room).filter(Boolean))
}

/**
 * Pick une semaine initiale intelligente ==> semaine du prochain event
 * @param allEvents Tous les events
 * @param now Date actuelle
 * @returns WeekStart ou null si pas d'events
 */
export function pickWeekStartForNextEvent(allEvents: EdutEvent[], now: Date): Date | null
{
    if (!allEvents.length) return null

    const next = allEvents.find((e) => e.end.getTime() >= now.getTime()) || allEvents[0]
    return startOfWeekMonday(next.start)
}

/**
 * Retourne un tableau trié unique
 * @param items Strings
 * @returns Unique + trié
 */
export function uniqueSorted(items: string[]): string[]
{
    return Array.from(new Set(items)).sort((a, b) => a.localeCompare(b, "fr", { sensitivity: "base" }))
}
