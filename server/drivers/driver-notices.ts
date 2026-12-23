import type { ChatNoticeKey } from "../chat-notices.ts";

export type DriverNoticeKey = Extract<ChatNoticeKey,
  | "chat.notice.elicitationUrlDeclined"
  | "chat.notice.elicitationUrlDeclinedWithUrl"
  | "chat.notice.elicitationUrlDeclinedGeneric"
  | "chat.notice.elicitationUrlDeclinedGenericWithUrl"
  | "chat.notice.elicitationFormDeclinedOne"
  | "chat.notice.elicitationFormDeclinedMany"
  | "chat.notice.elicitationFormDeclinedOneMessage"
  | "chat.notice.elicitationFormDeclinedManyMessage"
  | "chat.notice.elicitationFormDeclinedGenericOne"
  | "chat.notice.elicitationFormDeclinedGenericMany"
  | "chat.notice.elicitationFormDeclinedGenericOneMessage"
  | "chat.notice.elicitationFormDeclinedGenericManyMessage"
  | "chat.notice.elicitationContinue"
  | "chat.notice.elicitationContinueGeneric"
  | "chat.notice.elicitationMessageGeneric"
  | "chat.notice.appAccessRequested"
  | "chat.notice.codexModelUnavailable"
  | "chat.notice.codexElicitationDeclined"
  | "chat.notice.codexElicitationDeclinedGeneric"
  | "chat.notice.usageLimitResets"
>;
