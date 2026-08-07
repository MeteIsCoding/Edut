import { renderToStream, type RenderToStreamOptions } from "@builder.io/qwik/server"
import Root from "./root"

/**
 * Entry SSR
 */
export default function (opts: RenderToStreamOptions)
{
    return renderToStream(<Root />, {
        ...opts,
        containerAttributes: {
            lang: "fr",
            ...opts.containerAttributes,
        },
        serverData: {
            ...opts.serverData,
        },
    })
}
