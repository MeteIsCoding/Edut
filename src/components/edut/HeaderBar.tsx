import { component$, useStylesScoped$, type PropFunction } from "@builder.io/qwik"
import { addDays, formatDateDdMmYyyy } from "~/lib/edut/date"
import styles from "./HeaderBar.css?inline"

/**
 * Props HeaderBar
 */
export type HeaderBarProps = {
    weekStart: Date
    loading: boolean
    onPrevWeek$: PropFunction<() => void>
    onNextWeek$: PropFunction<() => void>
    onTodayWeek$: PropFunction<() => void>
}

/**
 * Header
 */
export const HeaderBar = component$((props: HeaderBarProps) =>
{
    useStylesScoped$(styles)

    const label = weekLabel(props.weekStart)

    return (
        <header class="headerRoot">
            <div class={props.loading ? "topProg on" : "topProg"} aria-hidden="true">
                <div class="topProgInner" />
            </div>

            <div class="headerInner">
                <a class="brand" aria-label="Edut" href="https://meteiscoding.com">
                    <img class="icon" src="/favicon.svg" alt="" aria-hidden="true" />
                    <div class="edutName">Edut</div>
                </a>

                <nav class="weekNav" aria-label="Navigation semaine">
                    <button class="btn" type="button" onClick$={props.onPrevWeek$} aria-label="Semaine precedente">
                        {"<"}
                    </button>

                    <button
                        class="weekLabelBtn"
                        type="button"
                        onClick$={props.onTodayWeek$}
                        aria-label="Retour semaine courante"
                        title="Retour semaine courante"
                    >
                        {label}
                    </button>

                    <button class="btn" type="button" onClick$={props.onNextWeek$} aria-label="Semaine suivante">
                        {">"}
                    </button>
                </nav>
            </div>
        </header>
    )
})

/**
 * Libellé semaine (lundi -> vendredi)
 * @param weekStart Lundi 00:00
 * @returns String "dd/mm/yyyy - dd/mm/yyyy"
 */
function weekLabel(weekStart: Date): string
{
    const end = addDays(weekStart, 4)
    return `${formatDateDdMmYyyy(weekStart)} - ${formatDateDdMmYyyy(end)}`
}
