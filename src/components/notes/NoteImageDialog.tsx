import { closeImageDialog$, imageDialogState$, imageUploadState$, saveImage$, useCellValue, usePublisher, type SaveImageParameters } from "@mdxeditor/editor";
import { useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useModalDialog } from "@/hooks/use-modal-dialog";
import { t } from "@/lib/i18n";
import { noteImageUrl } from "./note-media";

export function NoteImageDialog() {
  const state = useCellValue(imageDialogState$);
  if (state.type === "inactive") return null;
  return <ImageForm initial={state.type === "editing" ? state.initialValues : {}} />;
}

function ImageForm({ initial }: { initial: SaveImageParameters }) {
  const modal = useRef<HTMLDivElement>(null);
  const close = usePublisher(closeImageDialog$);
  const save = usePublisher(saveImage$);
  const status = useCellValue(imageUploadState$);
  const [file, setFile] = useState<FileList>();
  const [url, setUrl] = useState(initial.src ?? "");
  const [alt, setAlt] = useState(initial.altText ?? "");
  const [title, setTitle] = useState(initial.title ?? "");
  const busy = status === "uploading";
  const disabled = busy || (!file?.length && !noteImageUrl(url.trim()));
  useModalDialog(modal, close);
  return createPortal(
    <div className="ui-scrim fixed inset-0 z-[85] flex items-center justify-center p-4"
      onMouseDown={(event) => { if (event.currentTarget === event.target) close(); }}>
      <div ref={modal} role="dialog" aria-label={t("notes.format.image")} aria-modal="true" tabIndex={-1}
        className="ui-modal max-h-[90dvh] w-full max-w-md overflow-y-auto p-5">
        <h2 className="mb-4 text-[17px] font-semibold">{t("notes.format.image")}</h2>
        <form className="space-y-3 text-[13px]" onSubmit={(event) => {
          event.preventDefault();
          if (!disabled) save({ file, src: url.trim(), title, altText: alt });
        }}>
          <label className="block">{t("notes.imageFile")}
            <input type="file" accept="image/jpeg,image/png,image/gif,image/webp" disabled={busy}
              className="mt-1 block w-full truncate file:me-2 file:rounded-lg file:bg-control file:px-3 file:py-2"
              onChange={(event) => setFile(event.target.files ?? undefined)} />
          </label>
          <label className="block">{t("notes.imageUrl")}
            <input className="notes-folder-name mt-1 w-full" dir="ltr" value={url} disabled={busy || !!file?.length}
              placeholder="https://" onChange={(event) => setUrl(event.target.value)} />
          </label>
          <label className="block">{t("notes.imageAlt")}
            <input className="notes-folder-name mt-1 w-full" dir="auto" value={alt} disabled={busy} onChange={(event) => setAlt(event.target.value)} />
          </label>
          <label className="block">{t("notes.imageTitle")}
            <input className="notes-folder-name mt-1 w-full" dir="auto" value={title} disabled={busy} onChange={(event) => setTitle(event.target.value)} />
          </label>
          {status === "error" && <p role="alert" className="text-danger">{t("notes.imageError")}</p>}
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" className="ui-button" onClick={() => close()}>{t("common.cancel")}</button>
            <button type="submit" className="ui-button ui-button-primary" disabled={disabled}>{t(busy ? "notes.uploading" : "common.save")}</button>
          </div>
        </form>
      </div>
    </div>, document.body,
  );
}
