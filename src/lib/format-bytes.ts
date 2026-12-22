import { intlLocale } from "./i18n";

const kilobytes = new Intl.NumberFormat(intlLocale(), { useGrouping: false, maximumFractionDigits: 1 });

export function formatBytes(bytes: number): string {
  return bytes < 1024 ? `${bytes} B` : `${kilobytes.format(bytes / 1024)} KB`;
}
