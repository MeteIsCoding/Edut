/**
 * Helpers localStorage pour éviter 40 try/catch et centraliser la logique
 */

/**
 * Permet de lire le BJSON depuis le localStorage
 * @param key localStorage
 * @returns valeur désérialisée ou null si erreur
 */
export function readJson<T>(key: string): T | null
{
    try
    {
        const raw = localStorage.getItem(key)
        if (!raw)
            return null

        return JSON.parse(raw) as T

    }
    catch
    {
        return null
    }
}

/**
 * Permet d'écrire le JSON dans le localStorage
 * @param key localStorage
 * @param value valeur à sérialiser
 */
export function writeJson<T>(key: string, value: T): void
{
    try
    {
        localStorage.setItem(key, JSON.stringify(value))
    } catch
    {
        // on est cooked
        // mdr je sais plus pourquoi j'ai mis ça
        // ça date de 2025
    }
}

/**
 * Check si un timestamp est encore nouveau selon un TTL
 * @param ts Timestamp (ms)
 * @param ttlMs Durée de vie (ms)
 * @returns true si fresh
 */
export function isFresh(ts: number, ttlMs: number): boolean
{
    return Date.now() - ts < ttlMs
}
