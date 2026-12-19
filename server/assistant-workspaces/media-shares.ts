import type { MediaResource, MediaResourceSection } from "../../shared/media-library.ts";

interface CheckedPage {
  url: string;
  status: string;
  title?: string;
  excerpt?: string;
  httpStatus?: number;
}

const invalidShare = /(?:该|此|这个)?分享(?:的(?:文件|内容)|链接)?(?:已经|已被|已|被)(?:分享者|发布者|原作者)?(?:删除|取消|失效|过期|屏蔽|封禁)|(?:分享者|发布者)(?:已)?(?:删除|取消)了?(?:分享|文件)|分享(?:的文件|内容|链接)(?:不存在|已被(?:删除|清空))|文件已被分享者删除|该文件已禁止访问|分享已到期|暂无文件|文件夹为空|没有任何文件|^(?:这是一个)?空文件夹$/;
const filesPresent = /共\s*[1-9]\d*\s*(?:个文件|项)|\d+(?:\.\d+)?\s*(?:GB|MB|KB)\b/i;

export function shareStatus(page?: CheckedPage): "invalid" | "present" | "unconfirmed" {
  if (page?.httpStatus === 404 || page?.httpStatus === 410) return "invalid";
  if (page?.status !== "reachable") return "unconfirmed";
  const text = [page.title, page.excerpt].filter(Boolean).join("\n");
  if (filesPresent.test(text) && /文件名|个文件|文件夹/.test(text)) return "present";
  if (text.split(/[。！？\n]/).some(line => !/如果|若|如遇|可能|怎么办/.test(line) && invalidShare.test(line))) return "invalid";
  return "unconfirmed";
}

export async function filterDriveShares(section: MediaResourceSection, limit: number,
  checkPages: (urls: string[], signal: AbortSignal) => Promise<CheckedPage[]>, caller?: AbortSignal): Promise<MediaResourceSection> {
  if (section.status !== "ready" || !section.items.length) return section;
  const budget = AbortSignal.timeout(32_000);
  const signal = caller ? AbortSignal.any([caller, budget]) : budget;
  const items: MediaResource[] = [];
  let filteredInvalid = 0;
  for (let offset = 0; offset < section.items.length && items.length < limit;) {
    caller?.throwIfAborted();
    const batch = section.items.slice(offset, offset + Math.min(8, limit - items.length));
    offset += batch.length;
    const pages = signal.aborted ? [] : await checkPages(batch.map(item => item.url), signal).catch((error: unknown) => {
      if (!budget.aborted || caller?.aborted) throw error;
      return [];
    });
    caller?.throwIfAborted();
    const byUrl = new Map(pages.map(page => [page.url, page]));
    for (const item of batch) {
      const status = shareStatus(byUrl.get(item.url));
      if (status === "invalid") filteredInvalid++;
      else {
        const evidence = byUrl.get(item.url)?.excerpt?.trim().slice(0, 220);
        items.push({ ...item, shareStatus: status, ...(status === "unconfirmed" && evidence && { shareNote: evidence }) });
      }
    }
  }
  return { ...section, items, ...(filteredInvalid && { filteredInvalid }) };
}
