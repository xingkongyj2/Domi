import { ArrowUpRight } from "lucide-react";
import { useState } from "react";
import { mediaResourceUrl, type MediaResourceSection, type MediaResourceResults as Results } from "../../../../shared/media-library";
import { CONTENT_CARD } from "@/components/elevated";
import { cn } from "@/lib/cn";
import { t } from "@/lib/i18n";

const initialRows = 5;
const sources = {
  online: {
    title: "mediaLibrary.resources.online",
    name: "未知搜索",
    searchUrl: (query: string) => "https://projext.run/search/" + encodeURIComponent(query),
  },
  drives: {
    title: "mediaLibrary.resources.drives",
    name: "PanHunt",
    searchUrl: (query: string) => "https://panhunt.com/search?" + new URLSearchParams({ q: query }),
  },
} as const;

function unavailableMessage(section: Extract<MediaResourceSection, { status: "unavailable" }>) {
  switch (section.reason) {
    case "http": return t("mediaLibrary.resources.httpError", { status: section.httpStatus });
    case "timeout": return t("mediaLibrary.resources.timeout");
    case "response": return t("mediaLibrary.resources.responseError");
    case "network": return t("mediaLibrary.resources.networkError");
    default: return t("mediaLibrary.resources.unavailable");
  }
}

function ResourceList({ source, query, section }: {
  source: keyof typeof sources;
  query: string;
  section?: MediaResourceSection;
}) {
  const [expanded, setExpanded] = useState(false);
  const { title, name, searchUrl } = sources[source];
  const items = section?.status === "ready"
    ? section.items.flatMap((item) => {
      const url = mediaResourceUrl(item.url);
      return url ? [{ ...item, url: url.href }] : [];
    })
    : [];
  const status = !section ? t("mediaLibrary.resources.loading")
    : section.status === "rateLimited" ? t("mediaLibrary.resources.rateLimited")
    : section.status === "unavailable" ? unavailableMessage(section)
    : items.length === 0 ? t("mediaLibrary.resources.empty") : null;

  return (
    <section className={cn(CONTENT_CARD, "min-w-0 px-4 py-3")} aria-label={t(title)} aria-busy={!section}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-sm font-medium text-ink">{t(title)}</h3>
        <a href={searchUrl(query)} target="_blank" rel="noopener noreferrer"
          className="inline-flex min-h-8 items-center gap-1 rounded-md text-xs text-ink-secondary hover:text-ink focus-visible:outline-2 focus-visible:outline-focus touch:min-h-10">
          {name}<ArrowUpRight size={14} aria-hidden="true" />
        </a>
      </div>
      {status ? <p role="status" className="py-3 text-sm text-ink-secondary">{status}</p> : (
        <>
          <ul className="divide-y divide-ink/[0.06]">
            {items.slice(0, expanded ? items.length : initialRows).map((item) => (
              <li key={item.url} className="py-2">
                <a href={item.url} target="_blank" rel="noopener noreferrer"
                  className="group flex min-h-9 items-start justify-between gap-3 rounded-md text-ink focus-visible:outline-2 focus-visible:outline-focus touch:min-h-10">
                  <span className="min-w-0">
                    <span className="block break-words text-sm font-medium group-hover:underline" dir="auto">{item.title}</span>
                    <span className="block break-words text-xs text-ink-secondary">
                      {item.provider}{item.accessCode && ` · ${t("mediaLibrary.resources.accessCode", { code: item.accessCode })}`}
                    </span>
                  </span>
                  <ArrowUpRight size={16} aria-hidden="true" className="mt-0.5 shrink-0 text-ink-secondary" />
                </a>
              </li>
            ))}
          </ul>
          {items.length > initialRows && (
            <button type="button" aria-expanded={expanded} className="ui-button ui-button-sm mt-2"
              onClick={() => setExpanded((value) => !value)}>
              {t(expanded ? "mediaLibrary.resources.collapse" : "mediaLibrary.resources.expand")}
            </button>
          )}
        </>
      )}
    </section>
  );
}

const unavailable = { status: "unavailable" } as const;

export function MediaResourceResults({ query, results, failed }: { query: string; results?: Results; failed?: boolean }) {
  return (
    <div className="grid grid-cols-1 items-start gap-3 @2xl:grid-cols-2">
      <ResourceList source="online" query={query} section={failed ? unavailable : results?.online} />
      <ResourceList source="drives" query={query} section={failed ? unavailable : results?.drives} />
    </div>
  );
}
