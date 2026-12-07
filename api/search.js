const clean = (value) => String(value ?? "").replace(/[<>]/g, "").trim();
const first = (...values) => values.find((value) => value !== undefined && value !== null && String(value).trim() !== "");
const json = (body, status = 200) => ({ body, status });

function decodeXml(value = "") {
  return String(value).replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
    .replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'")
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)));
}
function stripHtml(value = "") {
  return decodeXml(value).replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim();
}
function xmlTag(block, tag) {
  const match = block.match(new RegExp("<" + tag + "(?:\\s[^>]*)?>([\\s\\S]*?)</" + tag + ">", "i"));
  return match ? stripHtml(match[1]) : "";
}
async function searchIndexedVideos(q, provider) {
  const configs = {
    vk: { source: "VK Клипы", domains: ["vk.com/clip", "vkvideo.ru/clip"], query: "(site:vk.com/clip OR site:vkvideo.ru/clip)" },
    rutube: { source: "RUTUBE", domains: ["rutube.ru/video/", "rutube.ru/shorts/"], query: "(site:rutube.ru/video OR site:rutube.ru/shorts)" },
    instagram: { source: "Instagram Reels", domains: ["instagram.com/reel/"], query: "site:instagram.com/reel/" },
    youtube: { source: "YouTube Shorts", domains: ["youtube.com/shorts/"], query: "site:youtube.com/shorts/" },
    dzen: { source: "Дзен", domains: ["dzen.ru/video/watch/", "dzen.ru/shorts/"], query: "(site:dzen.ru/video/watch OR site:dzen.ru/shorts)" },
    ok: { source: "OK Видео", domains: ["ok.ru/video/", "ok.ru/videoembed/"], query: "(site:ok.ru/video OR site:ok.ru/videoembed)" },
    yappy: { source: "Yappy", domains: ["yappy.media/"], query: "site:yappy.media" },
    tiktok: { source: "TikTok", domains: ["tiktok.com/"], query: "site:tiktok.com/" },
    likee: { source: "Likee", domains: ["likee.video/", "likee.com/"], query: "(site:likee.video OR site:likee.com)" },
    snapchat: { source: "Snapchat Spotlight", domains: ["snapchat.com/spotlight/"], query: "site:snapchat.com/spotlight/" },
    kwai: { source: "Kwai", domains: ["kwai.com/"], query: "site:kwai.com/" },
    triller: { source: "Triller", domains: ["triller.co/"], query: "site:triller.co/" },
  };
  const config = configs[provider];
  const searchQuery = config.query + " " + q;
  const output = [];
  const addResult = (title, rawUrl, description = "", pubDate = "") => {
    if (!title || !rawUrl) return;
    let url = rawUrl;
    try {
      const parsed = new URL(rawUrl, "https://html.duckduckgo.com");
      if (parsed.hostname.endsWith("duckduckgo.com") && parsed.searchParams.has("uddg")) {
        url = parsed.searchParams.get("uddg");
      } else if (parsed.hostname.includes("yandex.")) {
        const target = ["url", "target", "r", "u"].map(key => parsed.searchParams.get(key)).find(value => value && /^https?:\/\//i.test(value));
        url = target || parsed.href;
      } else {
        url = parsed.href;
      }
    } catch { return; }
    if (!/^https?:\/\//i.test(url) || !config.domains.some(domain => url.includes(domain))) return;
    if (provider === "instagram" && !/instagram\.com\/reel\//i.test(url)) return;
    if (provider === "tiktok" && !/tiktok\.com\/@[^/]+\/video\//i.test(url)) return;
    if (provider === "snapchat" && !/snapchat\.com\/spotlight\//i.test(url)) return;
    const canonical = url.split("?")[0];
    if (output.some(item => item.url === canonical)) return;
    const date = pubDate ? Date.parse(pubDate) : NaN;
    const durationMatch = (description + " " + title).match(/(?:длительность|duration)\s*:?\s*(\d{1,2}):(\d{2})(?::(\d{2}))?/i);
    const duration = durationMatch ? (durationMatch[3] ? Number(durationMatch[1]) * 3600 + Number(durationMatch[2]) * 60 + Number(durationMatch[3]) : Number(durationMatch[1]) * 60 + Number(durationMatch[2])) : 0;
    if (provider === "rutube" && duration > 180) return;

    output.push({
      source: config.source,
      priority: provider === "vk" ? 0 : provider === "rutube" ? 1 : provider === "dzen" ? 2 : provider === "ok" ? 3 : provider === "yappy" ? 4 : provider === "tiktok" ? 5 : provider === "likee" ? 6 : provider === "snapchat" ? 7 : provider === "kwai" ? 8 : provider === "triller" ? 9 : provider === "youtube" ? 10 : 11,
      title: clean(title) || "Видео без названия",
      author: config.source,
      thumbnail: "",
      publishedAt: Number.isFinite(date) ? new Date(date).toISOString().slice(0, 10) : "",
      ...(provider === "rutube" ? { duration } : {}),
      url: canonical,
      ...(provider === "vk" && canonical.match(/\/clip(-?\d+)_([0-9]+)/i) ? { embedUrl: "https://vk.com/video_ext.php?oid=" + canonical.match(/\/clip(-?\d+)_([0-9]+)/i)[1] + "&id=" + canonical.match(/\/clip(-?\d+)_([0-9]+)/i)[2] + "&hd=2" } : {}),
      ...(provider === "youtube" && canonical.match(/\/(?:shorts|watch)\/([a-zA-Z0-9_-]+)/) ? { embedUrl: "https://www.youtube-nocookie.com/embed/" + canonical.match(/\/(?:shorts|watch)\/([a-zA-Z0-9_-]+)/)[1] } : {}),
      ...(provider === "ok" && canonical.match(/\/video\/(\d+)/) ? { embedUrl: "https://ok.ru/videoembed/" + canonical.match(/\/video\/(\d+)/)[1] } : {}),
      ...(provider === "tiktok" && canonical.match(/\/video\/(\d+)/) ? { embedUrl: "https://www.tiktok.com/player/v1/" + canonical.match(/\/video\/(\d+)/)[1] } : {}),
      ...(provider === "instagram" && canonical.match(/\/reel\/([a-zA-Z0-9_-]+)/) ? { embedUrl: "https://www.instagram.com/reel/" + canonical.match(/\/reel\/([a-zA-Z0-9_-]+)/)[1] + "/embed/" } : {}),
      ...(provider === "dzen" && canonical.match(/\/(?:video\/watch|shorts)\/([^/?#]+)/) ? { embedUrl: "https://dzen.ru/embed/" + canonical.match(/\/(?:video\/watch|shorts)\/([^/?#]+)/)[1] } : {}),
      description: clean(description).slice(0, 240),
      discovery: "Публичный поисковый индекс",
    });
  };

  try {
    const url = "https://www.bing.com/search?" + new URLSearchParams({ format: "rss", q: searchQuery, count: "20" });
    const response = await fetch(url, {
      headers: { accept: "application/rss+xml, application/xml, text/xml, */*", "user-agent": "Mozilla/5.0 (compatible; NaydiReshenie/1.0; +https://naydi-reshenie.vercel.app)" },
      signal: AbortSignal.timeout(3000),
    });
    if (response.ok) {
      const xml = await response.text();
      const blocks = xml.match(/<item(?:\s[^>]*)?>[\s\S]*?<\/item>/gi) || [];
      for (const block of blocks) addResult(xmlTag(block, "title"), xmlTag(block, "link"), xmlTag(block, "description"), xmlTag(block, "pubDate"));
    }
  } catch { }

  if (!output.length) {
    try {
      const url = "https://yandex.com/search/?" + new URLSearchParams({ text: searchQuery });
      const response = await fetch(url, {
        headers: { accept: "text/html,application/xhtml+xml", "user-agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/131.0.0.0 Safari/537.36" },
        signal: AbortSignal.timeout(3000),
      });
      if (response.ok) {
        const html = await response.text();
        const matches = [...html.matchAll(/<a\b[^>]*href=["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi)];
        for (const match of matches) addResult(match[2], match[1]);
      }
    } catch { }
  }

  if (!output.length) {
    try {
      const url = "https://html.duckduckgo.com/html/?" + new URLSearchParams({ q: searchQuery });
      const response = await fetch(url, {
        headers: { accept: "text/html,application/xhtml+xml", "user-agent": "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 Chrome/131.0.0.0 Safari/537.36" },
        signal: AbortSignal.timeout(3000),
      });
      if (response.ok) {
        const html = await response.text();
        const matches = [...html.matchAll(/<a[^>]*class="result__a"[^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/gi)];
        for (const match of matches) addResult(match[2], match[1]);
      }
    } catch { }
  }
  if (provider === "rutube" && output.length) {
    const checked = await Promise.allSettled(output.slice(0, 10).map(async item => {
      const match = item.url.match(/\/(?:video|shorts)\/([^/]+)/i);
      if (!match) return null;
      const id = match[1];
      const optionsUrl = "https://rutube.ru/api/play/options/" + encodeURIComponent(id) + "/?no_404=true&referer=https%253A%252F%252Frutube.ru&pver=v2";
      const response = await fetch(optionsUrl, {
        headers: { accept: "application/json", "user-agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/131.0.0.0 Safari/537.36", referer: "https://rutube.ru/" },
        signal: AbortSignal.timeout(3000),
      });
      if (!response.ok) return null;
      const meta = await response.json();
      const duration = Number(meta.duration || meta.duration_sec || (meta.duration_ms ? meta.duration_ms / 1000 : 0));
      if (duration > 180) return null;
      if (!duration && !/shorts/i.test(item.title + " " + item.description) && !/rutube\.ru\/shorts\//i.test(item.url)) return null;
      return {
        ...item,
        title: clean(meta.title || item.title),
        author: clean(meta.author?.name || meta.author || item.author),
        thumbnail: meta.thumbnail_url || item.thumbnail,
        duration,
        url: "https://rutube.ru/shorts/" + id + "/",
        embedUrl: "https://rutube.ru/play/embed/" + id + "/",
      };
    }));
    return checked.filter(result => result.status === "fulfilled" && result.value).map(result => result.value).slice(0, 10);
  }
  return output.slice(0, 10);
}

let vkAnonymousToken = "";
let vkAnonymousTokenExpiresAt = 0;
const VK_WEB_CLIENT_ID = "52461373";
const VK_WEB_API_VERSION = "5.282";
const VK_WEB_USER_AGENT = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/150.0.0.0 Safari/537.36";

async function getVkAnonymousToken() {
  const now = Math.floor(Date.now() / 1000);
  if (vkAnonymousToken && now + 60 < vkAnonymousTokenExpiresAt) return vkAnonymousToken;
  const response = await fetch("https://login.vk.com/?act=get_anonym_token", {
    method: "POST",
    headers: {
      "content-type": "application/x-www-form-urlencoded",
      accept: "application/json,*/*",
      "user-agent": VK_WEB_USER_AGENT,
      origin: "https://vkvideo.ru",
      referer: "https://vkvideo.ru/",
    },
    body: new URLSearchParams({ client_id: VK_WEB_CLIENT_ID }),
    signal: AbortSignal.timeout(3000),
  });
  if (!response.ok) throw new Error("VK anonymous session HTTP " + response.status);
  const payload = await response.json();
  const token = payload?.data?.access_token;
  const expires = Number(payload?.data?.expired_at || 0);
  if (payload?.type !== "okay" || !token) throw new Error("VK не выдал анонимную сессию");
  vkAnonymousToken = token;
  vkAnonymousTokenExpiresAt = expires || now + 300;
  return token;
}

async function vkWebJson(url, body, token) {
  const isPost = body !== undefined;
  const response = await fetch(url, {
    method: isPost ? "POST" : "GET",
    headers: {
      accept: "application/json,*/*",
      "accept-language": "ru-RU,ru;q=0.9",
      "user-agent": VK_WEB_USER_AGENT,
      origin: "https://vkvideo.ru",
      referer: "https://vkvideo.ru/",
      ...(isPost ? { "content-type": "application/x-www-form-urlencoded; charset=UTF-8" } : {}),
    },
    body: isPost ? new URLSearchParams({ ...body, access_token: token }) : undefined,
    signal: AbortSignal.timeout(7000),
  });
  if (!response.ok) throw new Error("VK Video HTTP " + response.status);
  const payload = await response.json();
  if (payload?.error) {
    const message = payload.error.error_msg || "VK Video API error";
    if (/auth|token|session/i.test(message)) {
      vkAnonymousToken = "";
      vkAnonymousTokenExpiresAt = 0;
    }
    throw new Error(message);
  }
  return payload?.response || payload;
}

function normalizeVkWebVideo(video) {
  const ownerId = Number(video?.owner_id || video?.owner?.id || 0);
  const id = Number(video?.id || video?.video_id || 0);
  if (!ownerId || !id) return null;
  const images = Array.isArray(video.image) ? video.image : [];
  const thumbnail = images.slice().sort((x, y) => Number(x.width || 0) - Number(y.width || 0)).at(-1)?.url || "";
  const duration = Number(video.duration || 0);
  const isShort = video.type === "short_video" || Boolean(video.short_video_info);
  if (!isShort || (duration > 0 && duration > 180)) return null;
  const owner = video.owner || video.author || {};
  const author = first(owner.name, owner.title, video.owner_name, video.author_name, "VK Видео");
  const date = Number(video.date || video.created_at || 0);
  return {
    source: "VK Клипы",
    priority: 0,
    title: clean(video.title) || "Видео без названия",
    author: clean(author),
    thumbnail,
    publishedAt: date > 0 ? new Date(date * 1000).toISOString().slice(0, 10) : "",
    url: "https://vkvideo.ru/clip" + ownerId + "_" + id,
    embedUrl: "https://vk.com/video_ext.php?oid=" + ownerId + "&id=" + id + "&hd=2",
    duration,
    views: Number(video.views?.count || video.views || video.stats?.views || 0),
    likes: Number(video.likes?.count || video.likes || video.stats?.likes || 0),
    discovery: "Анонимный публичный поиск VK Видео",
  };
}

async function searchVK(q) {
  let token = "";
  try {
    token = await getVkAnonymousToken();
  } catch (error) {
    const fallback = await searchIndexedVideos(q, "vk");
    fallback.diagnostics = { anonymousSessionError: String(error?.message || error), fallbackCount: fallback.length };
    return fallback;
  }
  let response;
  try {
    const params = new URLSearchParams({
      v: VK_WEB_API_VERSION,
      client_id: VK_WEB_CLIENT_ID,
      q,
      access_token: token,
    });
    response = await vkWebJson("https://api.vkvideo.ru/method/catalog.getVideoSearchWeb2?" + params, undefined, token);
  } catch (error) {
    const fallback = await searchIndexedVideos(q, "vk");
    fallback.diagnostics = { anonymousApiError: String(error?.message || error), fallbackCount: fallback.length };
    return fallback;
  }

  const orderedIds = [];
  const sections = response?.catalog?.sections || [];
  for (const section of sections) {
    for (const block of section?.blocks || []) {
      if (block?.data_type === "catalog_videos" || block?.data_type === "videos") {
        orderedIds.push(...(block.videos_ids || []));
      }
    }
  }

  const videoById = new Map();
  const candidates = (response?.catalog_videos || []).concat(response?.videos || []);
  for (const entry of candidates) {
    const video = entry?.video || entry;
    if (!video?.id || video?.owner_id === undefined) continue;
    videoById.set(String(video.owner_id) + "_" + String(video.id), video);
  }

  const groups = response?.groups || [];
  const profiles = response?.profiles || [];
  const collected = [];
  const seen = new Set();
  for (const id of orderedIds) {
    const video = videoById.get(String(id));
    if (!video || seen.has(String(id))) continue;
    seen.add(String(id));
    const ownerId = Number(video.owner_id);
    const group = groups.find(item => Number(item.id) === Math.abs(ownerId));
    const profile = profiles.find(item => Number(item.id) === ownerId);
    video.owner = group || profile || {};
    const item = normalizeVkWebVideo(video);
    if (item) collected.push(item);
  }

  const diagnostics = {
    responseKeys: Object.keys(response || {}).slice(0, 25),
    catalogSectionBlocks: sections.flatMap(section => (section?.blocks || []).map(block => ({
      dataType: block?.data_type || "",
      layout: block?.layout?.name || "",
      title: block?.title || block?.layout?.title || "",
      videoIds: (block?.videos_ids || []).length,
    }))),
    rawVideoObjects: candidates.length,
    shortVideosFound: collected.length,
  };
  if (collected.length) {
    collected.diagnostics = diagnostics;
    return collected;
  }
  const fallback = await searchIndexedVideos(q, "vk");
  fallback.diagnostics = { ...diagnostics, fallbackCount: fallback.length };
  return fallback;
}

async function searchRutube(q) {
  const attempts = [
    { params: { query: q, page: "1", limit: "30" }, label: "public-client-limit=30" },
    { params: { query: q, page: "1", limit: "30", origin__type: "rshorts" }, label: "shorts-origin-rshorts" },
    { params: { query: q, page: "1", limit: "30", "filter[duration]": "short" }, label: "short-duration-filter" },
  ];
  const headers = {
    accept: "application/json",
    "user-agent": "0W-Tube/0.7.9 Android",
  };
  const diagnostics = [];
  let payload = null, items = [], responseStatus = 0;
  const outcomes = await Promise.allSettled(attempts.map(async attempt => {
    const params = new URLSearchParams(attempt.params);
    const response = await fetch("https://rutube.ru/api/search/video/?" + params, { headers, signal: AbortSignal.timeout(3000) });
    if (!response.ok) return { attempt, status: response.status, payload: null, items: [] };
    const data = await response.json();
    const candidates = [data?.results, data?.data?.results, data?.data?.items, data?.items, data?.data, Array.isArray(data) ? data : null].filter(Array.isArray);
    const list = candidates.find(items => items.length > 0) || candidates[0] || [];
    return { attempt, status: response.status, payload: data, items: list };
  }));
  for (const outcome of outcomes) {
    if (outcome.status === "rejected") {
      diagnostics.push({ attempt: "parallel-search", error: String(outcome.reason?.message || outcome.reason) });
      continue;
    }
    const result = outcome.value;
    diagnostics.push({ attempt: result.attempt.label, httpStatus: result.status, count: Number(result.payload?.count || 0), rawCount: result.items.length });
    if (!items.length && result.items.length) {
      payload = result.payload;
      items = result.items;
      responseStatus = result.status;
    } else if (!responseStatus) {
      responseStatus = result.status;
      if (!payload) payload = result.payload;
    }
  }
  const normalized = items.map((entry) => {
    const item = entry?.object || (typeof entry?.video === "object" ? entry.video : entry);
    const id = first(item?.id, item?.video_id, item?.videoId, entry?.id, entry?.video?.id, entry?.object?.id);
    if (!id) return null;
    const thumbnail = first(item.thumbnail_url, item.thumbnail, item.picture, item.preview_url, item.image_url, item.cover, item.thumbnails?.[0]?.url, item.thumbnail?.url, item.images?.[0]?.url, "");
    const published = first(item.publication_ts, item.created_ts, item.created_at, item.published_at);
    const date = published ? Date.parse(published) : NaN;
    const duration = Number(item.duration || 0);
    if (duration > 180) return null;
    return {
      source: "RUTUBE", priority: 1,
      title: clean(first(item.title, item.name, entry.title)) || "Видео без названия",
      author: clean(first(item.author?.name, item.author?.title, item.channel?.name, item.channel?.title, item.author_name, item.owner?.name, "RUTUBE")),
      thumbnail: typeof thumbnail === "string" ? thumbnail : first(thumbnail?.url, ""),
      publishedAt: Number.isFinite(date) ? new Date(date).toISOString().slice(0, 10) : "",
      duration,
      url: "https://rutube.ru/video/" + encodeURIComponent(String(id)) + "/",
      embedUrl: "https://rutube.ru/play/embed/" + encodeURIComponent(String(id)) + "/",
    };
  }).filter(Boolean);
  if (!normalized.length) {
    try {
      const feedUrl = "https://rutube.ru/api/feeds/shorts/?" + new URLSearchParams({ page: "1", limit: "30" });
      const feedResponse = await fetch(feedUrl, { headers, signal: AbortSignal.timeout(3000) });
      let feedCount = 0;
      let feedParsed = 0;
      let feedKeys = [];
      let resourceUrls = [];
      if (feedResponse.ok) {
        const feedPayload = await feedResponse.json();
        feedKeys = Object.keys(feedPayload || {}).slice(0, 25);
        const feedLists = [feedPayload?.results, feedPayload?.items, feedPayload?.data?.results, feedPayload?.data?.items, feedPayload?.videos, feedPayload?.data].filter(Array.isArray);
        let feedItems = feedLists.find(list => list.length > 0) || feedLists[0] || [];
        const resources = (feedPayload?.tabs || []).flatMap(tab => tab?.resources || []).filter(resource => resource?.url);
        resourceUrls = resources.slice(0, 3).map(resource => resource.url);
        var feedTabInfo = (feedPayload?.tabs || []).slice(0, 5).map(tab => ({ keys: Object.keys(tab || {}), name: tab?.name || "", resourceType: Array.isArray(tab?.resources) ? "array" : typeof tab?.resources, resourceCount: Array.isArray(tab?.resources) ? tab.resources.length : 0 }));
        if (!feedItems.length && resources.length) {
          const resourceResponses = await Promise.allSettled(resources.slice(0, 2).map(async resource => {
            const resourceUrl = new URL(resource.url, "https://rutube.ru").href;
            const response = await fetch(resourceUrl, { headers, signal: AbortSignal.timeout(3000) });
            if (!response.ok) throw new Error("Shorts resource HTTP " + response.status);
            return response.json();
          }));
          for (const result of resourceResponses) {
            if (result.status !== "fulfilled") continue;
            const data = result.value;
            const lists = [data?.results, data?.items, data?.data?.results, data?.data?.items, data?.videos, Array.isArray(data) ? data : null].filter(Array.isArray);
            const list = lists.find(items => items.length > 0) || lists[0] || [];
            if (list.length) { feedItems = list; break; }
          }
        }
        feedCount = feedItems.length;
        const terms = q.toLocaleLowerCase("ru").split(/\s+/).filter(term => term.length >= 3);
        for (const entry of feedItems) {
          const item = entry?.object || entry?.video || entry;
          const id = first(item?.id, item?.video_id, item?.videoId);
          if (!id) continue;
          const title = clean(first(item.title, item.name, "Видео RUTUBE Shorts"));
          const description = clean(item.description || "");
          const searchable = (title + " " + description + " " + (item.tags || []).join(" ")).toLocaleLowerCase("ru");
          if (terms.length && !terms.some(term => searchable.includes(term))) continue;
          const duration = Number(item.duration || 0);
          if (duration > 180) continue;
          const published = first(item.publication_ts, item.created_ts, item.created_at, item.published_at);
          const date = published ? Date.parse(published) : NaN;
          normalized.push({
            source: "RUTUBE", priority: 1, title,
            author: clean(first(item.author?.name, item.author?.title, item.channel?.name, item.feed_name, "RUTUBE")),
            thumbnail: first(item.thumbnail_url, item.picture_url, item.poster_url, ""),
            publishedAt: Number.isFinite(date) ? new Date(date).toISOString().slice(0, 10) : "",
            duration,
            url: "https://rutube.ru/shorts/" + encodeURIComponent(String(id)) + "/",
            embedUrl: "https://rutube.ru/play/embed/" + encodeURIComponent(String(id)) + "/",
          });
        }
        feedParsed = normalized.length;
      }
      diagnostics.push({ attempt: "shorts-feed-fallback", httpStatus: feedResponse.status, payloadKeys: feedKeys, tabs: feedTabInfo || [], resources: resourceUrls, rawCount: feedCount, parsedCount: feedParsed });
    } catch (error) {
      diagnostics.push({ attempt: "shorts-feed-fallback", error: String(error?.message || error) });
    }
  }
  if (!normalized.length) {
    try {
      const pageUrl = "https://rutube.ru/search/?" + new URLSearchParams({ query: q });
      const pageResponse = await fetch(pageUrl, {
        headers: { accept: "text/html,application/xhtml+xml", "user-agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/131.0.0.0 Safari/537.36", referer: "https://rutube.ru/" },
        signal: AbortSignal.timeout(3000),
      });
      let pageMatches = 0;
      if (pageResponse.ok) {
        const html = await pageResponse.text();
        const matches = [...html.matchAll(/<a\b[^>]*href=["']([^"']*\/shorts\/[^"']*)["'][^>]*>([\s\S]*?)<\/a>/gi)];
        pageMatches = matches.length;
        const terms = q.toLocaleLowerCase("ru").split(/\s+/).filter(term => term.length >= 3);
        for (const match of matches) {
          const href = match[1];
          const idMatch = href.match(/\/shorts\/([^/?#]+)/i);
          if (!idMatch) continue;
          const titleText = stripHtml(match[2]);
          const imageAlt = match[2].match(/<img[^>]+alt=["']([^"']+)["']/i)?.[1] || "";
          const title = clean(titleText || imageAlt || "RUTUBE Shorts");
          if (terms.length && !terms.some(term => title.toLocaleLowerCase("ru").includes(term))) continue;
          const image = match[2].match(/<img[^>]+src=["']([^"']+)["']/i)?.[1] || "";
          normalized.push({
            source: "RUTUBE", priority: 1, title, author: "RUTUBE",
            thumbnail: image, publishedAt: "", duration: 0,
            url: "https://rutube.ru/shorts/" + idMatch[1] + "/",
            embedUrl: "https://rutube.ru/play/embed/" + idMatch[1] + "/",
          });
        }
      }
      diagnostics.push({ attempt: "shorts-search-page-fallback", httpStatus: pageResponse.status, matchedAnchors: pageMatches, parsedCount: normalized.length });
    } catch (error) {
      diagnostics.push({ attempt: "shorts-search-page-fallback", error: String(error?.message || error) });
    }
  }
  if (!normalized.length) {
    try {
      const indexed = await searchIndexedVideos(q, "rutube");
      normalized.push(...indexed);
      diagnostics.push({ attempt: "public-search-index-fallback", parsedCount: indexed.length });
    } catch (error) {
      diagnostics.push({ attempt: "public-search-index-fallback", error: String(error?.message || error) });
    }
  }
  normalized.diagnostics = {
    httpStatus: responseStatus,
    payloadKeys: payload && typeof payload === "object" && !Array.isArray(payload) ? Object.keys(payload).slice(0, 20) : [],
    rawCount: items.length, parsedCount: normalized.length, attempts: diagnostics,
  };
  return normalized;
}

async function searchInstagram(q) {
  return searchIndexedVideos(q, "instagram");
}

async function searchDzen(q) {
  return searchIndexedVideos(q, "dzen");
}

async function searchOK(q) {
  return searchIndexedVideos(q, "ok");
}

async function searchYappy(q) {
  return searchIndexedVideos(q, "yappy");
}

async function searchTikTok(q) { return searchIndexedVideos(q, "tiktok"); }
async function searchLikee(q) { return searchIndexedVideos(q, "likee"); }
async function searchSnapchat(q) { return searchIndexedVideos(q, "snapchat"); }
async function searchKwai(q) { return searchIndexedVideos(q, "kwai"); }
async function searchTriller(q) { return searchIndexedVideos(q, "triller"); }

async function searchPeerTube(q) {
  const params = new URLSearchParams({ search: q, count: "15", sort: "-match" });
  const response = await fetch("https://sepiasearch.org/api/v1/search/videos?" + params, {
    headers: { accept: "application/json", "user-agent": "NaydiReshenie/1.0" },
    signal: AbortSignal.timeout(7000),
  });
  if (!response.ok) throw new Error("PeerTube index HTTP " + response.status);
  const payload = await response.json();
  return (payload.data || []).map(item => {
    const duration = Number(item.duration || 0);
    if (duration > 180) return null;
    const host = item.account?.host || item.channel?.host || item.host;
    const uuid = item.uuid || item.shortUUID;
    if (!host || !uuid) return null;
    return {
      source: "PeerTube", priority: 5,
      title: clean(item.name) || "Видео без названия",
      author: clean(item.account?.displayName || item.channel?.displayName || item.account?.name || "PeerTube"),
      thumbnail: item.thumbnailPath ? new URL(item.thumbnailPath, "https://" + host).href : "",
      publishedAt: item.publishedAt ? String(item.publishedAt).slice(0, 10) : "",
      duration,
      url: "https://" + host + "/videos/watch/" + uuid,
      embedUrl: "https://" + host + "/videos/embed/" + uuid,
    };
  }).filter(Boolean);
}

async function searchYouTube(q) {
  const key = process.env.YOUTUBE_API_KEY;
  if (!key) return searchIndexedVideos(q, "youtube");
  const params = new URLSearchParams({ part: "snippet", type: "video", maxResults: "10", q, key, safeSearch: "strict", videoDuration: "short", order: "relevance" });
  const response = await fetch("https://www.googleapis.com/youtube/v3/search?" + params, { signal: AbortSignal.timeout(9000) });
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
    embedUrl: "https://www.youtube-nocookie.com/embed/" + encodeURIComponent(item.id?.videoId || ""),
  }));
}

const SEARCH_STOP_WORDS = new Set(["как","что","где","когда","чем","для","или","это","при","над","под","без","про","после","перед","свой","мне","вам","его","ее","их","the","and","for","with","from"]);
function stemRu(word) {
  let w = String(word || "").toLocaleLowerCase("ru").replace(/ё/g,"е");
  if (w.length < 5) return w;
  const endings = [
    "иями","ями","ами","иями","ового","евому","овыми","евыми","ыми","ими",
    "ого","его","ому","ему","ыми","ими","ая","яя","ое","ее","ые","ие","ый","ий","ой","ым","им","ом","ем","ую","юю",
    "аться","яться","иться","ыться","овать","евать","ивать","ывать","ировать",
    "аться","яться","ешь","ете","ишь","ите","ют","ут","ят","ит","ат","ает","яет","ует","уют","ала","яли","ило","или","ила","или","ать","ять","ить","ыть","еть","ти","ть","чь",
    "иями","ями","ами","ией","иям","иях","ием","ией","ией","ов","ев","ей","ам","ям","ах","ях","ом","ем","ою","ею","а","я","ы","и","е","у","ю","о"
  ];
  for (const ending of endings) {
    if (w.length - ending.length >= 3 && w.endsWith(ending)) {
      w = w.slice(0, -ending.length);
      break;
    }
  }
  return w;
}
function searchWords(value) {
  return String(value || "").toLocaleLowerCase("ru").replace(/ё/g,"е").match(/[a-zа-я0-9]{3,}/gi)?.filter(word => !SEARCH_STOP_WORDS.has(word)) || [];
}
function wordMatches(queryWord, textWords) {
  const q = stemRu(queryWord);
  return textWords.some(word => {
    const w = stemRu(word);
    return w === q || (q.length >= 4 && w.length >= 4 && (q.startsWith(w) || w.startsWith(q)));
  });
}
function relevanceScore(video, query) {
  const words = [...new Set(searchWords(query))];
  if (!words.length) return 0;
  const titleWords = searchWords(video.title);
  const descWords = searchWords((video.description || "") + " " + (video.tags || []).join(" "));
  const titleHits = words.filter(word => wordMatches(word, titleWords)).length;
  const matched = words.filter(word => wordMatches(word, titleWords) || wordMatches(word, descWords));
  const phrase = String(video.title || "").toLocaleLowerCase("ru").replace(/ё/g,"е").includes(String(query).toLocaleLowerCase("ru").replace(/ё/g,"е"));
  const minimum = words.length <= 2 ? 1 : Math.ceil(words.length * 0.5);
  if (!phrase && (matched.length < minimum || titleHits < 1)) return 0;
  const coverage = matched.length / words.length;
  return Math.min(1, coverage * 0.72 + (titleHits / words.length) * 0.23 + (phrase ? 0.05 : 0));
}
async function run(request) {
  if (request.method === "OPTIONS") return json(null, 204);
  if (request.method !== "GET") return json({ results: [], message: "Метод не поддерживается." }, 405);
  const params = new URL(request.url).searchParams;
  const mode = params.get("mode") === "feed" ? "feed" : "search";
  const sort = ["popular", "new", "for-you"].includes(params.get("sort")) ? params.get("sort") : "for-you";
  const q = clean(params.get("q") || (mode === "feed" ? "лайфхаки" : ""));
  if (q.length < 3 || q.length > 160) return json({ results: [], message: "Введите запрос длиной от 3 до 160 символов." }, 400);
  const jobs = await Promise.allSettled([searchVK(q), searchRutube(q), searchDzen(q), searchOK(q), searchYappy(q), searchTikTok(q), searchLikee(q), searchSnapchat(q), searchKwai(q), searchTriller(q), searchPeerTube(q), searchYouTube(q), searchInstagram(q)]);
  const names = ["VK Клипы", "RUTUBE", "Дзен", "OK Видео", "Yappy", "TikTok", "Likee", "Snapchat Spotlight", "Kwai", "Triller", "PeerTube", "YouTube", "Instagram Reels"];
  let results = jobs.flatMap((job) => job.status === "fulfilled" ? job.value : []);
  if (mode === "feed") {
    const unique = new Map();
    for (const video of results) if (video.url && !unique.has(video.url)) unique.set(video.url, video);
    results = [...unique.values()];
    const dateOf = video => Date.parse(video.publishedAt || "") || 0;
    const ageDays = video => Math.max(0, (Date.now() - (dateOf(video) || Date.now() - 30 * 86400000)) / 86400000);
    const popularity = video => Math.log1p(Number(video.views || 0)) * 0.7 + Math.log1p(Number(video.likes || 0)) * 0.3;
    if (sort === "new") {
      results.sort((a, b) => dateOf(b) - dateOf(a) || a.priority - b.priority);
    } else if (sort === "popular") {
      const hasStats = results.some(video => popularity(video) > 0);
      results.sort((a, b) => (hasStats ? popularity(b) - popularity(a) : 0) || ageDays(a) - ageDays(b) || a.priority - b.priority);
    } else {
      const daySeed = new Date().toISOString().slice(0, 10);
      const mix = video => {
        let hash = 0;
        const key = daySeed + "|" + q + "|" + (video.url || "");
        for (let i = 0; i < key.length; i++) hash = (hash * 31 + key.charCodeAt(i)) | 0;
        return Math.max(0, 1 - ageDays(video) / 45) * 0.55 + Math.min(1, popularity(video) / 12) * 0.25 + ((hash >>> 0) / 4294967295) * 0.2;
      };
      results.sort((a, b) => mix(b) - mix(a) || a.priority - b.priority);
    }
  } else {
    results = results.map(video => ({ ...video, relevance: relevanceScore(video, q) })).filter(video => video.relevance > 0);
    results.sort((a, b) => b.relevance - a.relevance || a.priority - b.priority || (Date.parse(b.publishedAt || "") || 0) - (Date.parse(a.publishedAt || "") || 0));
  }
  const failedSources = jobs.flatMap((job, index) => job.status === "rejected" ? [names[index]] : []);
  return json({
    results: results.slice(0, mode === "feed" ? 36 : 30),
    message: results.length ? "" : mode === "feed" ? "Для этой темы пока нет роликов." : "Точного совпадения пока нет. Попробуйте сократить запрос до ключевых слов — например, «пятно кофе диван».",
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
