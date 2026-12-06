export default function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  return res.status(200).json({
    ok: true,
    service: "Найди решение API",
    version: process.env.VERCEL_GIT_COMMIT_SHA || "unknown",
    sources: {
      vkClips: "anonymous public VK Video search",
      rutube: "public search plus Shorts feed",
      dzen: "public indexed video and shorts links",
      ok: "public indexed video links",
      yappy: "public indexed clips",
      tiktok: "public indexed video pages",
      likee: "public indexed video pages",
      snapchatSpotlight: "public indexed Spotlight pages",
      kwai: "public indexed short-video pages",
      triller: "public indexed short-video pages",
      peertube: "federated public video index",
      youtubeShorts: "public indexed Shorts links",
      instagramReels: "public indexed Reels links"
    }
  });
}
