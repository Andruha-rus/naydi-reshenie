export default {
  fetch() {
    return Response.json({
      ok: true,
      service: "Найди решение API",
      sources: {
        vk: Boolean(process.env.VK_ACCESS_TOKEN),
        rutube: true,
        youtube: Boolean(process.env.YOUTUBE_API_KEY)
      }
    });
  }
};
