import { component$, isDev } from "@builder.io/qwik"
import { QwikCityProvider, RouterOutlet } from "@builder.io/qwik-city"
import { RouterHead } from "./components/router-head/router-head"

import "./global.css"

/**
 * Root app Qwik
 * - <QwikCityProvider> contient <head> + <body>
 * - On ne supprime pas ces tags ==> Qwik City en dépend
 */
export default component$(() =>
{
    return (
        <QwikCityProvider>
            <head>
                <meta charSet="utf-8" />

                {!isDev && <link rel="manifest" href={`${import.meta.env.BASE_URL}manifest.json`} />}

                <RouterHead />
            </head>

            <body lang="fr">
                <RouterOutlet />
            </body>
        </QwikCityProvider>
    )
})
