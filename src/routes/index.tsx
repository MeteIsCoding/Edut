import { component$, useVisibleTask$ } from "@builder.io/qwik"
import type { DocumentHead } from "@builder.io/qwik-city"
import { EdutApp } from "~/components/edut/EdutApp"

/**
 * Route home ==> l'app Edut
 */
export default component$(() =>
{
    return <EdutApp />
})

/**
 * Head SEO minimal
 */
export const head: DocumentHead = {
    title: "Edut",
    meta: [{ name: "description", content: "Emploi du temps" }],
}

/**
 * !!!!! Important !!!!! ==> on garde le site statique ==> SSG / prerender
 */
export const prerender = true