export async function onRequest({ env }) {
  return Response.json({
    ok: true,
    service: "naydi-reshenie-api",
    sources: {
      vk: Boolean(env.VK_ACCESS_TOKEN),
      rutube: true,
      youtube: Boolean(env.YOUTUBE_API_KEY),
    },
    message: env.VK_ACCESS_TOKEN
      ? "Сервер доступен, VK настроен."
      : "Сервер доступен. Для поиска VK требуется пользовательский токен.",
  });
}
