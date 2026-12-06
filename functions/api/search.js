import { handler } from "../../netlify/functions/search.mjs";

export async function onRequest({ request }) {
  const url = new URL(request.url);
  const event = {
    httpMethod: request.method,
    queryStringParameters: Object.fromEntries(url.searchParams.entries()),
    headers: Object.fromEntries(request.headers.entries()),
  };
  const result = await handler(event);
  return new Response(result.body || "{}", {
    status: result.statusCode || 200,
    headers: result.headers || { "content-type": "application/json; charset=utf-8" },
  });
}
