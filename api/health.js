export default function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  return res.status(200).json({
    ok: true,
    service: "Найди решение API",
    version: process.env.VERCEL_GIT_COMMIT_SHA || "unknown",
    sources: {
      vk: true,
      vkMode: "anonymous public VK Clips search",
      rutube: true,
      instagram: true,
      instagramMode: "public indexed Reels",
      youtube: Boolean(process.env.YOUTUBE_API_KEY)
    }
  });
}
