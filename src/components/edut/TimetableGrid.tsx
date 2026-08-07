import { component$, useStylesScoped$, type PropFunction, useStore, useSignal, useVisibleTask$, $ } from "@builder.io/qwik"
import type { EdutEvent } from "~/lib/ics"

import { pickCourseColor, pickTextColor } from "~/lib/colors"
import { EDUT_DIM_OPACITY } from "~/lib/edut/config"
import { addDays, formatDateDdMm } from "~/lib/edut/date"
import { DAYS, bucketByDay, buildHourLabels, layoutDay, stripLayoutFields } from "~/lib/edut/timetable"

import styles from "./TimetableGrid.css?inline"

/**
 * Props du TimetableGrid
 */
export type TimetableGridProps = {
    weekStart: Date
    weekEvents: EdutEvent[]
    timeWindow: { startHour: number; endHour: number }
    onSelectEvent$: PropFunction<(e: EdutEvent) => void>

    onPrevWeek$: PropFunction<() => void>
    onNextWeek$: PropFunction<() => void>

    showAlternance?: boolean

    dimNonMatches?: boolean
    matchMap?: Record<string, 1>
}

/**
 * Timetable grid
 */
export const TimetableGrid = component$((props: TimetableGridProps) =>
{
    useStylesScoped$(styles)

    // ===========================
    // ==== Time computations ====
    // ===========================

    const { startHour, endHour } = props.timeWindow
    const totalMinutes = (endHour - startHour) * 60
    const hoursCount = Math.max(1, endHour - startHour)
    const hourHeightPct = 100 / hoursCount

    const dayBuckets = bucketByDay(props.weekEvents)
    const hours = buildHourLabels(startHour, endHour)

    // ================================
    // ==== Current time indicator ====
    // ================================

    /**
     * Timestamp now côté client ==> afficher une ligne d'heure en live
     * Note SSR/SSG ==> on initialise à 0 pour éviter un mismatch & puis on hydrate client side
     */
    const nowMsSig = useSignal(0)

    /**
     * Tick régulier pour rafraîchir la position de la ligne
     */
    useVisibleTask$(({ cleanup }) =>
    {
        // on remove 12h from valeur initiale to éviter hydration mismatch
        nowMsSig.value = Date.now()

        const id = window.setInterval(() =>
        {
            nowMsSig.value = Date.now()
        }, 300 * 1000)

        cleanup(() => window.clearInterval(id))
    })

    /**
     * Compute la position verticale (0..100) de la ligne now
     * On l'affiche uniquement si:
     * - la semaine affichée contient la date du jour
     * - l'heure du jour est dans la fenêtre ==> rappel startHour/endHour
     *
     * @param weekStart Lundi 00:00 de la semaine affichée
     * @param startHour Heure min affichée
     * @param endHour Heure max affichée (exclusive)
     * @param now Date actuelle
     * @returns { show, topPct }
     */
    function computeNowLine(weekStart: Date, startHour: number, endHour: number, now: Date): { show: boolean; topPct: number }
    {
        // #### Check week range Monday Friday ####
        const weekStartMs = weekStart.getTime()

        // samedi 00:00 est hors semaine
        const weekEndMs = addDays(weekStart, 5).getTime()

        const nowMs = now.getTime()
        if (nowMs < weekStartMs || nowMs >= weekEndMs) return { show: false, topPct: 0 }

        const day = now.getDay()
        if (day < 1 || day > 5) return { show: false, topPct: 0 }

        // #### Check time window ####
        const minutes = now.getHours() * 60 + now.getMinutes()
        const startMin = startHour * 60
        const endMin = endHour * 60

        if (minutes < startMin || minutes > endMin) return { show: false, topPct: 0 }

        const denom = Math.max(1, (endMin - startMin))
        const pct = ((minutes - startMin) / denom) * 100

        // Clamp safety
        const topPct = Math.max(0, Math.min(100, pct))
        return { show: true, topPct }
    }

    const now = nowMsSig.value ? new Date(nowMsSig.value) : null
    const nowLine = now ? computeNowLine(props.weekStart, startHour, endHour, now) : { show: false, topPct: 0 }

    // ======================
    // ==== Swipe mobile ====
    // ======================

    /**
     * Swipe state
     * dir: -1 = prev week, +1 = next week
     * pct: 0 .. 1 progression du swipe
     */
    const swipe = useStore({
        active: false,
        startX: 0,
        startY: 0,
        dir: 0 as -1 | 0 | 1,
        pct: 0,
    })

    /**
     * Sensibilité swipe
     * - triggerPx ==> distance de référence pour atteindre pct=1
     * - commitPct ==> seuil "commit" le changement de semaine
     */
    const triggerPx = 90
    const commitPct = 0.35

    /**
     * Pointer down ==> on init un swipe uniquement sur devices touch
     * @param ev PointerEvent
     */
    const onPointerDown$ = $((ev: PointerEvent) =>
    {
        if (!window.matchMedia("(pointer: coarse)").matches) return

        swipe.active = true
        swipe.startX = ev.clientX
        swipe.startY = ev.clientY
        swipe.dir = 0
        swipe.pct = 0

        try
        {
            ; (ev.currentTarget as HTMLElement).setPointerCapture(ev.pointerId)
        } catch
        {
            // Si capture impossible ==> rien de bloquant
        }
    })

    /**
     * Pointer move ==> calc dx/dy et détermine si c'est un swipe horizontal
     * @param ev PointerEvent
     */
    const onPointerMove$ = $((ev: PointerEvent) =>
    {
        if (!swipe.active) return

        const dx = ev.clientX - swipe.startX
        const dy = ev.clientY - swipe.startY

        // Si l'utilisateur scroll vertical ==> on ignore le swipe horizontal
        if (Math.abs(dy) > Math.abs(dx) * 1.2) return

        // left swipe => next week, right swipe => prev week
        swipe.dir = dx < 0 ? 1 : -1
        swipe.pct = Math.min(1, Math.abs(dx) / triggerPx)

        ev.preventDefault()
    })

    /**
     * Fin swipe ==> commit si pct >= commitPct
     */
    const finishSwipe$ = $(() =>
    {
        if (!swipe.active) return

        const shouldCommit = swipe.pct >= commitPct
        const dir = swipe.dir

        swipe.active = false
        swipe.pct = 0
        swipe.dir = 0

        if (!shouldCommit || dir === 0) return
        if (dir === 1) void props.onNextWeek$()
        if (dir === -1) void props.onPrevWeek$()
    })

    const onPointerUp$ = $(() => finishSwipe$())
    const onPointerCancel$ = $(() => finishSwipe$())

    // ================
    // ==== Render ====
    // ================

    return (
        <section
            class="ttRoot"
            aria-label="Emploi du temps semaine"
            onPointerDown$={onPointerDown$}
            onPointerMove$={onPointerMove$}
            onPointerUp$={onPointerUp$}
            onPointerCancel$={onPointerCancel$}
        >
            {props.showAlternance ? (
                <div class="ttAlternance" aria-hidden="true">
                    ALTERNANCE
                </div>
            ) : null}

            {swipe.pct > 0 ? (
                <div class={swipe.dir === 1 ? "swipeHint next" : "swipeHint prev"} style={{ "--p": String(swipe.pct) }} aria-hidden="true">
                    <div class="swipeArrow">{swipe.dir === 1 ? ">" : "<"}</div>
                </div>
            ) : null}

            <div class="ttGrid">
                <div class="ttHead">
                    <div class="ttCorner" />
                    {DAYS.map((d) =>
                    {
                        const date = addDays(props.weekStart, d.offset)
                        return (
                            <div key={d.key} class="ttDayHead">
                                <div class="ttDayName">{d.label}</div>
                                <div class="ttDayDate">{formatDateDdMm(date)}</div>
                            </div>
                        )
                    })}
                </div>

                <div class="ttBody" style={{ position: "relative" }}>
                    {nowLine.show ? (
                        <div
                            aria-hidden="true"
                            style={{
                                position: "absolute",
                                top: `${nowLine.topPct}%`,
                                left: "0",
                                right: "0",
                                height: "2px",
                                backgroundColor: "rgba(220, 0, 0, 0.4)",
                                pointerEvents: "none",
                                zIndex: "5",
                            }}
                        />
                    ) : null}

                    <div class="ttTimeCol" aria-hidden="true">
                        {hours.map((h) => (
                            <div key={h.key} class="ttTimeLabel" style={{ height: `${hourHeightPct}%` }}>
                                {h.label}
                            </div>
                        ))}
                    </div>

                    {DAYS.map((d) =>
                    {
                        const events = dayBuckets[d.key]
                        const laidOut = layoutDay(events)

                        return (
                            <div key={d.key} class="ttDayCol" style={{ "--hours": String(hoursCount) }}>
                                <div class="ttHourLines" />

                                {laidOut.map((e) =>
                                {
                                    const startMin = (e.start.getHours() - startHour) * 60 + e.start.getMinutes()
                                    const endMin = (e.end.getHours() - startHour) * 60 + e.end.getMinutes()

                                    const safeStart = Math.max(0, startMin)
                                    const safeDur = Math.max(5, endMin - startMin)

                                    const topPct = (safeStart / totalMinutes) * 100
                                    const heightPct = Math.max(2, (safeDur / totalMinutes) * 100)

                                    const bg = pickCourseColor(e.courseName)
                                    const fg = pickTextColor(bg)

                                    const widthPct = 100 / e._laneCount
                                    const leftPct = widthPct * e._lane

                                    const isMatch = !props.dimNonMatches || Boolean(props.matchMap?.[e.id])

                                    const whoWhere = [e.teacher, e.room].filter(Boolean).join(" ")

                                    return (
                                        <button
                                            key={e.id}
                                            type="button"
                                            class="ttEvent"
                                            style={{
                                                top: `${topPct}%`,
                                                height: `${heightPct}%`,
                                                left: `${leftPct}%`,
                                                width: `${widthPct}%`,
                                                backgroundColor: bg,
                                                color: fg,
                                                opacity: isMatch ? 1 : EDUT_DIM_OPACITY,
                                            }}
                                            onClick$={() => props.onSelectEvent$(stripLayoutFields(e))}
                                            aria-label={`Details ${e.courseName}`.trim()}
                                        >
                                            <div class="ttEventTitle">{e.courseName}</div>

                                            <div class="ttEventMeta">
                                                <span class="ttBadge">{e.coursType}</span>
                                                {whoWhere ? <div class="ttEventSub">{whoWhere}</div> : null}
                                            </div>
                                        </button>
                                    )
                                })}
                            </div>
                        )
                    })}
                </div>
            </div>
        </section>
    )
})
