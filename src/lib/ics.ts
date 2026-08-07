/**
 * Parsing ICS + normalisation Edut
 */

export type CoursType = "CM" | "TD" | "TP" | "Projet" | "DS" | "Autre"

export type EdutEvent = {
    id: string
    summary: string
    courseName: string
    coursType: CoursType
    start: Date
    end: Date
    location: string
    teacher: string
    group: string
    room: string
    url: string
}

/**
 * Représente une propriété ICS avec ses paramètres
 * Exemple ==> DTSTART;TZID=Europe/Paris:20251217T080000
 */
type IcsProperty = {
    name: string
    params: Record<string, string>
    value: string
}

/**
 * Représentation minimale d'un VEVENT
 */
type RawVevent = Record<string, IcsProperty>

/**
 * Parse un contenu ICS et renvoie une liste d'events normalisés
 *
 * @param rawIcs Texte ICS brut
 * @param fallbackTimezone Timezone utilisée si le fichier n'en fournit aucune
 * @returns Events triés par date
 */
export function parseAndNormalizeIcs(rawIcs: string, fallbackTimezone = ""): EdutEvent[]
{
    const lines = unfoldIcsLines(rawIcs)
    const timezoneCalendrier = findCalendarTimezone(lines) || fallbackTimezone
    const rawEvents = parseVevents(lines)

    return rawEvents
        .map((event) => normalizeOneEvent(event, timezoneCalendrier))
        .filter((event): event is EdutEvent => Boolean(event))
        .sort((a, b) => a.start.getTime() - b.start.getTime())
}

/**
 * Unfold des lignes ICS
 * - convertit CRLF/CR en LF
 * - concatène les lignes qui commencent par espace ou tab
 *
 * @param raw ICS brut
 * @returns Lignes ICS unfold
 */
function unfoldIcsLines(raw: string): string[]
{
    const normalized = raw.replace(/\r\n/g, "\n").replace(/\r/g, "\n")
    const inputLines = normalized.split("\n")

    const out: string[] = []

    for (const line of inputLines)
    {
        if (!line) continue

        const isContinuation = line.startsWith(" ") || line.startsWith("\t")

        if (isContinuation && out.length > 0)
        {
            out[out.length - 1] += line.slice(1)
            continue
        }

        out.push(line)
    }

    return out
}

/**
 * Cherche le timezone global du calendrier
 *
 * @param lines Lignes ICS unfold
 * @returns Timezone IANA ou chaîne vide
 */
function findCalendarTimezone(lines: string[]): string
{
    for (const line of lines)
    {
        const property = parseIcsPropertyLine(line)

        if (property?.name === "X-WR-TIMEZONE")
        {
            return unescapeIcsText(property.value).trim()
        }
    }

    return ""
}

/**
 * Parse les blocs VEVENT d'un ICS unfold
 *
 * @param lines Lignes ICS unfold
 * @returns Tableau de VEVENT bruts
 */
function parseVevents(lines: string[]): RawVevent[]
{
    const events: RawVevent[] = []
    let current: RawVevent | null = null

    for (const line of lines)
    {
        if (line === "BEGIN:VEVENT")
        {
            current = {}
            continue
        }

        if (line === "END:VEVENT")
        {
            if (current) events.push(current)
            current = null
            continue
        }

        if (!current) continue

        const property = parseIcsPropertyLine(line)
        if (!property) continue

        current[property.name] = property
    }

    return events
}

/**
 * Parse une ligne ICS de type "KEY;PARAM=VALUE:CONTENT"
 * Contrairement à l'ancienne version maintenant Edut garde les params comme TZID
 *
 * @param line Ligne ICS
 * @returns Propriété parsée ou null si invalide
 */
function parseIcsPropertyLine(line: string): IcsProperty | null
{
    const colonIndex = line.indexOf(":")
    if (colonIndex === -1) return null

    const left = line.slice(0, colonIndex)
    const value = line.slice(colonIndex + 1).trim()

    const leftParts = left.split(";")
    const name = (leftParts.shift() || "").trim().toUpperCase()

    if (!name) return null

    const params: Record<string, string> = {}

    for (const rawParam of leftParts)
    {
        const equalIndex = rawParam.indexOf("=")
        if (equalIndex === -1) continue

        const key = rawParam.slice(0, equalIndex).trim().toUpperCase()
        const rawValue = rawParam.slice(equalIndex + 1).trim()
        const paramValue = rawValue.replace(/^"(.*)"$/, "$1")

        if (key) params[key] = paramValue
    }

    return { name, params, value }
}

