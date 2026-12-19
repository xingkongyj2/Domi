import { randomUUID } from "node:crypto";
import type { MediaEntry, MediaImages, MediaKind, MediaProgress, MediaRef, MediaStatus, MediaWork } from "../../shared/media-library.ts";
import { mediaTitleKey } from "./tmdb.ts";

interface DemoTitle {
  work: MediaWork;
  status: MediaStatus | null;
  progress?: MediaProgress;
  pinned?: true;
  queried?: true;
  images: MediaImages;
}

// TMDB title and artwork data retrieved on 2026-12-19.
const titles: readonly DemoTitle[] = [
  {
    work: {
      title: "吞噬星空", kind: "tv", tmdbId: 101172, year: 2020,
      genres: [16, 10765, 10759], rating: 8.6, overview: "灾变之后，人类依靠基地市抵御怪兽。青年罗峰从地球武者出发，逐步走向更广阔的宇宙。",
      poster: "/dShQsQFLSivwCIRjC7crsnznPXY.jpg", backdrop: "/lDVOl7wTFUIqwlSrWsGjBCHt3fQ.jpg", totalEpisodes: 260,
      lastEpisode: {"season": 1, "episode": 254, "airDate": "2026-12-14"}, nextEpisode: {"season": 1, "episode": 255, "airDate": "2026-12-21"},
    },
    status: "watching", progress: { season: 1, episode: 236 }, pinned: true, queried: true,
    images: {
      posters: [{"path": "/dShQsQFLSivwCIRjC7crsnznPXY.jpg", "width": 770, "height": 1080, "language": "zh"}, {"path": "/bqQYlcwWlOYLq7iKmUd9VIBj1wK.jpg", "width": 770, "height": 1080, "language": "zh"}],
      backdrops: [{"path": "/lDVOl7wTFUIqwlSrWsGjBCHt3fQ.jpg", "width": 3840, "height": 2160, "language": null}, {"path": "/55IjfY12ExzDOK01QJk4nOzfFpu.jpg", "width": 3840, "height": 2160, "language": "zh"}],
    },
  },
  {
    work: {
      title: "云初令", kind: "tv", tmdbId: 310818, year: 2026,
      genres: [18], rating: 7.5, overview: "古装故事。历经背叛后，重获人生的云初重新安排自己的婚姻与家族命运。",
      poster: "/c3vQmkd9ZI2zunuZVwTau82Qtxs.jpg", backdrop: "/mNff4Cv49lmJRBqZNAOpWbPUjCw.jpg", totalEpisodes: 24,
      lastEpisode: {"season": 1, "episode": 24, "airDate": "2026-12-17"}, nextEpisode: null,
    },
    status: "watching", progress: { season: 1, episode: 9 }, queried: true,
    images: {
      posters: [{"path": "/c3vQmkd9ZI2zunuZVwTau82Qtxs.jpg", "width": 2000, "height": 3000, "language": "zh"}, {"path": "/zSJpcFZIdoASVVYJxPyLOWp7kUh.jpg", "width": 720, "height": 1080, "language": "zh"}],
      backdrops: [{"path": "/mNff4Cv49lmJRBqZNAOpWbPUjCw.jpg", "width": 3840, "height": 2160, "language": null}, {"path": "/nk1K2fiW0JNBgFN0DPizNWAcq85.jpg", "width": 3500, "height": 1969, "language": null}],
    },
  },
  {
    work: {
      title: "梦响年代", kind: "tv", tmdbId: 256726, year: 2026, originalTitle: "천천히 강렬하게",
      genres: [18], rating: 7.8, overview: "几名年轻人在上世纪七十年代的韩国演艺圈相遇，一起追梦并面对名利带来的考验。",
      poster: "/oZ9F9MB1zQFBIpJQ1CMm6G5filQ.jpg", backdrop: "/sBozS6tNw3g3yLXv7xQVKQjza2Z.jpg", totalEpisodes: 22,
      lastEpisode: {"season": 1, "episode": 8, "airDate": "2026-12-11"}, nextEpisode: {"season": 1, "episode": 9, "airDate": "2026-12-18"},
    },
    status: "watching", progress: { season: 1, episode: 6 }, queried: true,
    images: {
      posters: [{"path": "/oZ9F9MB1zQFBIpJQ1CMm6G5filQ.jpg", "width": 512, "height": 768, "language": "zh"}, {"path": "/gkWetqp6No0ADqS8hHN4fTpgZul.jpg", "width": 512, "height": 768, "language": "zh"}],
      backdrops: [{"path": "/sBozS6tNw3g3yLXv7xQVKQjza2Z.jpg", "width": 1280, "height": 720, "language": null}, {"path": "/guzMhPBQfdAeNrEqG5XnARCdcF2.jpg", "width": 1561, "height": 878, "language": "zh"}],
    },
  },
  {
    work: {
      title: "嗜血法医：杀魔复生", kind: "tv", tmdbId: 259909, year: 2025, originalTitle: "Dexter: Resurrection",
      genres: [80, 18, 9648], rating: 8.5, overview: "德克斯特重返生活，在追查罪犯、藏匿秘密和寻找儿子之间周旋。",
      poster: "/7VEnzLC07bIlOtSxnNKrXd5vMWO.jpg", backdrop: "/vcpj6rRDS93ImHCLPY8bwBuFGjR.jpg", totalEpisodes: 20,
      lastEpisode: {"season": 2, "episode": 7, "airDate": "2026-12-13"}, nextEpisode: {"season": 2, "episode": 8, "airDate": "2026-12-20"},
    },
    status: "watching", progress: { season: 2, episode: 5 }, queried: true,
    images: {
      posters: [{"path": "/7VEnzLC07bIlOtSxnNKrXd5vMWO.jpg", "width": 2000, "height": 3000, "language": "zh"}, {"path": "/poj4MwpZtNAX0k2Zugt15SMw4lR.jpg", "width": 2000, "height": 3000, "language": "zh"}],
      backdrops: [{"path": "/vcpj6rRDS93ImHCLPY8bwBuFGjR.jpg", "width": 3840, "height": 2160, "language": null}, {"path": "/8J0SjKToFBbg8dKpocVOCsrC77C.jpg", "width": 3840, "height": 2160, "language": null}],
    },
  },
  {
    work: {
      title: "药屋少女的呢喃", kind: "tv", tmdbId: 220542, year: 2023, originalTitle: "薬屋のひとりごと",
      genres: [16, 9648, 18], rating: 8.7, overview: "药师猫猫被卷入宫廷，借着药理知识化解谜团，并逐渐接近后宫的秘密。",
      poster: "/nUFTbH417TqmCbw2b2mPSAESoTb.jpg", backdrop: "/gffVOVZ2Y9cmVIZ26Gt9ByMGCYH.jpg", totalEpisodes: 72,
      lastEpisode: {"season": 1, "episode": 60, "airDate": "2026-12-18"}, nextEpisode: {"season": 1, "episode": 61, "airDate": "2027-04-02"},
    },
    status: "watching", progress: { season: 1, episode: 52 }, queried: true,
    images: {
      posters: [{"path": "/nUFTbH417TqmCbw2b2mPSAESoTb.jpg", "width": 2000, "height": 3000, "language": "zh"}, {"path": "/woiIhg5ccepHROYWRjy9A0f562A.jpg", "width": 2000, "height": 3000, "language": "zh"}],
      backdrops: [{"path": "/gffVOVZ2Y9cmVIZ26Gt9ByMGCYH.jpg", "width": 3840, "height": 2160, "language": null}, {"path": "/4kR7cOsf6r86nrHL9UHzxgoQXAz.jpg", "width": 1672, "height": 941, "language": null}],
    },
  },
  {
    work: {
      title: "明星大侦探", kind: "tv", tmdbId: 74561, year: 2016,
      genres: [80, 9648, 10764], rating: 8.6, overview: "嘉宾化身案件角色，通过搜证、盘问与讨论，找出故事中的嫌疑人。",
      poster: "/bBtd3p4DZmVEuv8L9SelQ0MVE2B.jpg", backdrop: "/cakRVxJh1MI8Sj3aJ1f75uvUSze.jpg", totalEpisodes: 293,
      lastEpisode: {"season": 11, "episode": 28, "airDate": "2026-05-13"}, nextEpisode: null,
    },
    status: "watching", progress: { season: 11, episode: 12 },
    images: {
      posters: [{"path": "/bBtd3p4DZmVEuv8L9SelQ0MVE2B.jpg", "width": 2000, "height": 3000, "language": "zh"}, {"path": "/dq1agPep7vuzH1G7q4vBxxCeozv.jpg", "width": 1290, "height": 1720, "language": "zh"}],
      backdrops: [{"path": "/cakRVxJh1MI8Sj3aJ1f75uvUSze.jpg", "width": 3840, "height": 2160, "language": null}, {"path": "/zQ70e9ij6qhPxJXXz0FKxkYCttI.jpg", "width": 1364, "height": 768, "language": "zh"}],
    },
  },
  {
    work: {
      title: "地球脉动 3", kind: "tv", tmdbId: 116156, year: 2023, originalTitle: "Planet Earth III",
      genres: [99, 10751], rating: 8.6, overview: "自然纪录片，探访海洋、丛林和荒野中的动物，以及它们适应不断变化的环境的方法。",
      poster: "/rv4vHRZEsGDDOFo56kTgAb387ux.jpg", backdrop: "/3TOUvY2NZx8r31UHA3CQdRAY271.jpg", totalEpisodes: 8,
      lastEpisode: {"season": 1, "episode": 8, "airDate": "2023-12-10"}, nextEpisode: null,
    },
    status: "watched", progress: { season: 1, episode: 8 },
    images: {
      posters: [{"path": "/rv4vHRZEsGDDOFo56kTgAb387ux.jpg", "width": 1000, "height": 1500, "language": "zh"}, {"path": "/xJAED4j6PyBRcZShc5wSGWUfbvp.jpg", "width": 960, "height": 1280, "language": "zh"}],
      backdrops: [{"path": "/3TOUvY2NZx8r31UHA3CQdRAY271.jpg", "width": 3840, "height": 2160, "language": null}, {"path": "/yKlxKnk3uWGjNaI5uAmQJjcs82L.jpg", "width": 3840, "height": 2160, "language": "en"}],
    },
  },
  {
    work: {
      title: "Blade Runner 2099", kind: "tv", tmdbId: 171802, year: 2026,
      genres: [10765, 18], rating: 6.5, overview: "在未来的洛杉矶，一对调查者从追踪逃亡者开始，逐渐揭开威胁整座城市的阴谋。",
      poster: "/q3n6nEjq433I1OE64ZYkAvCqlKO.jpg", backdrop: "/rACaCUxa8WAxkqdpZl0vGqBmIJg.jpg", totalEpisodes: 8,
      lastEpisode: {"season": 1, "episode": 8, "airDate": "2026-11-24"}, nextEpisode: null,
    },
    status: null, queried: true,
    images: {
      posters: [{"path": "/q3n6nEjq433I1OE64ZYkAvCqlKO.jpg", "width": 2000, "height": 2800, "language": "zh"}, {"path": "/tovpOoLdA7pivLVBGuKRtFJR3kI.jpg", "width": 2000, "height": 3000, "language": "zh"}],
      backdrops: [{"path": "/rACaCUxa8WAxkqdpZl0vGqBmIJg.jpg", "width": 2745, "height": 1544, "language": null}, {"path": "/yswruppB4vKVI0eYkomrv4RNWhd.jpg", "width": 3840, "height": 2160, "language": "zh"}],
    },
  },
  {
    work: {
      title: "复仇者联盟5", kind: "movie", tmdbId: 1003596, year: 2026, originalTitle: "Avengers: Doomsday",
      genres: [878, 28, 12], rating: 6.7, overview: "漫威的多元宇宙故事。不同世界的英雄在同一场危机中相遇。",
      poster: "/2DIJ9DCmj4uIBD251SiHMIBCRqb.jpg", backdrop: "/tXNt66khUBZcusc22INKCeGRr4l.jpg", totalEpisodes: null,
      lastEpisode: null, nextEpisode: null,
    },
    status: "watchlist", queried: true,
    images: {
      posters: [{"path": "/2DIJ9DCmj4uIBD251SiHMIBCRqb.jpg", "width": 1744, "height": 2450, "language": "en"}, {"path": "/8vLatLOSrVS5nyljHw6lBWA5aBu.jpg", "width": 2000, "height": 3000, "language": "zh"}],
      backdrops: [{"path": "/tXNt66khUBZcusc22INKCeGRr4l.jpg", "width": 3840, "height": 2160, "language": null}, {"path": "/m2tRchG8dof0MFOnFgJ8MAi38wK.jpg", "width": 3840, "height": 2160, "language": "zh"}],
    },
  },
  {
    work: {
      title: "沙丘3", kind: "movie", tmdbId: 1170608, year: 2026, originalTitle: "Dune: Part Three",
      genres: [878, 12], rating: 7.3, overview: "保罗掌权后面对新的阴谋和反抗，需要在帝国的未来与亲近之人的命运之间做出选择。",
      poster: "/KDlLzHTTE7vjplaXT5SfRZahwZ.jpg", backdrop: "/Ab0xvjvnZIbqKUItfX08jf1qH17.jpg", totalEpisodes: null,
      lastEpisode: null, nextEpisode: null,
    },
    status: "watchlist", pinned: true, queried: true,
    images: {
      posters: [{"path": "/KDlLzHTTE7vjplaXT5SfRZahwZ.jpg", "width": 2000, "height": 3000, "language": "zh"}, {"path": "/enfc8hpFwOAgCP6jnC011TF4XiN.jpg", "width": 1944, "height": 2736, "language": "zh"}],
      backdrops: [{"path": "/Ab0xvjvnZIbqKUItfX08jf1qH17.jpg", "width": 3840, "height": 2160, "language": null}, {"path": "/sBxnr93eFWfM2kbzstgH1poH4gS.jpg", "width": 1920, "height": 1080, "language": "zh"}],
    },
  },
  {
    work: {
      title: "雷·古恩：黑暗星城", kind: "movie", tmdbId: 940009, year: 2026, originalTitle: "Ray Gunn",
      genres: [16, 878, 80, 9648], rating: 7.8, overview: "复古未来风动画。私家侦探雷·古恩调查一起案件，线索指向一位明星和大都会的黑暗面。",
      poster: "/ytFdjG6v1gytDfwIMPGcaDp5jJQ.jpg", backdrop: "/hhBoWDKmq9u8V2qi0Rtm3XGiydn.jpg", totalEpisodes: null,
      lastEpisode: null, nextEpisode: null,
    },
    status: "watched",
    images: {
      posters: [{"path": "/ytFdjG6v1gytDfwIMPGcaDp5jJQ.jpg", "width": 2000, "height": 3000, "language": "zh"}, {"path": "/eboNd8iOcS03pvzVI0vTKoYzQGf.jpg", "width": 512, "height": 768, "language": "zh"}],
      backdrops: [{"path": "/hhBoWDKmq9u8V2qi0Rtm3XGiydn.jpg", "width": 2560, "height": 1440, "language": null}, {"path": "/un5fEbM3dDqe4V5i0z7VjKX6kmA.jpg", "width": 2560, "height": 1440, "language": null}],
    },
  },
  {
    work: {
      title: "超级倒霉日", kind: "movie", tmdbId: 1515392, year: 2026, originalTitle: "Bad Day",
      genres: [35], rating: 6.1, overview: "一次意外接着另一次，单亲妈妈乔伊努力在混乱的一天里兑现对女儿的承诺。",
      poster: "/vcnI9AjHLgLtSA6xPLoo0pMgDfl.jpg", backdrop: "/rjZyftXMGmrMMxvbULQpacqhkSi.jpg", totalEpisodes: null,
      lastEpisode: null, nextEpisode: null,
    },
    status: null, queried: true,
    images: {
      posters: [{"path": "/vcnI9AjHLgLtSA6xPLoo0pMgDfl.jpg", "width": 2000, "height": 3000, "language": "zh"}, {"path": "/icb6yAyOggjMR5XRIb9iXnBKNw3.jpg", "width": 512, "height": 768, "language": "zh"}],
      backdrops: [{"path": "/rjZyftXMGmrMMxvbULQpacqhkSi.jpg", "width": 3840, "height": 2160, "language": null}, {"path": "/69NNrdxAKBoosGi3g14zIeskxCi.jpg", "width": 2560, "height": 1440, "language": "zh"}],
    },
  },
  {
    work: {
      title: "欢迎来龙餐馆", kind: "movie", tmdbId: 1391021, year: 2026,
      genres: [18, 10752], rating: 8.6, overview: "远赴中东谋生的徐福与伙伴经营一家中餐馆。当地局势急变后，两人不得不作出抉择。",
      poster: "/2OJX7udqqpk5c82pXXdL2hnny0D.jpg", backdrop: "/x4sR1INMC2cy66mrP2HHF10eju1.jpg", totalEpisodes: null,
      lastEpisode: null, nextEpisode: null,
    },
    status: "watched",
    images: {
      posters: [{"path": "/2OJX7udqqpk5c82pXXdL2hnny0D.jpg", "width": 2000, "height": 3000, "language": "zh"}, {"path": "/wVFq1uUW2aWAXd4zswSGzF0bqtW.jpg", "width": 1142, "height": 1600, "language": "zh"}],
      backdrops: [{"path": "/x4sR1INMC2cy66mrP2HHF10eju1.jpg", "width": 1920, "height": 1080, "language": null}, {"path": "/8tv2Rwuvj6vaeApu7RiJZABp043.jpg", "width": 2500, "height": 1406, "language": "zh"}],
    },
  },
  {
    work: {
      title: "一切如你所见", kind: "movie", tmdbId: 1765072, year: 2026, originalTitle: "You Can See Everything",
      genres: [99], rating: 8.3, overview: "这部纪录片记录伊丽莎白·霍姆斯入狱前后的故事，并探讨叙事与公众信任的关系。",
      poster: "/rqYy3OvpmJL7ENAld0QCZJmhmPY.jpg", backdrop: "/fnIcdPVaO4JAzfLhv8OVEqFK6a7.jpg", totalEpisodes: null,
      lastEpisode: null, nextEpisode: null,
    },
    status: "watchlist",
    images: {
      posters: [{"path": "/rqYy3OvpmJL7ENAld0QCZJmhmPY.jpg", "width": 2000, "height": 3000, "language": "zh"}, {"path": "/lzhQC9eBNTV0tlELTJP592hPb1Y.jpg", "width": 2000, "height": 2857, "language": "zh"}],
      backdrops: [{"path": "/fnIcdPVaO4JAzfLhv8OVEqFK6a7.jpg", "width": 2243, "height": 1262, "language": null}, {"path": "/mNdZiEZ5jJp3zhFavSwFPwvUUdR.jpg", "width": 3840, "height": 2160, "language": "zh"}],
    },
  },
  {
    work: {
      title: "斗破苍穹剧场版：双帝之战", kind: "movie", tmdbId: 1599184, year: 2026,
      genres: [16, 12], rating: 9.0, overview: "古帝洞府开启，各方围绕成帝机缘交战，萧炎必须面对已然升级的危机。",
      poster: "/kQA44KCjcI284f3uxCRAdiS9blt.jpg", backdrop: "/9uMWGlxHR3bpyhzKQLYL83m5puq.jpg", totalEpisodes: null,
      lastEpisode: null, nextEpisode: null,
    },
    status: "watchlist",
    images: {
      posters: [{"path": "/kQA44KCjcI284f3uxCRAdiS9blt.jpg", "width": 770, "height": 1080, "language": "zh"}, {"path": "/dzEKynSeeXWPNaFCpYK7R92TVll.jpg", "width": 720, "height": 1080, "language": "zh"}],
      backdrops: [{"path": "/9uMWGlxHR3bpyhzKQLYL83m5puq.jpg", "width": 1920, "height": 1080, "language": null}, {"path": "/g5n1jTrfhhTf40iBKYp4prMK1Gn.jpg", "width": 1920, "height": 1080, "language": null}],
    },
  },
];

export function mediaDemoEntries(now = Date.now()): MediaEntry[] {
  return titles.map(({ work, status, progress, pinned, queried }, index) => {
    const updatedAt = now - (index + 1) * 60 * 60_000;
    return {
      id: randomUUID(), revision: randomUUID(), demo: true, work, status, progress: progress ?? null,
      pinned: pinned === true, lastQueriedAt: queried ? updatedAt : null, updatedAt,
    };
  });
}

export function mediaDemoFor(ref: MediaRef) {
  return titles.find(({ work }) => work.kind === ref.kind && work.tmdbId === ref.id);
}

export function matchingDemoWorks(query: string, kind?: MediaKind, year?: number) {
  const needle = mediaTitleKey(query);
  const matches = titles.flatMap(({ work }) => {
    if ((kind && work.kind !== kind) || (year && work.year !== year)) return [];
    const keys = [work.title, work.originalTitle ?? ""].map(mediaTitleKey);
    return keys.some((key) => key.includes(needle)) ? [{ work, exact: keys.includes(needle) }] : [];
  });
  return matches.length ? matches : undefined;
}
