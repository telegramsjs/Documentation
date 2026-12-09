import type { APIRoute } from "astro";
import { HATS } from "../../seasons/hats";

export const getStaticPaths = () => Object.keys(HATS).map((id) => ({ params: { id } }));

export const GET: APIRoute = ({ params }) => new Response(HATS[params.id!], { headers: { "Content-Type": "image/svg+xml" } });