/**
 * Normalise un VEVENT vers le modèle utilisé par l'UI
 *
 * @param raw VEVENT brut
 * @param timezoneCalendrier Timezone globale du calendrier
 * @returns EdutEvent ou null si la date de début est invalide
 */
function normalizeOneEvent(raw: RawVevent, timezoneCalendrier: string): EdutEvent | null
{
    const summary = unescapeIcsText(raw.SUMMARY?.value || "").trim() || "Sans nom"
    const description = unescapeIcsText(raw.DESCRIPTION?.value || "")
    const location = unescapeIcsText(raw.LOCATION?.value || "")
    const url = unescapeIcsText(raw.URL?.value || "")

    const start = parseIcsDateTime(raw.DTSTART, timezoneCalendrier)
    if (!start) return null

    const parsedEnd = parseIcsDateTime(raw.DTEND, timezoneCalendrier)
    const durationMs = parseIcsDurationMs(raw.DURATION?.value || "")

    // Une heure par défaut vaut mieux qu'un cours invisible de 0px
    const end = parsedEnd || new Date(start.getTime() + (durationMs || 60 * 60 * 1000))

    const extracted = extractFieldsFromDescription(description)

    const courseLine = extracted.course
    const group = extracted.group
    const teacherFromDesc = extracted.teacher
    const roomFromDesc = extracted.room

    const teacherFromSummary = inferTeacherFromSummary(summary)
    const teacher = teacherFromDesc || teacherFromSummary

    const courseName = inferCourseName(summary, courseLine)
    const coursType = inferCoursType(summary, courseLine)

    const room = roomFromDesc || inferRoomFromLocation(location)
    const finalLocation = location || room

    const uid = raw.UID ? unescapeIcsText(raw.UID.value) : ""
    const id = uid || buildStableId(summary, start)

    return {
        id,
        summary,
        courseName,
        coursType,
        start,
        end,
        location: finalLocation,
        teacher,
        group,
        room,
        url,
    }
}

/**
 * Unescape le subset texte ICS utile à Edut
 *
 * @param input Texte brut
 * @returns Texte unescaped
 */
function unescapeIcsText(input: string): string
{
    if (!input) return ""

    return input
        .replace(/\\n/gi, "\n")
        .replace(/\\\\/g, "\\")
        .replace(/\\,/g, ",")
        .replace(/\\;/g, ";")
}

/**
 * Extrait les métadonnées courantes depuis DESCRIPTION
 *
 * @param description DESCRIPTION de l'event
 * @returns Métadonnées trouvées
 */
function extractFieldsFromDescription(description: string):
    {
        course: string
        group: string
        teacher: string
        room: string
    }
{
    const out = {
        course: "",
        group: "",
        teacher: "",
        room: "",
    }

    if (!description) return out

    const lines = description
        .split("\n")
        .map((line) => line.trim())
        .filter(Boolean)

    for (const line of lines)
    {
        const separatorIndex = findMetadataSeparator(line)
        if (separatorIndex === -1) continue

        const rawLabel = line.slice(0, separatorIndex).trim()
        const value = line.slice(separatorIndex + 1).trim()
        const labelKey = normalizeLabelKey(rawLabel)

        if (isOneOf(labelKey, ["cours", "course", "subject", "module", "matiere"]))
        {
            out.course = value
            continue
        }

        if (isOneOf(labelKey, ["groupe", "group", "class", "section"]))
        {
            out.group = value
            continue
        }

        if (
            labelKey.startsWith("enseignant") ||
            isOneOf(labelKey, ["teacher", "professor", "lecturer", "prof"])
        )
        {
            out.teacher = value
            continue
        }

        if (isOneOf(labelKey, ["salle", "room", "classroom"]))
        {
            out.room = value
        }
    }

    return out
}

/**
 * Permet de trouver le séparateur d'une ligne de metadata
 * ":" est prioritaire & "=" sert de fallback pour certains exports
 *
 * @param line Ligne DESCRIPTION
 * @returns Index du séparateur ou -1
 */
function findMetadataSeparator(line: string): number
{
    const colonIndex = line.indexOf(":")
    if (colonIndex !== -1) return colonIndex

    return line.indexOf("=")
}

/**
 * Normalise un label pour comparaison
 *
 * @param label Label brut
 * @returns Label sans accents ni caractères spéciaux
 */
