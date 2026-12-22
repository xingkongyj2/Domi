import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type DragEvent,
  type FormEvent,
  type KeyboardEvent as ReactKeyboardEvent,
} from "react";
import { ArrowRight, Camera, Loader2, Pause, Play, Shuffle } from "lucide-react";

import { usePrefersReducedMotion } from "@/components/mascot-clock";
import { profilePhotoFileProblem, profilePhotoSizeProblem } from "@/components/ProfileSettings";
import { DomiWordmark } from "@/components/SidebarSimpleTop";
import { WindowOverlayChrome } from "@/components/WindowCaptionButtons";
import { cn } from "@/lib/cn";
import { imageAttachmentFromFile } from "@/lib/composer-attachments";
import { t } from "@/lib/i18n";
import { firstRunPatch, showWelcome } from "@/lib/onboarding";
import { cropPhotoToAvatarFile, renderPresetAvatarFile } from "@/lib/profile-avatar-presets";
import { isProfileComplete, profileOnboardingDue } from "@/lib/profile-onboarding";
import type { WelcomeViewer } from "@/lib/onboarding";
import { useActiveLocale } from "@/lib/use-active-locale";
import { api, useStore, type ConfigStatus } from "@/state/store";
import { botAvatarUrlFromStoredPath } from "../../../shared/bot-avatar";
import { FirstMeetScene, type FirstMeetTheme } from "./FirstMeetScene";
import firstMeet from "./art/first-meet.svg";

const portraits = Object.values(import.meta.glob<string>("./art/avatar*.webp", { eager: true, import: "default" }));

type PhotoDraft = {
  file: File;
  previewUrl: string;
  zoom: number;
};

type AvatarSource =
  | { kind: "preset"; index: number }
  | { kind: "existing"; url: string }
  | { kind: "photo"; draft: PhotoDraft };

const FOCUSABLE =
  'a[href], button:not([disabled]), input:not([disabled]), textarea:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])';

const EXIT_MS = 220;

function trapTab(event: ReactKeyboardEvent<HTMLElement>, root: HTMLElement | null): void {
  if (event.key !== "Tab" || !root) return;
  const focusable = Array.from(root.querySelectorAll<HTMLElement>(FOCUSABLE)).filter((el) => el.getClientRects().length > 0);
  if (!focusable.length) return;
  const first = focusable[0]!;
  const last = focusable[focusable.length - 1]!;
  if (event.shiftKey && (document.activeElement === first || document.activeElement === root)) {
    event.preventDefault();
    last.focus();
  } else if (!event.shiftKey && document.activeElement === last) {
    event.preventDefault();
    first.focus();
  }
}

async function readPhotoDimensions(file: File): Promise<{ width: number; height: number }> {
  const url = URL.createObjectURL(file);
  try {
    return await new Promise<{ width: number; height: number }>((resolve, reject) => {
      const img = new Image();
      img.onload = () => {
        if (img.naturalWidth > 0 && img.naturalHeight > 0) {
          resolve({ width: img.naturalWidth, height: img.naturalHeight });
        } else {
          reject(new Error("invalid-image"));
        }
      };
      img.onerror = () => reject(new Error("invalid-image"));
      img.src = url;
    });
  } finally {
    URL.revokeObjectURL(url);
  }
}

function initialAvatarSource(avatarUrl: string | undefined): AvatarSource {
  const url = avatarUrl?.trim();
  return url ? { kind: "existing", url } : { kind: "preset", index: 0 };
}

