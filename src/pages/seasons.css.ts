import type { APIRoute } from "astro";
import { paletteCss } from "../seasons/modes";

export const GET: APIRoute = () => new Response(paletteCss(), { headers: { "Content-Type": "text/css" } });
