import { component$, useComputed$, useSignal, useStore, useVisibleTask$, $, useStylesScoped$ } from "@builder.io/qwik"

import type { EdutEvent } from "~/lib/ics"
import { HeaderBar } from "./HeaderBar"
import { FiltersBar } from "./FiltersBar"
import { TimetableGrid } from "./TimetableGrid"
import { EventDialog } from "./EventDialog"

import styles from "./EdutApp.css?inline"

import { addDays, startOfCurrentOrNextWeekMonday } from "~/lib/edut/date"
import
{
    type FilterState,
    buildMatchMap,
    buildRoomOptions,
    buildTeacherOptions,
    computeTimeWindow,
    isFilterActive,
    pickWeekStartForNextEvent,
    selectWeekEvents,
} from "~/lib/edut/events"

import { useEdutData } from "~/lib/edut/useEdutData"
import { useEdutShortcuts } from "~/lib/edut/useEdutShortcuts"

/**
 * Composant root de l'app Edut
 */
export const EdutApp = component$(() =>
{
    useStylesScoped$(styles)

    // ==============
    // ==== Data ====
    // ==============

    const { eventsSig, errorSig, fetchInFlightSig } = useEdutData()

    // ===============
    // ==== State ====
    // ===============

    /**
     * WeekStart courant (lundi 00:00)
     * Weekend rule : démarre sur semaine suivante
     */
    const weekStartSig = useSignal<Date>(startOfCurrentOrNextWeekMonday(new Date()))

    /**
     * Évite de repick la semaine initiale plusieurs fois
     */
    const didPickInitialWeekSig = useSignal(false)

    /**
     * Event sélectionné pour le dialog
     */
    const selectedEventSig = useSignal<EdutEvent | null>(null)

    /**
     * Filters store
     */
    const filterState = useStore<FilterState>({
        searchText: "",
        teacher: "",
        room: "",
    })

    // =========================
    // ==== Week navigation ====
    // =========================

    /**
     * Va à la semaine précédent
     * addDays() nous permet d'éviter les surprises DST du calcul en millisecondes
     * Oui peut être overkill mais c'est plus sûr que de faire new Date(weekStartSig.value.getTime() - 7 * 24 * 60 * 60 * 1000)
     */
    const goPrevWeek$ = $(() =>
    {
        weekStartSig.value = addDays(weekStartSig.value, -7)
    })

    /**
     * Va à la semaine suivante
     */
    const goNextWeek$ = $(() =>
    {
        weekStartSig.value = addDays(weekStartSig.value, 7)
    })

    /**
     * Retour à la semaine courante ou suivante si weekend
     */
    const goTodayWeek$ = $(() =>
    {
        weekStartSig.value = startOfCurrentOrNextWeekMonday(new Date())
    })

    /**
     * Reset filtres & utilisé aussi par les shortcuts
     */
    const resetFilters$ = $(() => resetFilters(filterState))

    // ===========================
    // ==== Initial week pick ====
    // ===========================

    /**
     * Quand le premier calendrier arrive ==> ouvre la semaine du prochain event
     */
    useVisibleTask$(({ track }) =>
    {
        track(() => eventsSig.value)

        if (didPickInitialWeekSig.value) return
        if (!eventsSig.value.length) return

        const picked = pickWeekStartForNextEvent(eventsSig.value, new Date())

        if (picked)
        {
            weekStartSig.value = picked
        }

        didPickInitialWeekSig.value = true
    })

    // ===========================
    // ==== Desktop shortcuts ====
    // ===========================

    useEdutShortcuts({
        onPrevWeek$: goPrevWeek$,
        onNextWeek$: goNextWeek$,
        onTodayWeek$: goTodayWeek$,
        onResetFilters$: resetFilters$,
        selectedEventSig,
    })

    // ======================
    // ==== Derived data ====
    // ======================

    /**
     * Options des selects basées sur le dataset complet
     */
    const teachersSig = useComputed$(() => buildTeacherOptions(eventsSig.value))
    const roomsSig = useComputed$(() => buildRoomOptions(eventsSig.value))

    /**
     * Events de la semaine sans filtre
     */
    const weekEventsSig = useComputed$(() => selectWeekEvents(eventsSig.value, weekStartSig.value))

    /**
     * Indique si au moins un filtre est actif
     */
    const filtersActiveSig = useComputed$(() => isFilterActive(filterState))

    /**
     * Map des events qui matchent les filtres
     */
    const matchMapSig = useComputed$(() => buildMatchMap(weekEventsSig.value, filterState))

    /**
     * Fenêtre horaire affichée pour la semaine
     */
    const timeWindowSig = useComputed$(() => computeTimeWindow(weekEventsSig.value))

    /**
     * Loading top bar uniquement pendant une lecture réseau
     */
    const topLoadingSig = useComputed$(() => fetchInFlightSig.value)

    /**
     * Watermark ALTERNANCE pour une semaine vide
     */
    const showAlternanceSig = useComputed$(() =>
    {
        const icsLoaded = eventsSig.value.length > 0

        return icsLoaded && !topLoadingSig.value && !filtersActiveSig.value && weekEventsSig.value.length === 0
    })

    // ================
    // ==== Render ====
    // ================

    return (
        <div class="appRoot">
            <HeaderBar
                weekStart={weekStartSig.value}
                loading={topLoadingSig.value}
                onPrevWeek$={goPrevWeek$}
                onNextWeek$={goNextWeek$}
                onTodayWeek$={goTodayWeek$}
            />

            <main class="appMain">
                <FiltersBar
                    filterState={filterState}
                    teachers={teachersSig.value}
                    rooms={roomsSig.value}
                    onReset$={resetFilters$}
                />

                {errorSig.value ? <div class="appError">{errorSig.value}</div> : null}

                <TimetableGrid
                    weekStart={weekStartSig.value}
                    weekEvents={weekEventsSig.value}
                    timeWindow={timeWindowSig.value}
                    onSelectEvent$={$((event) => (selectedEventSig.value = event))}
                    onPrevWeek$={goPrevWeek$}
                    onNextWeek$={goNextWeek$}
                    showAlternance={showAlternanceSig.value}
                    dimNonMatches={filtersActiveSig.value}
                    matchMap={matchMapSig.value}
                />
            </main>

            <EventDialog
                event={selectedEventSig.value}
                onClose$={$(() => (selectedEventSig.value = null))}
            />
        </div>
    )
})

/**
 * Reset les filtres
 *
 * @param filterState Store des filtres
 */
function resetFilters(filterState: FilterState): void
{
    filterState.searchText = ""
    filterState.teacher = ""
    filterState.room = ""
}