import { useVisibleTask$, type QRL } from "@builder.io/qwik"
import type { EdutEvent } from "~/lib/ics"

/**
 * Handlers nécessaires pour les keyboard shortcuts
 * Important Qwik !!!!!!!!!!! ==> les callbacks doivent être des QRL
 */
export type EdutShortcutsDeps = {
    onPrevWeek$: QRL<() => void>
    onNextWeek$: QRL<() => void>
    onTodayWeek$: QRL<() => void>

    /**
     * Reset filters
     * Important !!!!!!!!!! ==> QRL obligatoire ==> sinon erreur "Value cannot be serialized"
     */
    onResetFilters$: QRL<() => void>

    /**
     * Signal like pour fermer le dialog event
     */
    selectedEventSig: { value: EdutEvent | null }
}

/**
 * Installe les raccourcis clavier desktop
 * - ArrowLeft & ArrowRight ==> prev & next week
 * - S ==> focus search
 * - Q ==> reset filters
 * - W ==> go current week
 * - ESC ==> close dialog + blur search
 *
 * Note ==> client only ==> useVisibleTask$ ==> car on touche window/document
 * @param deps Dépendances QRL callbacks & state
 */
export function useEdutShortcuts(deps: EdutShortcutsDeps): void
{
    useVisibleTask$(({ cleanup }) =>
    {
        /**
         * Check si l'event target est un input editable
         * @param t EventTarget
         * @returns true si user tape donc on n'intercepte pas
         */
        const isTyping = (t: EventTarget | null): boolean =>
        {
            const el = t as HTMLElement | null
            if (!el) return false
            const tag = (el.tagName || "").toLowerCase()
            if (tag === "input" || tag === "textarea" || tag === "select") return true
            if ((el as any).isContentEditable) return true
            return false
        }

        /**
         * Handler keydown global
         * @param ev KeyboardEvent
         */
        const onKeyDown = (ev: KeyboardEvent) =>
        {
            if (isTyping(ev.target)) return

            // #### Navigation semaine ####

            // Semaine precedente
            if (ev.key === "ArrowLeft")
            {
                ev.preventDefault()
                void deps.onPrevWeek$()
                return
            }

            // Semaine suivante
            if (ev.key === "ArrowRight")
            {
                ev.preventDefault()
                void deps.onNextWeek$()
                return
            }

            const k = ev.key.toLowerCase()

            if (k === "s")
            {
                ev.preventDefault()
                const input = document.getElementById("searchInput") as HTMLInputElement | null
                input?.focus()
                input?.select()
                return
            }

            if (k === "q")
            {
                ev.preventDefault()
                void deps.onResetFilters$()
                return
            }

            if (k === "w")
            {
                ev.preventDefault()
                void deps.onTodayWeek$()
                return
            }

            // Si esc on ferme le dialog event et ou on sort de la recherche
            if (k === "esc")
            {
                ev.preventDefault()
                deps.selectedEventSig.value = null
                const input = document.getElementById("searchInput") as HTMLInputElement | null
                input?.blur()
                return
            }
        }

        window.addEventListener("keydown", onKeyDown)
        cleanup(() => window.removeEventListener("keydown", onKeyDown))
    })
}

