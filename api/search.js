const clean = (value) => String(value ?? "").replace(/[<>]/g, "").trim();
const first = (...values) => values.find((value) => value !== undefined && value !== null && String(value).trim() !== "");
const json = (body, status = 200) => ({ body, status });

async function searchVK(q) {
  const token = process.env.VK_ACCESS_TOKEN;
  if (!token) return [];
  const params = new URLSearchParams({ q, count: "20", sort: "2", adult: "0", extended: "1", access_token: token, v: "5.199" });
  const response = await fetch("https://api.vk.com/method/video.search?" + params);
  if (!response.ok) throw new Error("VK API HTTP " + response.status);
  const payload = await response.json();
  if (payload.error) throw new Error(payload.error.error_msg || "VK API error");
  const data = payload.response || {};
  return (data.items || []).map((item) => {
    const images = item.image || [];
    const ownerId = Number(item.owner_id || 0);
    const profile = (data.profiles || []).find((p) => p.id === ownerId);
    const group = (data.groups || []).find((g) => g.id === Math.abs(ownerId));
    return {
      source: "VK Видео", priority: 0,
      title: clean(item.title) || "Видео без названия",
      author: clean(group?.name || [profile?.first_name, profile?.last_name].filter(Boolean).join(" ")) || "VK Видео",
      thumbnail: images.length ? images[images.length - 1].url || "" : "",
      publishedAt: item.date ? new Date(item.date * 1000).toISOString().slice(0, 10) : "",
      url: "https://vk.com/video" + ownerId + "_" + item.id,
    };
  });
}
async function searchRutube(q) {
  const attempts = [
    { params: { query: q, page: "1", limit: "20" }, label: "limit=20" },
    { params: { query: q, page: "1" }, label: "without-limit" },
  ];
  const headers = {
    accept: "application/json, text/plain, */*",
    "accept-language": "ru-RU,ru;q=0.9,en-US;q=0.8,en;q=0.7",
    "user-agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
    referer: "https://rutube.ru/",
    origin: "https://rutube.ru",
  };
  const diagnostics = [];
  let payload = null;
  let items = [];
  let responseStatus = 0;
  for (const attempt of attempts) {
    const params = new URLSearchParams(attempt.params);
    const response = await fetch("https://rutube.ru/api/search/video/?" + params, { headers });
    responseStatus = response.status;
    if (!response.ok) {
      diagnostics.push({ attempt: attempt.label, httpStatus: response.status, error: "HTTP " + response.status });
      continue;
    }
    payload = await response.json();
    const candidates = [
      payload?.results,
      payload?.data?.results,
      payload?.data?.items,
      payload?.items,
      payload?.data,
      Array.isArray(payload) ? payload : null,
    ].filter(Array.isArray);
    items = candidates.find((list) => list.length > 0) || candidates[0] || [];
    diagnostics.push({
      attempt: attempt.label,
      httpStatus: response.status,
      count: Number(payload?.count || 0),
      rawCount: items.length,
    });
    if (items.length) break;
  }
  const normalized = items.map((entry) => {
    const item = entry?.object || (typeof entry?.video === "object" ? entry.video : entry);
    const id = first(item?.id, item?.video_id, item?.videoId, entry?.id, entry?.video?.id, entry?.object?.id);
    if (!id) return null;
    const thumbnail = first(item.thumbnail_url, item.thumbnail, item.picture, item.preview_url, item.image_url, item.cover, item.thumbnails?.[0]?.url, item.thumbnail?.url, item.images?.[0]?.url, "");
    const published = first(item.publication_ts, item.created_ts, item.created_at, item.published_at);
    const date = published ? Date.parse(published) : NaN;
    return {
      source: "RUTUBE", priority: 1,
      title: clean(first(item.title, item.name, entry.title)) || "Видео без названия",
      author: clean(first(item.author?.name, item.author?.title, item.channel?.name, item.channel?.title, item.author_name, item.owner?.name, "RUTUBE")),
      thumbnail: typeof thumbnail === "string" ? thumbnail : first(thumbnail?.url, ""),
      publishedAt: Number.isFinite(date) ? new Date(date).toISOString().slice(0, 10) : "",
      url: "https://rutube.ru/video/" + encodeURIComponent(String(id)) + "/",
      embedUrl: "https://rutube.ru/play/embed/" + encodeURIComponent(String(id)) + "/",
    };
  }).filter(Boolean);
  normalized.diagnostics = {
    httpStatus: responseStatus,
    payloadKeys: payload && typeof payload === "object" && !Array.isArray(payload) ? Object.keys(payload).slice(0, 20) : [],
    rawCount: items.length,
    parsedCount: normalized.length,
    sampleItemKeys: items[0] && typeof items[0] === "object" ? Object.keys(items[0]).slice(0, 20) : [],
    attempts: diagnostics,
  };
  return normalized;
}
async function searchYouTube(q) {
  const key = process.env.YOUTUBE_API_KEY;
  if (!key) return [];
  const params = new URLSearchParams({ part: "snippet", type: "video", maxResults: "10", q, key, safeSearch: "strict", videoDuration: "short", order: "relevance" });
  const response = await fetch("https://www.googleapis.com/youtube/v3/search?" + params);
  if (!response.ok) throw new Error("YouTube API HTTP " + response.status);
  const payload = await response.json();
  if (payload.error) throw new Error(payload.error.message || "YouTube API error");
  return (payload.items || []).map((item) => ({
    source: "YouTube", priority: 2,
    title: clean(item.snippet?.title) || "Видео без названия",
    author: clean(item.snippet?.channelTitle) || "YouTube",
    thumbnail: item.snippet?.thumbnails?.medium?.url || item.snippet?.thumbnails?.default?.url || "",
    publishedAt: item.snippet?.publishedAt ? item.snippet.publishedAt.slice(0, 10) : "",
    url: "https://www.youtube.com/watch?v=" + encodeURIComponent(item.id?.videoId || ""),
  }));
}

