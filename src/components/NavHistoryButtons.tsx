import { ArrowLeft, ArrowRight } from "lucide-react";
import { t } from "@/lib/i18n";
import { useNavigationHistoryControls } from "@/lib/navigation-history";
import { useActiveLocale } from "@/lib/use-active-locale";

export function NavHistoryButtons({ buttonClassName }: { buttonClassName: string }) {
  useActiveLocale();
  const { canGoBack, canGoForward, goBack, goForward } = useNavigationHistoryControls();
  return (
    <div role="group" aria-label={t("chat.navigation")} className="flex shrink-0 items-center gap-0.5">
      <button
        type="button"
        data-nav-back=""
        disabled={!canGoBack}
        onClick={goBack}
        aria-label={t("chat.navigationBack")}
        title={t("chat.navigationBack")}
        className={buttonClassName}
      >
        <ArrowLeft size={15} aria-hidden="true" className="rtl:-scale-x-100" />
      </button>
      <button
        type="button"
        data-nav-forward=""
        disabled={!canGoForward}
        onClick={goForward}
        aria-label={t("chat.navigationForward")}
        title={t("chat.navigationForward")}
        className={buttonClassName}
      >
        <ArrowRight size={15} aria-hidden="true" className="rtl:-scale-x-100" />
      </button>
    </div>
  );
}
