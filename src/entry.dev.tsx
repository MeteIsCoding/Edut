import { render, type RenderOptions } from "@builder.io/qwik"
import Root from "./root"

/**
 * Entry DEV :
 * - client-side only
 */
export default function (opts: RenderOptions)
{
    return render(document, <Root />, opts)
}