function normalizeLabelKey(label: string): string
{
    return label
        .normalize("NFKD")
        .replace(/[\u0300-\u036f]/g, "")
        .replace(/[^a-zA-Z]/g, "")
        .toLowerCase()
}

/**
 * Check simple d'appartenance à une liste
 *
 * @param value Valeur à vérifier
 * @param acceptedValues Valeurs acceptées
 * @returns true si présent
 */
function isOneOf(value: string, acceptedValues: string[]): boolean
{
    return acceptedValues.includes(value)
}

/**
 * Parse une date ICS
 * Priorité timezone :
 * - suffixe Z => UTC
 * - param TZID => timezone de l'event
 * - X-WR-TIMEZONE / fallback config
 * - timezone locale du navigateur en dernier recours
 *
 * @param property Propriété DTSTART/DTEND
 * @param fallbackTimezone Timezone du calendrier
 * @returns Date ou null
 */
function parseIcsDateTime(property: IcsProperty | undefined, fallbackTimezone: string): Date | null
{
    if (!property?.value) return null

    const clean = property.value.trim()

    const dateOnlyMatch = /^(\d{4})(\d{2})(\d{2})$/.exec(clean)

    if (dateOnlyMatch)
    {
        return new Date(
            toInt(dateOnlyMatch[1]),
            toInt(dateOnlyMatch[2]) - 1,
            toInt(dateOnlyMatch[3]),
            0,
            0,
            0,
        )
    }

    const isUtc = clean.endsWith("Z")
    const rawDateTime = isUtc ? clean.slice(0, -1) : clean

    const match = /^(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})?$/.exec(rawDateTime)
    if (!match) return null

    const year = toInt(match[1])
    const month = toInt(match[2])
    const day = toInt(match[3])
    const hour = toInt(match[4])
    const minute = toInt(match[5])
    const second = match[6] ? toInt(match[6]) : 0

    if (isUtc)
    {
        return new Date(Date.UTC(year, month - 1, day, hour, minute, second))
    }

    const timezone = property.params.TZID || fallbackTimezone

    if (timezone)
    {
        const zonedDate = createDateInTimezone(year, month, day, hour, minute, second, timezone)
        if (zonedDate) return zonedDate
    }

    return new Date(year, month - 1, day, hour, minute, second)
}

/**
 * Convertit une date "murale" d'un timezone IANA vers un instant JavaScript
 * Intl fait le sale boulot DST; autant lui laisser cette joie......................................
 *
 * @param year Année
 * @param month Mois 1 -> 12
 * @param day Jour
 * @param hour Heure
 * @param minute Minute
 * @param second Seconde
 * @param timezone Timezone IANA
 * @returns Date ou null si timezone inconnue
 */
function createDateInTimezone(
    year: number,
    month: number,
    day: number,
    hour: number,
    minute: number,
    second: number,
    timezone: string,
): Date | null
{
    try
    {
        const utcGuess = Date.UTC(year, month - 1, day, hour, minute, second)
        const firstGuess = new Date(utcGuess)

        const firstOffset = getTimezoneOffsetMs(firstGuess, timezone)
        const corrected = new Date(utcGuess - firstOffset)

        const secondOffset = getTimezoneOffsetMs(corrected, timezone)

        return new Date(utcGuess - secondOffset)
    } catch
    {
        return null
    }
}

/**
 * Calcule l'offset d'un timezone pour un instant donné
 *
 * @param date Instant de référence
 * @param timezone Timezone IANA
 * @returns Offset en millisecondes
 */
function getTimezoneOffsetMs(date: Date, timezone: string): number
{
    const formatter = new Intl.DateTimeFormat("en-GB", {
        timeZone: timezone,
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
        hourCycle: "h23",
    })

    const parts = formatter.formatToParts(date)
    const values: Record<string, number> = {}

    for (const part of parts)
    {
        if (part.type === "literal") continue
        values[part.type] = toInt(part.value)
    }

    const asUtc = Date.UTC(
        values.year,
        values.month - 1,
        values.day,
        values.hour,
        values.minute,
        values.second,
    )

    return asUtc - date.getTime()
}

/**
 * Parse une durée ICS simple ISO 8601
 * Exemple : PT1H30M
 *
 * @param value Valeur DURATION
 * @returns Durée en millisecondes ou 0
 */
