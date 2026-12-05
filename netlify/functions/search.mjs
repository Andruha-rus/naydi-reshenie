const json = (statusCode, body) => ({
  statusCode,
  headers: {
    "content-type": "application/json; charset=utf-8",
    "cache-control": "public, max-age=60",
    "access-control-allow-origin": "*"
  },
  body: JSON.stringify(body)
});

const clean = (value) => String(value ?? "").replace(/[\u0000-\u001f]/g, " ").trim();

async function searchVk(q) {
  const token = process.env.VK_ACCESS_TOKEN;
  if (!token) return [];
  const params = new URLSearchParams({
    q, count: "20", sort: "2", adult: "0", extended: "1",
    access_token: token, v: "5.199"
  });
  const response = await fetch(`https://api.vk.com/method/video.search?${params}`);
  if (!response.ok) throw new Error("VK API request failed");
  const payload = await response.json();
  if (payload.error) throw new Error(payload.error.error_msg || "VK API error");
  const items = payload.response?.items || [];
  return items.map((item) => {
    const images = item.image || [];
    const image = images.length ? images[images.length - 1].url : "";
    const owner = item.owner_id < 0
      ? (payload.response?.groups || []).find((g) => g.id === Math.abs(item.owner_id))?.name
      : (payload.response?.profiles || []).find((p) => p.id === item.owner_id)?.first_name;
    return {
      source: "VK Видео",
      title: clean(item.title) || "Видео без названия",
      author: clean(owner) || "VK",
      thumbnail: image,
      publishedAt: item.date ? new Date(item.date * 1000).toISOString().slice(0, 10) : "",
      url: `https://vk.com/video${item.owner_id}_${item.id}`
    };
  });
}

async function searchYoutube(q) {
  const key = process.env.YOUTUBE_API_KEY;
  if (!key) return [];
  const params = new URLSearchParams({
    part: "snippet", type: "video", maxResults: "20", q, key,
    safeSearch: "strict", videoDuration: "short", order: "relevance"
  });
  const response = await fetch(`https://www.googleapis.com/youtube/v3/search?${params}`);
  if (!response.ok) throw new Error("YouTube API request failed");
  const payload = await response.json();
  if (payload.error) throw new Error(payload.error.message || "YouTube API error");
  return (payload.items || []).map((item) => ({
    source: "YouTube",
    title: clean(item.snippet?.title) || "Видео без названия",
    author: clean(item.snippet?.channelTitle) || "YouTube",
    thumbnail: item.snippet?.thumbnails?.medium?.url || item.snippet?.thumbnails?.default?.url || "",
    publishedAt: item.snippet?.publishedAt ? item.snippet.publishedAt.slice(0, 10) : "",
    url: `https://www.youtube.com/watch?v=${encodeURIComponent(item.id.videoId)}`
  }));
}

export const handler = async (event) => {
  if (event.httpMethod !== "GET") return json(405, { results: [], message: "Метод не поддерживается." });
  const q = clean(event.queryStringParameters?.q);
  if (q.length < 3 || q.length > 180) {
    return json(400, { results: [], configuredSources: [], message: "Введите запрос длиной от 3 до 180 символов." });
  }

  const configuredSources = [];
  if (process.env.VK_ACCESS_TOKEN) configuredSources.push("VK Видео");
  if (process.env.YOUTUBE_API_KEY) configuredSources.push("YouTube");

  const tasks = await Promise.allSettled([searchVk(q), searchYoutube(q)]);
  const results = tasks.flatMap((task) => task.status === "fulfilled" ? task.value : []);
  const errors = tasks.filter((task) => task.status === "rejected").length;
  results.sort((a, b) => (Date.parse(b.publishedAt || "") || 0) - (Date.parse(a.publishedAt || "") || 0));

  return json(200, {
    results: results.slice(0, 30),
    configuredSources,
    message: configuredSources.length
      ? (results.length ? "" : "Источники подключены, но по запросу пока нет результатов.")
      : "Добавьте VK_ACCESS_TOKEN и/или YOUTUBE_API_KEY в переменные окружения Netlify.",
    partialFailure: errors > 0
  });
};
