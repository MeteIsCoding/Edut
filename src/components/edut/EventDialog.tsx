import { component$, useStylesScoped$, type PropFunction } from "@builder.io/qwik"
import type { EdutEvent } from "~/lib/ics"
import { pickCourseColor, pickTextColor } from "~/lib/colors"
import { formatDateDdMmYyyy, formatTimeHhMm } from "~/lib/edut/date"
import styles from "./EventDialog.css?inline"

/**
 * Props EventDialog
 */
export type EventDialogProps = {
    event: EdutEvent | null
    onClose$: PropFunction<() => void>
}

/**
 * Dialog détails d'un cours
 */
export const EventDialog = component$((props: EventDialogProps) =>
{
    useStylesScoped$(styles)

    const e = props.event
    if (!e) return null

    const bg = pickCourseColor(e.courseName)
    const fg = pickTextColor(bg)

    return (
        <div class="dlgRoot" role="dialog" aria-modal="true" aria-label="Details cours">
            <div class="dlgBackdrop" onClick$={props.onClose$} />

            <div class="dlgCard">
                <div class="dlgHead" style={{ backgroundColor: bg, color: fg }}>
                    <div class="dlgTitle">{e.courseName}</div>
                    <button class="dlgBtn" type="button" onClick$={props.onClose$} aria-label="Fermer">
                        X
                    </button>
                </div>

                <div class="dlgBody">
                    <InfoLine label="Type" value={e.coursType} />
                    <InfoLine label="Date" value={formatDateDdMmYyyy(e.start)} />
                    <InfoLine label="Heure" value={`${formatTimeHhMm(e.start)} - ${formatTimeHhMm(e.end)}`} />
                    <InfoLine label="Salle" value={e.room || e.location} />
                    <InfoLine label="Prof" value={e.teacher} />
                    <InfoLine label="Groupe" value={e.group} />
                    <InfoLine label="Summary" value={e.summary} />

                    {e.url ? (
                        <div class="dlgLine">
                            <div class="dlgLabel">URL</div>
                            <a class="dlgLink" href={e.url} target="_blank" rel="noreferrer">
                                Ouvrir
                            </a>
                        </div>
                    ) : null}
                </div>
            </div>
        </div>
    )
})

/**
 * Une ligne label/valeur
 * @param props label/value
 * 
 * SIX SEVAAAAAAAAAAANNNNNNNN ⁶🤷⁷  ⁶🤷⁷  ⁶🤷⁷  ⁶🤷⁷  ⁶🤷⁷  ⁶🤷⁷  ⁶🤷⁷
 */
const InfoLine = component$((props: { label: string; value: string }) =>
{

    // on affiche la ligne uniquement si value est 
    if (!props.value) return null

    return (
        <div class="dlgLine">
            <div class="dlgLabel">{props.label}</div>
            <div class="dlgValue">{props.value}</div>
        </div>
    )
})
