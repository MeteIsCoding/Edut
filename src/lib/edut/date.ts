/**
 * Helpers date time
 */

/**
 * Ajoute un nombre de jours à une date
 * @param d Date source
 * @param days Nombre de jours
 * @returns Nouvelle Date
 */
export function addDays(d: Date, days: number): Date
{
    const x = new Date(d.getTime())
    x.setDate(x.getDate() + days)
    return x
}

/**
 * Retourne le lundi 00:00 de la semaine de la date donnée
 * Convention ==> semaine = lundi -> dimanche
 * @param d Date source
 * @returns Lundi 00:00
 */
export function startOfWeekMonday(d: Date): Date
{
    const x = new Date(d.getFullYear(), d.getMonth(), d.getDate())
    const day = x.getDay()
    const diff = day === 0 ? -6 : 1 - day
    x.setDate(x.getDate() + diff)
    x.setHours(0, 0, 0, 0)
    return x
}

/**
 * Weekend rule ==> si samedi/dimanche on renvoie la semaine suivante
 * @param d Date source
 * @returns Lundi 00:00 semaine courante OU suivante si weekend
 */
export function startOfCurrentOrNextWeekMonday(d: Date): Date
{
    const thisWeek = startOfWeekMonday(d)
    const day = d.getDay()

    // ça nous permet d'éviter de se retrouver sur une semaine passée (SI ON EST LE WEEKEND)
    if (day === 0 || day === 6) return addDays(thisWeek, 7)
    return thisWeek
}

/**
 * Format date "dd/mm/yyyy"
 * @param d Date
 * @returns String "dd/mm/yyyy"
 */
export function formatDateDdMmYyyy(d: Date): string
{
    const dd = String(d.getDate()).padStart(2, "0")
    const mm = String(d.getMonth() + 1).padStart(2, "0")
    const yy = String(d.getFullYear())
    return `${dd}/${mm}/${yy}`
}

/**
 * Format date "dd/mm"
 * @param d Date
 * @returns String "dd/mm"
 */
export function formatDateDdMm(d: Date): string
{
    const dd = String(d.getDate()).padStart(2, "0")
    const mm = String(d.getMonth() + 1).padStart(2, "0")
    return `${dd}/${mm}`
}

/**
 * Format time "hh:mm"
 * @param d Date
 * @returns String "hh:mm"
 */
export function formatTimeHhMm(d: Date): string
{
    const hh = String(d.getHours()).padStart(2, "0")
    const mm = String(d.getMinutes()).padStart(2, "0")
    return `${hh}:${mm}`
}
