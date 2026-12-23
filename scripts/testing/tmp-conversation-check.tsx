import { createRoot } from "react-dom/client";
import { StoreProvider, useStore } from "../../src/state/store";
import { ChatView } from "../../src/components/ChatView";
import { GroupView } from "../../src/components/GroupView";
import { DesktopCapabilitiesProvider } from "../../src/components/DesktopCapabilities";
import { applySkin } from "../../src/lib/skins";
import "../../src/styles.css";
const params=new URLSearchParams(location.search);
function Fixture() {
  const { state } = useStore();
  const scene=params.get("scene");
  const chief=scene==="domi";
  const bot=state.bots.find(b=>chief?b.defaultBot:b.name==="小桃");
  const group=state.groups[0];
  return <div className="flex h-dvh flex-col bg-app text-ink">
    {scene==="group" ? group && <GroupView group={group} topBar /> : bot && <ChatView topBar bot={{...bot,name:chief?"多米":"小桃",...(!chief && {mascotBody:"tuanzi-mix-pink-bloom-plain",title:"写作助手",description:"从大纲到润色，陪你写完一篇文章。"}),messages:[]}} />}
  </div>;
}
applySkin(params.has("dark")?"midnight":"sheetmate");
if(params.has("reduced")) document.documentElement.dataset.reducedMotion="true"
createRoot(document.getElementById("root")!).render(<StoreProvider><DesktopCapabilitiesProvider><Fixture /></DesktopCapabilitiesProvider></StoreProvider>);
