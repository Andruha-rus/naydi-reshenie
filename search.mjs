const json = (body, status=200) => new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "public, max-age=60" } });
export default async (req) => {
  const url = new URL(req.url); const q = (url.searchParams.get('q') || '').trim().slice(0,160);
  if (q.length < 2) return json({results:[], configuredSources:[], message:'Введите поисковый запрос.'});
  const results=[]; const configuredSources=[]; const errors=[];
  const ytKey=process.env.YOUTUBE_API_KEY;
  if (ytKey) {
    configuredSources.push('YouTube');
    try {
      const u=new URL('https://www.googleapis.com/youtube/v3/search');
      Object.entries({part:'snippet',type:'video',q,maxResults:'12',order:'relevance',relevanceLanguage:'ru',regionCode:'RU',safeSearch:'moderate',videoEmbeddable:'true',key:ytKey}).forEach(([k,v])=>u.searchParams.set(k,v));
      const r=await fetch(u); const d=await r.json();
      if(!r.ok) throw new Error(d.error?.message || 'YouTube API error');
      for(const x of d.items||[]) { const id=x.id?.videoId; if(!id) continue; results.push({source:'YouTube',title:x.snippet?.title||'Видео',author:x.snippet?.channelTitle||'',publishedAt:(x.snippet?.publishedAt||'').slice(0,10),url:`https://www.youtube.com/watch?v=${id}`,embedUrl:`https://www.youtube-nocookie.com/embed/${id}`,thumbnail:x.snippet?.thumbnails?.medium?.url||x.snippet?.thumbnails?.default?.url||''}); }
    } catch(e) { errors.push('YouTube: '+e.message); }
  }
  const vkToken=process.env.VK_ACCESS_TOKEN;
  if(vkToken) {
    configuredSources.push('VK Видео');
    try {
      const u=new URL('https://api.vk.com/method/video.search');
      Object.entries({q,count:'12',sort:'2',adult:'0',access_token:vkToken,v:'5.199'}).forEach(([k,v])=>u.searchParams.set(k,v));
      const r=await fetch(u); const d=await r.json(); if(d.error) throw new Error(d.error.error_msg||'VK API error');
      for(const x of d.response?.items||[]) { const oid=x.owner_id, id=x.id; if(!oid||!id) continue; const player=x.player||`https://vk.com/video_ext.php?oid=${oid}&id=${id}`; results.push({source:'VK Видео',title:x.title||'Видео',author:x.owner?.name||'ВКонтакте',publishedAt:'',url:`https://vk.com/video${oid}_${id}`,embedUrl:player,thumbnail:x.photo_320||x.photo_130||''}); }
    } catch(e) { errors.push('VK: '+e.message); }
  }
  results.sort((a,b)=> (a.source==='VK Видео'?0:a.source==='YouTube'?1:2)-(b.source==='VK Видео'?0:b.source==='YouTube'?1:2));
  const message=configuredSources.length ? (results.length?'':'Источники подключены, но не вернули результаты. Проверьте запрос и настройки API.') : 'Для получения реальных результатов добавьте ключи YOUTUBE_API_KEY и/или VK_ACCESS_TOKEN в Netlify → Site configuration → Environment variables. Пока доступны прямые переходы к поиску на площадках.';
  return json({results,configuredSources,message,errors});
};
