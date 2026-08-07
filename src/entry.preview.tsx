import { createQwikCity } from "@builder.io/qwik-city/middleware/node"
import qwikCityPlan from "@qwik-city-plan"
import render from "./entry.ssr"

/**
 * Entry PREVIEW :
 * Sert l'app buildée en mode "preview" ==> SSR runtime & utile pour tester le build prod localement
 */
export default createQwikCity({ render, qwikCityPlan })
