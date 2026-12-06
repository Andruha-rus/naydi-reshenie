import { handler as netlifyHandler } from "../netlify/functions/search.mjs";

export default async function search(req, res) {
  const result = await netlifyHandler({
    httpMethod: req.method,
    queryStringParameters: req.query || {}
  });

  for (const [name, value] of Object.entries(result.headers || {})) {
    res.setHeader(name, value);
  }
  res.status(result.statusCode || 200).send(result.body || "");
}
