const json = (statusCode, body) => ({
  statusCode,
  headers: {
    "content-type": "application/json; charset=utf-8",
    "cache-control": "public, max-age=60",
    "access-control-allow-origin": "*"
  },
  body: JSON.stringify(body)
});

const clean = (value) => String(value ?? "").replace(/[\\u0000-\\u001f]/g, " ").trim();
const first = (...values) => values.find((value) => value !== undefined && value !== null && String(value).trim() !== "");

async function searchVk(q) {
  const token = process.env.VK_ACCESS_TOKEN;
  if (!token) return [];
  const params = new URLSearchParams({
    q, count: "20", sort: "2", adult: "0", extended: "1",
    access_token: token, v: "5.199"
  });
  const response = await fetch(`https://api.vk.com/method/video.search?${params}`);
  if (!response.ok) throw new Error(`VK API HTTP ${response.status}`);
  const payload = await response.json();
  if (payload.error) throw new Error(payload.error.error_msg || "VK API error");
  return (payload.response?.items || []).map((item) => {
    const images = item.image || [];
    const image = images.length ? images[images.length - 1].url : "";
    const owner = item.owner_id < 0
      ? (payload.response?.groups || []).find((g) => g.id === Math.abs(item.owner_id))?.name
      : (payload.response?.profiles || []).find((p) => p.id === item.owner_id)?.first_name;
    return {
      source: "VK Видео",
      priority: 1,
      title: clean(item.title) || "Видео без названия",
      author: clean(owner) || "VK",
      thumbnail: image,
      publishedAt: item.date ? new Date(item.date * 1000).toISOString().slice(0, 10) : "",
      url: `https://vk.com/video${item.owner_id}_${item.id}`
    };
  });
}

// RUTUBE's public website search endpoint currently works without an API key.
// It is an undocumented interface, so failures are isolated from VK search.
async function searchRutube(q) {
  const params = new URLSearchParams({ query: q, page: "1", limit: "20" });
  const response = await fetch(`https://rutube.ru/api/search/video/?${params}`, {
    headers: {
      "accept": "application/json, text/plain, */*",
      "user-agent": "Mozilla/5.0 (compatible; NaidiReshenie/1.0)",
      "referer": "https://rutube.ru/"
    }
  });
  if (!response.ok) throw new Error(`RUTUBE search HTTP ${response.status}`);
  const payload = await response.json();
  const items = Array.isArray(payload.results) ? payload.results : Array.isArray(payload.data) ? payload.data : [];
  return items.map((entry) => {
    const item = entry.object || entry.video || entry;
    const id = first(item.id, item.video_id, item.videoId, entry.id);
    if (!id) return null;
    const author = first(
      item.author?.name, item.author?.title, item.author?.username,
      item.channel?.name, item.channel?.title, item.author_name,
      item.owner?.name, "RUTUBE"
    );
    const thumbnail = first(
      item.thumbnail_url, item.thumbnail, item.picture, item.preview_url,
      item.image_url, item.cover, item.thumbnails?.[0]?.url,
      item.thumbnail?.url, item.images?.[0]?.url
    );
    const published = first(item.publication_ts, item.created_ts, item.created_at, item.published_at);
    let publishedAt = "";
    if (published) {
      const parsed = Date.parse(published);
      if (Number.isFinite(parsed)) publishedAt = new Date(parsed).toISOString().slice(0, 10);
    }
    return {
      source: "RUTUBE",
      priority: 2,
      title: clean(first(item.title, item.name, entry.title)) || "Видео без названия",
      author: clean(author),
      thumbnail: typeof thumbnail === "string" ? thumbnail : first(thumbnail?.url, ""),
      publishedAt,
      url: `https://rutube.ru/video/${encodeURIComponent(String(id))}/`,
      embedUrl: `https://rutube.ru/play/embed/${encodeURIComponent(String(id))}/`
    };
  }).filter(Boolean);
}

async function searchYoutube(q) {
  const key = process.env.YOUTUBE_API_KEY;
  if (!key) return [];
  const params = new URLSearchParams({
    part: "snippet", type: "video", maxResults: "10", q, key,
    safeSearch: "strict", videoDuration: "short", order: "relevance"
  });
  const response = await fetch(`https://www.googleapis.com/youtube/v3/search?${params}`);
  if (!response.ok) throw new Error(`YouTube API HTTP ${response.status}`);
  const payload = await response.json();
  if (payload.error) throw new Error(payload.error.message || "YouTube API error");
  return (payload.items || []).map((item) => ({
    source: "YouTube",
    priority: 3,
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

  const configuredSources = ["RUTUBE"];
  if (process.env.VK_ACCESS_TOKEN) configuredSources.unshift("VK Видео");
  if (process.env.YOUTUBE_API_KEY) configuredSources.push("YouTube");

  const tasks = await Promise.allSettled([
    searchVk(q),
    searchRutube(q),
    searchYoutube(q)
  ]);
  const results = tasks.flatMap((task) => task.status === "fulfilled" ? task.value : []);
  const failedSources = tasks.flatMap((task, index) => task.status === "rejected" ? [["VK Видео", "RUTUBE", "YouTube"][index]] : []);
  results.sort((a, b) => (a.priority - b.priority) || ((Date.parse(b.publishedAt || "") || 0) - (Date.parse(a.publishedAt || "") || 0)));

  const primaryReady = results.some((item) => item.source === "VK Видео" || item.source === "RUTUBE");
  return json(200, {
    results: results.slice(0, 40),
    configuredSources,
    missingSources: [!process.env.VK_ACCESS_TOKEN ? "VK Видео (нужен VK_ACCESS_TOKEN)" : null, !process.env.YOUTUBE_API_KEY ? "YouTube (необязательно)" : null].filter(Boolean),
    failedSources,
    message: results.length
      ? (!process.env.VK_ACCESS_TOKEN ? "RUTUBE работает. Для поиска VK Видео нужно добавить VK_ACCESS_TOKEN на сервере." : "")
      : (!process.env.VK_ACCESS_TOKEN
        ? "RUTUBE не вернул видео. Поиск VK Видео пока не включён: требуется VK_ACCESS_TOKEN."
        : "Поиск не вернул видео. Попробуйте изменить запрос или открыть поиск на площадке."),
    partialFailure: failedSources.length > 0,
    primarySourcesAvailable: primaryReady
  });
};
