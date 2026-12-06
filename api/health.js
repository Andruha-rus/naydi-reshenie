export default function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  return res.status(200).json({
    ok: true,
    service: "Найди решение API",
    sources: {
      vk: Boolean(process.env.VK_ACCESS_TOKEN),
      rutube: true,
      youtube: Boolean(process.env.YOUTUBE_API_KEY)
    }
  });
}
