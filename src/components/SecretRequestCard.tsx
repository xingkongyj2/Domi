import { useState, type FormEvent } from "react";
import { ExternalLink, KeyRound, Loader2, LockKeyhole, RefreshCw, X } from "lucide-react";

import { credentialResumeOutcome, credentialSaveRequest, desktopCredentialSlot } from "../../shared/credential-request";
import { cn } from "@/lib/cn";
import { activeLocale, t } from "@/lib/i18n";
import { api, useStore, type Bot, type ConfigStatus, type Message } from "@/state/store";
import { ASK_FIELD, askPrimary, ASK_QUIET_BUTTON, AskCard, AskSettledLine, returnFocusToComposer } from "./AskCard";
import { productName } from "@/lib/brand";
import { desktopStore } from "./keys/key-save";

// Security: the value goes straight to the host's settings, never into the chat.

export function SecretRequestCard({
  botId,
  color,
  threadId,
  message,
}: {
  botId: string;
  botName?: string;
  color?: Bot["color"];
  threadId: string;
  message: Message;
}) {
  const { dispatch } = useStore();
  const secret = message.secret!;
  const label = secret.label;
  const placeholder = secret.placeholder;
  const localize = activeLocale() !== "en";
  const parts = secret.descriptionParts;
  const suppliedDescription = localize && parts
    ? [t(parts.baseCode), parts.reason, t("server.connect.secretNeverRead", { bot: parts.bot })].filter(Boolean).join(" ")
    : secret.description;
  const [value, setValue] = useState("");
  const [saving, setSaving] = useState(false);
  const [savedLocally, setSavedLocally] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);
  const endpoint = `/api/bots/${encodeURIComponent(botId)}/secret-cards/${encodeURIComponent(message.id)}`;
  const error = localError ?? secret.error;
  const outcome = credentialResumeOutcome(secret);
  const provided = outcome === "provided";
  const declined = outcome === "dismissed";
  const superseded = secret.superseded === true;
  const stopped = secret.stopped === true;
  const description = superseded
    ? t("chat.secret.superseded")
    : provided
    ? stopped
      ? t("chat.secret.saved")
      : secret.resumed
      ? t("chat.secret.savedContinuing")
      : t("chat.secret.savedWaiting")
    : declined
      ? t("chat.secret.declined", { app: productName() })
      : suppliedDescription;
  const footerLabel = stopped
    ? t("chat.secret.stopped")
    : declined
    ? t("chat.secret.declinedFailed")
    : secret.resumed
      ? t("chat.secret.resumedWithout")
      : error
        ? t("chat.secret.resumeFailed")
        : t("chat.secret.waiting");

  if (declined && (secret.resumed || !error)) return null;

  const notifyProvided = async () => {
    await api(`${endpoint}/provided`, {
      method: "POST",
      body: JSON.stringify({ threadId }),
    });
  };

  const retryResume = async () => {
    if (saving) return;
    setSaving(true);
    setLocalError(null);
    try {
      await api(`${endpoint}/resume`, {
        method: "POST",
        body: JSON.stringify({ threadId }),
      });
    } catch (error) {
      setLocalError(error instanceof Error ? error.message : String(error));
    } finally {
      setSaving(false);
    }
  };

  const save = async (event?: FormEvent) => {
    event?.preventDefault();
    if (saving || (!value.trim() && !savedLocally)) return;
    setSaving(true);
    setLocalError(null);
    try {
      if (!savedLocally && secret.target !== "customSecret") {
        const next = value.trim();
        const target = secret.target;
        const request = credentialSaveRequest(target, next);
        const slot = desktopCredentialSlot(target);
        const store = slot && slot !== "boxToken" ? desktopStore(slot) : null;
        const status: ConfigStatus = store
          ? await store(next, target === "anthropicApiKey" ? { everyClaudeBot: false } : undefined)
          : await api(request.path, { method: request.method, body: JSON.stringify(request.body) });
        dispatch({ type: "configStatus", config: status });
        setValue("");
        setSavedLocally(true);
      }
      await notifyProvided();
      returnFocusToComposer();
    } catch (error) {
      setLocalError(error instanceof Error ? error.message : String(error));
    } finally {
      setSaving(false);
    }
  };

  const dismiss = () => {
    void api(`${endpoint}/dismiss`, {
      method: "POST",
      body: JSON.stringify({ threadId }),
    }).catch(() => {});
  };

  if (superseded) {
    return (
      <AskSettledLine icon={<X size={13} />} ariaLabel={label}>
        <span className="text-ink-secondary" title={description}>{label}</span>
        <span> · {t("chat.secret.supersededShort")}</span>
      </AskSettledLine>
    );
  }

  if (stopped && !provided) {
    return (
      <AskSettledLine icon={<X size={13} />} ariaLabel={label}>
        <span className="text-ink-secondary" title={suppliedDescription}>{label}</span>
        <span> · {t("chat.secret.stopped")}</span>
      </AskSettledLine>
    );
  }

  if (provided || declined) {
    const retry = !secret.resumed && !stopped && error ? (
      <button type="button" onClick={() => void retryResume()} disabled={saving} className={cn(ASK_QUIET_BUTTON, "text-accent-text")}>
        {saving ? <Loader2 size={14} className="animate-spin" /> : <RefreshCw size={14} />}
        {t("common.tryAgain")}
      </button>
    ) : undefined;
    return (
      <AskSettledLine
        ariaLabel={label}
        icon={secret.resumed || stopped
          ? undefined
          : declined
            ? <X size={13} className="text-danger" />
            : error
              ? <KeyRound size={13} />
              : <Loader2 size={13} className="animate-spin" />}
        action={retry}
        detail={error && <p role="alert" className="ms-[19px] mt-1 text-[12px] text-danger">{error}</p>}
      >
        <span className="text-ink-secondary" title={description}>{provided ? t("chat.secret.labelSaved", { label }) : label}</span>
        <span className={declined ? "text-danger" : undefined}> · {footerLabel}</span>
      </AskSettledLine>
    );
  }

  return (
    <AskCard
      ariaLabel={label}
      icon={<KeyRound size={15} />}
      title={label}
      explanation={description}
      onDismiss={dismiss}
      dismissLabel={t("notice.notNow")}
      stays
    >
      <form onSubmit={(event) => void save(event)}>
        <div className="flex flex-wrap items-center gap-2">
          <input
            type="password"
            autoComplete="new-password"
            spellCheck={false}
            dir="ltr"
            value={value}
            onChange={(event) => setValue(event.target.value)}
            placeholder={placeholder}
            disabled={saving || savedLocally}
            aria-label={label}
            className={cn(ASK_FIELD, "min-w-[10rem] flex-1")}
          />
          <button type="submit" disabled={saving || (!value.trim() && !savedLocally)} {...askPrimary(color)}>
            {saving ? <Loader2 size={14} className="animate-spin" /> : <LockKeyhole size={14} />}
            {t(savedLocally ? "chat.secret.continue" : "chat.secret.save")}
          </button>
        </div>
        <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[12px] text-ink-tertiary">
          <span className="flex items-center gap-1">
            <LockKeyhole size={11} />{" "}
            {t("chat.secret.storedHint", { app: productName() })}
          </span>
          {secret.helpUrl && (
            <a
              href={secret.helpUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-accent-text hover:underline"
            >
              {t("chat.secret.whereToGet")} <ExternalLink size={11} />
            </a>
          )}
        </div>
      </form>
      {error && <p role="alert" className="mt-2 text-[12px] text-danger">{error}</p>}
    </AskCard>
  );
}