export function ProfileOnboarding({ onComplete }: { onComplete: () => void }) {
  const locale = useActiveLocale();
  const { state, dispatch } = useStore();
  const reduced = usePrefersReducedMotion();
  const initialProfile = state.config?.profile;

  const [name, setName] = useState(() => initialProfile?.name?.trim() ?? "");
  const [avatar, setAvatar] = useState<AvatarSource>(() => initialAvatarSource(initialProfile?.avatarUrl));
  const [theme] = useState<FirstMeetTheme>(() => Math.random() < 0.5 ? "sunlight" : "group");
  const [paused, setPaused] = useState(false);
  const [dragActive, setDragActive] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [leaving, setLeaving] = useState(false);

  const rootRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const previewUrlRef = useRef<string | null>(null);

  useEffect(() => showWelcome(), []);

  useEffect(() => {
    rootRef.current?.focus({ preventScroll: true });
  }, []);

  useEffect(
    () => () => {
      if (previewUrlRef.current) URL.revokeObjectURL(previewUrlRef.current);
    },
    [],
  );

  const nextAvatar = () => {
    setError(null);
    if (previewUrlRef.current) {
      URL.revokeObjectURL(previewUrlRef.current);
      previewUrlRef.current = null;
    }
    setAvatar((current) => ({
      kind: "preset",
      index: current.kind === "preset" ? (current.index + 1) % portraits.length : 0,
    }));
  };

  const setPhotoDraft = useCallback((draft: PhotoDraft) => {
    if (previewUrlRef.current && previewUrlRef.current !== draft.previewUrl) {
      URL.revokeObjectURL(previewUrlRef.current);
    }
    previewUrlRef.current = draft.previewUrl;
    setAvatar({ kind: "photo", draft });
  }, []);

  const handlePickFile = useCallback(
    (file: File | undefined) => {
      if (!file) return;
      setError(null);
      const fileProblem = profilePhotoFileProblem(file);
      if (fileProblem) {
        setError(t(fileProblem));
        return;
      }
      void readPhotoDimensions(file).then(
        ({ width, height }) => {
          const sizeProblem = profilePhotoSizeProblem(width, height);
          if (sizeProblem) {
            setError(t(sizeProblem));
            return;
          }
          setPhotoDraft({ file, previewUrl: URL.createObjectURL(file), zoom: 1 });
        },
        () => setError(t("settings.profile.avatar.invalidType")),
      );
    },
    [setPhotoDraft],
  );

  const trimmedName = name.trim();
  const canSubmit = trimmedName.length > 0 && !saving && !leaving;

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (!canSubmit) return;
    setSaving(true);
    setError(null);
    try {
      let avatarUrl: string;
      if (avatar.kind === "existing") {
        avatarUrl = avatar.url;
      } else {
        const avatarFile =
          avatar.kind === "photo"
            ? await cropPhotoToAvatarFile(avatar.draft.file, avatar.draft.zoom)
            : await renderPresetAvatarFile(portraits[avatar.index]);
        const uploaded = await imageAttachmentFromFile(avatarFile);
        const storedUrl = uploaded ? botAvatarUrlFromStoredPath(uploaded.path) : null;
        if (!storedUrl) throw new Error("avatar-upload-failed");
        avatarUrl = storedUrl;
      }

      const nextProfile = {
        name: trimmedName,
        avatarUrl,
      };
      const onboardingPatch = !state.config?.onboarding?.completedAt
        ? firstRunPatch(state.config?.onboarding, new Date())
        : undefined;
      const updated = await api<ConfigStatus>("/api/config", {
        method: "PUT",
        body: JSON.stringify({ profile: nextProfile, ...onboardingPatch }),
        timeoutMs: 15_000,
      });
      dispatch({ type: "configStatus", config: updated });
      dispatch({ type: "profileSaved", profile: updated.profile ?? nextProfile });
      setLeaving(true);
      if (reduced || !rootRef.current) {
        onComplete();
      } else {
        rootRef.current.animate(
          [
            { opacity: 1, transform: "scale(1)" },
            { opacity: 0, transform: "scale(0.985)" },
          ],
          { duration: EXIT_MS, easing: "cubic-bezier(0.22, 1, 0.36, 1)", fill: "forwards" },
        );
        setTimeout(onComplete, EXIT_MS);
      }
    } catch {
      setError(t("profileOnboarding.saveError"));
      setSaving(false);
    }
  };

  const handleDrop = (event: DragEvent) => {
    event.preventDefault();
    setDragActive(false);
    const file = event.dataTransfer.files?.[0];
    if (file && !saving) handlePickFile(file);
  };

  const handleKeyDown = (event: ReactKeyboardEvent<HTMLDivElement>) => {
    if (event.key === "Escape") {
      event.preventDefault();
      return;
    }
    trapTab(event, rootRef.current);
  };

