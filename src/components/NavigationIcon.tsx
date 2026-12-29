import {
  Bell, ChevronLeft, ChevronRight, CircleCheckBig, CirclePlus, Feather, Globe, House,
  Layers2, MessageCircle, Plug, Search, Settings, StickyNote, Workflow,
} from "lucide-react";

const icons = {
  back: ChevronLeft,
  forward: ChevronRight,
  search: Search,
  create: CirclePlus,
  conversation: MessageCircle,
  home: House,
  notes: Feather,
  website: Globe,
  note: StickyNote,
  todos: CircleCheckBig,
  automations: Workflow,
  workspace: Layers2,
  activity: Bell,
  settings: Settings,
  customApi: Plug,
};

export function NavigationIcon({ name, size = 16, className }: {
  name: keyof typeof icons;
  size?: number;
  className?: string;
}) {
  const Icon = icons[name];
  return <Icon data-navigation-icon={name} size={size} aria-hidden="true" className={className} />;
}
