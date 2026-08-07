import { component$, useStylesScoped$, type PropFunction } from "@builder.io/qwik"
import type { FilterState } from "~/lib/edut/events"
import styles from "./FiltersBar.css?inline"

/**
 * Props FiltersBar
 */
export type FiltersBarProps = {
    filterState: FilterState
    teachers: string[]
    rooms: string[]
    onReset$: PropFunction<() => void>
}

/**
 * Barre filtres :
 * - search text
 * - select prof
 * - select salle
 * - reset
 */
export const FiltersBar = component$((props: FiltersBarProps) =>
{
    useStylesScoped$(styles)

    const f = props.filterState

    return (
        <section class="filtersRoot" aria-label="Filtres">
            <div class="row">
                <label class="label" for="searchInput">
                    Rechercher
                </label>
                <input
                    id="searchInput"
                    class="input"
                    type="text"
                    value={f.searchText}
                    onInput$={(ev) => (f.searchText = (ev.target as HTMLInputElement).value)}
                    placeholder="Cours, prof, salle"
                    autocomplete="off"
                    inputMode="search"
                />
            </div>

            <div class="row">
                <label class="label" for="teacherSelect">
                    Prof
                </label>
                <select
                    id="teacherSelect"
                    class="select"
                    value={f.teacher}
                    onChange$={(ev) => (f.teacher = (ev.target as HTMLSelectElement).value)}
                >
                    <option value="">Tous</option>
                    {props.teachers.map((t) => (
                        <option key={t} value={t}>
                            {t}
                        </option>
                    ))}
                </select>
            </div>

            <div class="row">
                <label class="label" for="roomSelect">
                    Salle
                </label>
                <select
                    id="roomSelect"
                    class="select"
                    value={f.room}
                    onChange$={(ev) => (f.room = (ev.target as HTMLSelectElement).value)}
                >
                    <option value="">Toutes</option>
                    {props.rooms.map((r) => (
                        <option key={r} value={r}>
                            {r}
                        </option>
                    ))}
                </select>
            </div>

            <div class="row actions">
                <button class="btn" type="button" onClick$={props.onReset$} aria-label="Reinitialiser filtres">
                    Reinitialiser
                </button>
            </div>
        </section>
    )
})