const portrait = avatar.kind === "photo" ? avatar.draft.previewUrl : avatar.kind === "existing" ? avatar.url : portraits[avatar.index];
  const pauseLabel = paused ? t("profileOnboarding.play") : t("profileOnboarding.pause");

  return (
    <div
      ref={rootRef}
      role="dialog"
      aria-modal="true"
      aria-label={t("profileOnboarding.title")}
      tabIndex={-1}
      data-profile-onboarding={theme}
      data-paused={paused || reduced}
      onKeyDown={handleKeyDown}
      className={cn("onboarding-stage fixed inset-0 z-50 overflow-y-auto outline-none", leaving && "pointer-events-none")}
    >
      <WindowOverlayChrome />
      <FirstMeetScene theme={theme} />
      <div data-profile-onboarding-brand="" className="first-meet-brand absolute select-none">
        <DomiWordmark className="block w-full" />
        <svg className="w-full overflow-visible" viewBox="0 0 141 16" aria-hidden="true">
          <path d="M8 1Q65 27 135 -1" stroke="currentColor" strokeWidth="5" strokeLinecap="round" fill="none" />
        </svg>
      </div>
      {!reduced && (
        <button
          type="button"
          aria-label={pauseLabel}
          title={pauseLabel}
          onClick={() => setPaused((current) => !current)}
          className="first-meet-pause first-meet-tool absolute"
        >
          {paused ? <Play size={16} aria-hidden="true" /> : <Pause size={16} aria-hidden="true" />}
        </button>
      )}
      <div className="first-meet-content relative grid min-h-full place-items-center px-5">
        <form
          onSubmit={(event) => void handleSubmit(event)}
          className="first-meet-form flex w-full flex-col items-center text-center"
        >
          <h1 className="first-meet-title relative font-semibold tracking-[-0.01em]">
            {locale === "zh" ? <img src={firstMeet} alt={t("profileOnboarding.greeting")} /> : t("profileOnboarding.greeting")}
            <svg viewBox="0 0 40 40" fill="none" className="absolute" aria-hidden="true">
              <path d="M5 20Q5 12 9 6M15 23Q19 16 26 13M21 32Q26 29 34 30" stroke="currentColor" strokeWidth="4.7" strokeLinecap="round" />
            </svg>
          </h1>
          <div className="first-meet-portrait relative">
            <button
              type="button"
              data-profile-avatar-stage=""
              aria-label={t("profileOnboarding.uploadAria")}
              onClick={() => fileInputRef.current?.click()}
              disabled={saving}
              onDragOver={(event) => {
                if (event.dataTransfer.types.includes("Files")) {
                  event.preventDefault();
                  setDragActive(true);
                }
              }}
              onDragLeave={() => setDragActive(false)}
              onDrop={handleDrop}
              className={cn("size-full rounded-full", dragActive && "ring-2 ring-focus")}
            >
              <span key={portrait} className="block size-full overflow-hidden rounded-full">
                <img
                  src={portrait}
                  draggable={false}
                  alt=""
                  className="size-full object-cover"
                  style={avatar.kind === "photo" ? { transform: `scale(${avatar.draft.zoom})` } : undefined}
                />
              </span>
            </button>
            <button
              type="button"
              data-profile-avatar-next=""
              aria-label={t("profileOnboarding.nextAvatar")}
              title={t("profileOnboarding.nextAvatar")}
              onClick={nextAvatar}
              disabled={saving}
              className="first-meet-tool absolute bottom-1 -start-1.5"
            >
              <Shuffle size={18} aria-hidden="true" />
            </button>
            <button
              type="button"
              data-profile-avatar-upload=""
              aria-label={t("profileOnboarding.uploadAria")}
              title={t("profileOnboarding.uploadAria")}
              onClick={() => fileInputRef.current?.click()}
              disabled={saving}
              className="first-meet-tool absolute bottom-1 -end-1.5"
            >
              <Camera size={18} aria-hidden="true" />
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/png,image/jpeg,image/gif,image/webp"
              hidden
              onChange={(event) => {
                const file = event.target.files?.[0];
                event.currentTarget.value = "";
                handlePickFile(file);
              }}
            />
          </div>
          {avatar.kind === "photo" && (
            <input
              type="range"
              aria-label={t("profileOnboarding.zoomLabel")}
              min="1"
              max="2.5"
              step="0.05"
              disabled={saving}
              value={avatar.draft.zoom}
              onChange={(event) => setPhotoDraft({ ...avatar.draft, zoom: Number(event.target.value) })}
              className="first-meet-zoom mb-4 w-36 accent-ink"
            />
          )}
          <input
            dir="auto"
            type="text"
            autoComplete="name"
            maxLength={80}
            aria-label={t("profileOnboarding.nameLabel")}
            value={name}
            readOnly={saving}
            onChange={(event) => {
              setName(event.target.value);
              setError(null);
            }}
            placeholder={t("profileOnboarding.namePlaceholder")}
            className="onboarding-name-input w-full rounded-full px-5 text-center font-medium placeholder:font-normal"
          />
          {error && (
            <p role="alert" className="mt-3 text-center text-[12px] leading-4 text-danger">
              {error}
            </p>
          )}
          <button
            type="submit"
            data-profile-onboarding-submit=""
            disabled={!canSubmit}
            className="ui-button ui-button-lg ui-button-pill ui-button-primary mt-3.5 w-full justify-center gap-2"
          >
            {saving ? (
              <>
                <Loader2 size={17} className="animate-spin motion-reduce:animate-none" aria-hidden="true" />
                <span>{t("profileOnboarding.saving")}</span>
              </>
            ) : (
              <>
                <span>{t("profileOnboarding.submit")}</span>
                <ArrowRight size={19} className="rtl:-scale-x-100" aria-hidden="true" />
              </>
            )}
          </button>
        </form>
      </div>
    </div>
  );
}