function parseIcsDurationMs(value: string): number
{
    if (!value) return 0

    const match = /^P(?:(\d+)D)?(?:T(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?)?$/.exec(value.trim())
    if (!match) return 0

    const days = toInt(match[1] || "0")
    const hours = toInt(match[2] || "0")
    const minutes = toInt(match[3] || "0")
    const seconds = toInt(match[4] || "0")

    return (((days * 24 + hours) * 60 + minutes) * 60 + seconds) * 1000
}

/**
 * Parse int safe
 *
 * @param value String numérique
 * @returns Nombre entier & 0 si invalide
 */
function toInt(value: string): number
{
    const parsed = Number.parseInt(value, 10)
    return Number.isFinite(parsed) ? parsed : 0
}

/**
 * Déduit le type de cours depuis SUMMARY + course line
 *
 * @param summary SUMMARY
 * @param courseLine Nom de cours extrait
 * @returns Type de cours
 */
function inferCoursType(summary: string, courseLine: string): CoursType
{
    const haystack = `${summary} ${courseLine}`

    if (hasWord(haystack, "CM") || hasWord(haystack, "Lecture")) return "CM"
    if (hasWord(haystack, "TD") || hasWord(haystack, "Tutorial")) return "TD"
    if (hasWord(haystack, "TP") || hasWord(haystack, "Lab") || hasWord(haystack, "Laboratory")) return "TP"
    if (hasWord(haystack, "Projet") || hasWord(haystack, "Project")) return "Projet"
    if (hasWord(haystack, "DS") || hasWord(haystack, "Exam")) return "DS"

    return "Autre"
}

/**
 * Vérifie la présence d'un mot complet
 *
 * @param haystack Texte
 * @param word Mot
 * @returns true si présent
 */
function hasWord(haystack: string, word: string): boolean
{
    const escapedWord = escapeRegExp(word)
    const regex = new RegExp(`(^|\\s)${escapedWord}(?=\\s|$)`, "i")

    return regex.test(haystack)
}

/**
 * Escape regex
 *
 * @param value Texte brut
 * @returns Texte escaped
 */
function escapeRegExp(value: string): string
{
    return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")
}

/**
 * Déduit un nom de cours
 *
 * @param summary SUMMARY
 * @param courseLine Course metadata
 * @returns Nom de cours
 */
function inferCourseName(summary: string, courseLine: string): string
{
    const fromDescription = normalizeCourseNameFromLine(courseLine)
    if (fromDescription) return fromDescription

    const beforeTeacher = summary.split(" - ")[0].trim()
    const cleaned = stripTypeSuffix(beforeTeacher)

    return cleaned || beforeTeacher || "Sans nom"
}

/**
 * Normalise un nom de cours extrait de DESCRIPTION
 *
 * @param courseLine Valeur brute
 * @returns Nom nettoyé
 */
function normalizeCourseNameFromLine(courseLine: string): string
{
    const raw = courseLine.trim()
    if (!raw) return ""

    return stripTypeSuffix(raw)
}

/**
 * Supprime les suffixes de type connus du nom du cours
 *
 * @param value Nom brut
 * @returns Nom nettoyé
 */
function stripTypeSuffix(value: string): string
{
    return value
        .replace(/\s+(CM|TD|TP|Projet|Project|DS|Lecture|Tutorial|Lab|Laboratory|Exam)\b/gi, "")
        .replace(/\s{2,}/g, " ")
        .trim()
}

/**
 * Déduit le prof depuis un SUMMARY de forme "Cours - Prof"
 * C'est un fallback pas une vérité universelle
 *
 * @param summary SUMMARY
 * @returns Prof ou chaîne vide
 */
function inferTeacherFromSummary(summary: string): string
{
    const parts = summary
        .split(" - ")
        .map((part) => part.trim())
        .filter(Boolean)

    if (parts.length < 2) return ""

    return parts[parts.length - 1]
}

/**
 * Déduit la salle depuis LOCATION
 *
 * @param location LOCATION
 * @returns Salle
 */
function inferRoomFromLocation(location: string): string
{
    return location.trim()
}

/**
 * Construit un id stable si UID est absent
 *
 * @param summary SUMMARY
 * @param start Date de début
 * @returns Identifiant stable
 */
function buildStableId(summary: string, start: Date): string
{
    const base = `${summary}|${start.getTime()}`
    return "evt_" + simpleHash(base).toString(16)
}

/**
 * Hash simple DETERMINISTE
 *
 * @param value Texte
 * @returns Nombre positif
 */
function simpleHash(value: string): number
{
    let hash = 0

    for (let i = 0; i < value.length; i++)
    {
        hash = (hash << 5) - hash + value.charCodeAt(i)
        hash |= 0
    }

    return Math.abs(hash)
}