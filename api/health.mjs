export default function health(_req, res) {
  res.setHeader("Cache-Control", "no-store");
  res.status(200).json({
    ok: true,
    service: "Найди решение API",
    sources: {
      vk: Boolean(process.env.VK_ACCESS_TOKEN),
      rutube: true,
      youtube: Boolean(process.env.YOUTUBE_API_KEY)
    },
    message: process.env.VK_ACCESS_TOKEN
      ? "Основные источники настроены."
      : "RUTUBE готов к поиску; для VK Видео требуется VK_ACCESS_TOKEN."
  });
}
