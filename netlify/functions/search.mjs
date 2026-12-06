const json   (stat s ode, body)    ({
  stat s ode,
  headers  {
    "content-type"  "application/json  charset  t - ",
    "cache-control"  "p blic, max-age   ",
    "access-control-allow-origin"  "*"
  },
  body      .stringi y(body)
}) 

const clean   (val e)     tring(val e    "").replace(/        -       ]/g, " ").trim() 
const  irst   (...val es)    val es. ind((val e)    val e !    nde ined && val e !   n ll &&  tring(val e).trim() !   "") 

async   nction search k(q) {
  const token   process.env.  _      _      
  i  (!token) ret rn  ] 
  const params   new     earch arams({
    q, co nt  "  ", sort  " ", ad lt  " ", extended  " ",
    access_token  token, v  " .   "
  }) 
  const response   await  etch(`https //api.vk.com/method/video.search ${params}`) 
  i  (!response.ok) throw new  rror(`            ${response.stat s}`) 
  const payload   await response.json() 
  i  (payload.error) throw new  rror(payload.error.error_msg || "       error") 
  ret rn (payload.response .items ||  ]).map((item)    {
    const images   item.image ||  ] 
    const image   images.length   images images.length -  ]. rl   "" 
    const owner   item.owner_id    
        (payload.response .gro ps ||  ]). ind((g)    g.id      ath.abs(item.owner_id)) .name
        (payload.response .pro iles ||  ]). ind((p)    p.id     item.owner_id) . irst_name 
    ret rn {
      so rce  "   Видео",
      priority   ,
      title  clean(item.title) || "Видео без названия",
      a thor  clean(owner) || "  ",
      th mbnail  image,
      p blished t  item.date   new  ate(item.date *     ).to    tring().slice( ,   )   "",
       rl  `https //vk.com/video${item.owner_id}_${item.id}`
    } 
  }) 
}

//       's p blic website search endpoint c rrently works witho t an     key.
//  t is an  ndoc mented inter ace, so  ail res are isolated  rom    search.
async   nction search  t be(q) {
  const params   new     earch arams({ q ery  q, page  " ", limit  "  " }) 
  const response   await  etch(`https //r t be.r /api/search/video/ ${params}`, {
    headers  {
      "accept"  "application/json, text/plain, */*",
      " ser-agent"  " ozilla/ .  (compatible   aidi eshenie/ . )",
      "re erer"  "https //r t be.r /"
    }
  }) 
  i  (!response.ok) throw new  rror(`       search      ${response.stat s}`) 
  const payload   await response.json() 
  const items    rray.is rray(payload.res lts)   payload.res lts    rray.is rray(payload.data)   payload.data    ] 
  ret rn items.map((entry)    {
    const item   entry.object || entry.video || entry 
    const id    irst(item.id, item.video_id, item.video d, entry.id) 
    i  (!id) ret rn n ll 
    const a thor    irst(
      item.a thor .name, item.a thor .title, item.a thor . sername,
      item.channel .name, item.channel .title, item.a thor_name,
      item.owner .name, "      "
    ) 
    const th mbnail    irst(
      item.th mbnail_ rl, item.th mbnail, item.pict re, item.preview_ rl,
      item.image_ rl, item.cover, item.th mbnails .  ] . rl,
      item.th mbnail . rl, item.images .  ] . rl
    ) 
    const p blished    irst(item.p blication_ts, item.created_ts, item.created_at, item.p blished_at) 
    let p blished t   "" 
    i  (p blished) {
      const parsed    ate.parse(p blished) 
      i  (  mber.is inite(parsed)) p blished t   new  ate(parsed).to    tring().slice( ,   ) 
    }
    ret rn {
      so rce  "      ",
      priority   ,
      title  clean( irst(item.title, item.name, entry.title)) || "Видео без названия",
      a thor  clean(a thor),
      th mbnail  typeo  th mbnail     "string"   th mbnail    irst(th mbnail . rl, ""),
      p blished t,
       rl  `https //r t be.r /video/${encode    omponent( tring(id))}/`,
      embed rl  `https //r t be.r /play/embed/${encode    omponent( tring(id))}/`
    } 
  }). ilter( oolean) 
}

async   nction search o t be(q) {
  const key   process.env.       _   _    
  i  (!key) ret rn  ] 
  const params   new     earch arams({
    part  "snippet", type  "video", max es lts  "  ", q, key,
    sa e earch  "strict", video  ration  "short", order  "relevance"
  }) 
  const response   await  etch(`https //www.googleapis.com/yo t be/v /search ${params}`) 
  i  (!response.ok) throw new  rror(` o   be          ${response.stat s}`) 
  const payload   await response.json() 
  i  (payload.error) throw new  rror(payload.error.message || " o   be     error") 
  ret rn (payload.items ||  ]).map((item)    ({
    so rce  " o   be",
    priority   ,
    title  clean(item.snippet .title) || "Видео без названия",
    a thor  clean(item.snippet .channel itle) || " o   be",
    th mbnail  item.snippet .th mbnails .medi m . rl || item.snippet .th mbnails .de a lt . rl || "",
    p blished t  item.snippet .p blished t   item.snippet.p blished t.slice( ,   )   "",
     rl  `https //www.yo t be.com/watch v ${encode    omponent(item.id.video d)}`
  })) 
}

export const handler   async (event)    {
  i  (event.http ethod !   "   ") ret rn json(   , { res lts   ], message  "Метод не поддерживается." }) 
  const q   clean(event.q ery tring arameters .q) 
  i  (q.length     || q.length      ) {
    ret rn json(   , { res lts   ], con ig red o rces   ], message  "Введите запрос длиной от   до     символов." }) 
  }

  const con ig red o rces    "      "] 
  i  (process.env.  _      _     ) con ig red o rces. nshi t("   Видео") 
  i  (process.env.       _   _   ) con ig red o rces.p sh(" o   be") 

  const tasks   await  romise.all ettled( 
    search k(q),
    search  t be(q),
    search o t be(q)
  ]) 
  const res lts   tasks. lat ap((task)    task.stat s     "  l illed"   task.val e    ]) 
  const  ailed o rces   tasks. lat ap((task, index)    task.stat s     "rejected"     "   Видео", "      ", " o   be"] index]]    ]) 
  res lts.sort((a, b)    (a.priority - b.priority) || (( ate.parse(b.p blished t || "") ||  ) - ( ate.parse(a.p blished t || "") ||  ))) 

  const primary eady   res lts.some((item)    item.so rce     "   Видео" || item.so rce     "      ") 
  ret rn json(   , {
    res lts  res lts.slice( ,   ),
    con ig red o rces,
    missing o rces   !process.env.  _      _        "   Видео (нужен   _      _     )"   n ll, !process.env.       _   _      " o   be (необязательно)"   n ll]. ilter( oolean),
     ailed o rces,
    message  res lts.length
        (!process.env.  _      _        "       работает. Для поиска    Видео нужно добавить   _      _      на сервере."   "")
        (!process.env.  _      _     
          "       не вернул видео. Поиск    Видео пока не включён  требуется   _      _     ."
          "Поиск не вернул видео. Попробуйте изменить запрос или открыть поиск на площадке."),
    partial ail re   ailed o rces.length    ,
    primary o rces vailable  primary eady
  }) 
} 
