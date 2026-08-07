/**
 * Centralisation des constantes Edut
 */

/**
 * Fichier ICS servi avec les assets statiques
 */
export const EDUT_ICS_URL = "/data/emploi-du-temps.ics"

/**
 * Timezone fallback si le fichier ICS ne fournit ni TZID ni X-WR-TIMEZONE
 */
export const EDUT_FALLBACK_TIMEZONE = "Europe/Paris"

/**
 * Key localStorage du dernier calendrier valide 
 */
export const EDUT_CACHE_KEY = "edut_cache_v3"

/**
 * Refresh quand l'app reste ouverte
 */
export const EDUT_REFRESH_MS = 30 * 60 * 1000

/**
 * Opacité des events non match quand un filtre est actif
 */
export const EDUT_DIM_OPACITY = 0.32