/**
 * Evaluates profile completeness at app startup (after WelcomeGate settles):
 * - If name or avatar is missing on launch, latches the onboarding gate open until completed.
 * - If already complete on launch, stays closed for this session so mid-session Settings edits never hijack the screen;
 *   leaving the profile incomplete will prompt again on the next launch.
 */
export function ProfileOnboardingGate({ viewer }: { viewer: WelcomeViewer | null }) {
  const { state } = useStore();
  const [gateState, setGateState] = useState<"pending" | "required" | "done">("pending");
  const remoteClient = false;

  const waitingForWelcome = Boolean(viewer && state.config && state.welcomeOpen);

  const dueNow = profileOnboardingDue(state.config, {
    viewer,
    remoteClient,
    welcomeOpen: state.welcomeOpen,
  });

  useEffect(() => {
    if (!viewer || !state.config || waitingForWelcome) return;
    if (gateState === "pending") {
      setGateState(dueNow ? "required" : "done");
    } else if (gateState === "required" && isProfileComplete(state.config.profile)) {
      setGateState("done");
    }
  }, [viewer, state.config, waitingForWelcome, dueNow, gateState]);

  const active = !waitingForWelcome && (gateState === "required" || (gateState === "pending" && dueNow));
  if (!active) return null;

  return <ProfileOnboarding onComplete={() => setGateState("done")} />;
}