async function run(request) {
    if (request.method === "OPTIONS") return json(null, 204);
    if (request.method !== "GET") return json({ results: [], message: "Метод не поддерживается." }, 405);
    const q = clean(new URL(request.url).searchParams.get("q"));
    if (q.length < 3 || q.length > 160) return json({ results: [], configuredSources: [], message: "Введите запрос длиной от 3 до 160 символов." }, 400);
    const configuredSources = ["RUTUBE"];
    if (process.env.VK_ACCESS_TOKEN) configuredSources.unshift("VK Видео");
    if (process.env.YOUTUBE_API_KEY) configuredSources.push("YouTube");
    const jobs = await Promise.allSettled([searchVK(q), searchRutube(q), searchYouTube(q)]);
    const names = ["VK Видео", "RUTUBE", "YouTube"];
    const results = jobs.flatMap((job) => job.status === "fulfilled" ? job.value : []);
    const failedSources = jobs.flatMap((job, index) => job.status === "rejected" ? [names[index]] : []);
    results.sort((a, b) => a.priority - b.priority || (Date.parse(b.publishedAt || "") || 0) - (Date.parse(a.publishedAt || "") || 0));
    return json({
      results: results.slice(0, 30), configuredSources, failedSources,
      sourceDiagnostics: {
        rutube: jobs[1].status === "fulfilled" ? jobs[1].value.diagnostics : { error: String(jobs[1].reason?.message || jobs[1].reason) },
      },
      missingSources: [!process.env.VK_ACCESS_TOKEN ? "VK Видео (нужен VK_ACCESS_TOKEN на сервере)" : null, !process.env.YOUTUBE_API_KEY ? "YouTube (необязательно)" : null].filter(Boolean),
      message: results.length ? "" : !process.env.VK_ACCESS_TOKEN ? "RUTUBE не вернул видео. Для полноценного поиска VK добавьте VK_ACCESS_TOKEN в переменные окружения Vercel." : "Источники не вернули видео. Попробуйте изменить запрос.",
      partialFailure: failedSources.length > 0,
    });
}

export default async function handler(req, res) {
  try {
    const host = req.headers.host || "localhost";
    const result = await run({ method: req.method, url: new URL(req.url, "https://" + host).toString() });
    res.setHeader("Cache-Control", "public, max-age=30, stale-while-revalidate=60");
    res.setHeader("Access-Control-Allow-Origin", "*");
    return res.status(result.status).json(result.body);
  } catch (error) {
    return res.status(500).json({ results: [], message: "Ошибка сервера поиска.", error: String(error?.message || error) });
  }
}
