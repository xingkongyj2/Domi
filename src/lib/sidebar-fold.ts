/** The side panels open beside the chat, and which of them are 320px wide or less. */
export interface OpenSidePanels {
  /** A remote client's bot panel is 400 wide. */
  remoteClient: boolean;
  bot: boolean;
  /** A room's panel, 320 in both modes. */
  room: boolean;
  /** The inbox: 320 in Simple, 380 in Advanced, wider still when widened. */
  inbox: boolean;
  inboxWide: boolean;
  /** Notifications, 300. */
  notifications: boolean;
  /** Computer (360 and up), Inspector (up to 460), Activity (400), Fork (360). */
  wide: boolean;
}

export function anySidePanel(panels: OpenSidePanels): boolean {
  return panels.bot || panels.room || panels.inbox || panels.notifications || panels.wide;
}

function localBotPanel(panels: OpenSidePanels): boolean {
  return panels.bot && !panels.remoteClient;
}

export function panelsMovingSidebar(panels: OpenSidePanels): OpenSidePanels {
  return localBotPanel(panels) ? { ...panels, bot: false } : panels;
}

export function botPanelFloats(panels: OpenSidePanels, fits: boolean): boolean {
  return localBotPanel(panels) && !fits;
}
