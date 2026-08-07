import { $, isServer, useSignal, useVisibleTask$ } from "@builder.io/qwik"

import { parseAndNormalizeIcs, type EdutEvent } from "~/lib/ics"
import
    {
        EDUT_CACHE_KEY,
        EDUT_FALLBACK_TIMEZONE,
        EDUT_ICS_URL,
        EDUT_REFRESH_MS,
    } from "~/lib/edut/config"
import { readJson, writeJson } from "~/lib/edut/storage"

/**
 * Shape du cache localStorage pour l'ICS
 */
type IcsCacheEntry = {
    ts: number
    raw: string
}

/**
 * Origine actuelle des données
 */
export type DataOrigin = "none" | "cache" | "network"

/**
 * Vérifie rapidement qu'on a bien reçu un calendrier et un prank avec un fichier HTML
 *
 * @param raw Contenu réseau/cache
 * @returns true si la structure VCALENDAR est présente
 */
function isValidIcsDocument(raw: string): boolean
{
    const normalized = raw.toUpperCase()

    return normalized.includes("BEGIN:VCALENDAR") && normalized.includes("END:VCALENDAR")
}

/**
 * Parse un ICS avec la timezone fallback configurée
 *
 * @param raw Contenu ICS brut
 * @returns Events normalisés
 */
function parseEdutIcs(raw: string): EdutEvent[]
{
    return parseAndNormalizeIcs(raw, EDUT_FALLBACK_TIMEZONE)
}

/**
 * Hook data Edut
 *
 * Oui le flow est volontairement simple
 * - cache localStorage si disponible pour afficher quelque chose rapidement
 * - fetch du fichier ICS public
 * - remplacement du cache avec la dernière version valide
 * C'est assez léger et ça fait le job 
 *
 */
export function useEdutData():
    {
        eventsSig: { value: EdutEvent[] }
        errorSig: { value: string }
        fetchInFlightSig: { value: boolean }
        dataOriginSig: { value: DataOrigin }
        loadData$: ReturnType<typeof $<() => Promise<void>>>
    }
{
    // ===============
    // ==== State ====
    // ===============

    const eventsSig = useSignal<EdutEvent[]>([])
    const errorSig = useSignal("")
    const fetchInFlightSig = useSignal(false)
    const dataOriginSig = useSignal<DataOrigin>("none")

    // =======================
    // ==== Data loading =====
    // =======================

    /**
     * Charge le dernier cache puis récupère le fichier ICS public
     */
    const loadData$ = $(async () =>
    {
        if (isServer) return
        if (fetchInFlightSig.value) return

        fetchInFlightSig.value = true
        errorSig.value = ""

        // #### Last known good ####

        if (dataOriginSig.value === "none")
        {
            const cached = readJson<IcsCacheEntry>(EDUT_CACHE_KEY)

            if (cached && typeof cached.raw === "string" && isValidIcsDocument(cached.raw))
            {
                eventsSig.value = parseEdutIcs(cached.raw)
                dataOriginSig.value = "cache"
            }
        }

        // #### Current public ICS ####

        try
        {
            const response = await fetch(EDUT_ICS_URL, { cache: "no-store" })

            if (!response.ok)
            {
                throw new Error(`HTTP ${response.status}`)
            }

            const raw = await response.text()

            if (!isValidIcsDocument(raw))
            {
                throw new Error("Le fichier reçu n'est pas un calendrier ICS valide")
            }

            const events = parseEdutIcs(raw)

            eventsSig.value = events
            dataOriginSig.value = "network"

            writeJson<IcsCacheEntry>(EDUT_CACHE_KEY, {
                ts: Date.now(),
                raw,
            })
        } catch (err)
        {
            // Si le cache existe déjà ==> on le garde tranquillement au lieu de casser l'UI
            if (!eventsSig.value.length)
            {
                errorSig.value = `Chargement ICS impossible: ${String(err)}`
            }
        } finally
        {
            fetchInFlightSig.value = false
        }
    })

    /**
     * Charge au mount refresh périodiquement et recheck quand l'utilisateur revient sur l'onglet
     */
    useVisibleTask$(({ cleanup }) =>
    {
        void loadData$()

        const intervalId = window.setInterval(() =>
        {
            void loadData$()
        }, EDUT_REFRESH_MS)

        const onVisibilityChange = () =>
        {
            if (document.visibilityState === "visible")
            {
                void loadData$()
            }
        }

        document.addEventListener("visibilitychange", onVisibilityChange)

        cleanup(() =>
        {
            window.clearInterval(intervalId)
            document.removeEventListener("visibilitychange", onVisibilityChange)
        })
    })

    return {
        eventsSig,
        errorSig,
        fetchInFlightSig,
        dataOriginSig,
        loadData$,
    }
}