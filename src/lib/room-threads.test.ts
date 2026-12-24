import { describe, expect, it } from "vitest";
import { browserConversationActive, busyPlaceOf, emptyRoomThread, roomQueueLabel, roomSpeakerIds, roomThreadAttention, roomThreadOfSpeaker, roomThreadQueue, roomThreadSpeakerId, roomThreadWorking, roomThreadsWorkingElsewhere } from "./room-threads";
import type { Group } from "@/state/store";

type Room = Pick<Group, "threadId" | "working" | "busyBotId" | "tasks">;

describe("room thread state", () => {
  // The open thread idles while two others run: the room flag counts every thread, busyBotId only the open one's.
  const room: Room = {
    threadId: "open",
    working: true,
    busyBotId: null,
    tasks: [
      { threadId: "open", title: "Open", createdAt: 1, working: false, busyBotId: null },
      { threadId: "goal", title: "Goal", createdAt: 2, working: true, busyBotId: null },
      { threadId: "draft", title: "Draft", createdAt: 3, working: true, busyBotId: "pixel" },
    ],
  };

  it("identifies the empty group page by the selected thread's work and messages", () => {
    expect(emptyRoomThread({ ...room, messages: [] })).toBe(true);
    expect(emptyRoomThread({ ...room, threadId: "goal", messages: [] })).toBe(false);
    expect(emptyRoomThread({ ...room, messages: [{ id: "m1", role: "user", kind: "text", text: "Hello", at: 1 }] })).toBe(false);
  });

  it("reads each thread's own work and speaker, not the room's", () => {
    expect(roomThreadWorking(room, "open")).toBe(false);
    expect(roomThreadWorking(room, "goal")).toBe(true);
    expect(roomThreadWorking(room, "draft")).toBe(true);
    expect(roomThreadSpeakerId(room, "open")).toBeNull();
    expect(roomThreadSpeakerId(room, "draft")).toBe("pixel");
    expect(roomThreadsWorkingElsewhere(room)).toBe(2);
  });

  it("lists every member speaking anywhere in the room once, the open thread's first", () => {
    expect(roomSpeakerIds(room)).toEqual(["pixel"]);
    expect(roomSpeakerIds({
      ...room,
      busyBotId: "scout",
      tasks: [
        { threadId: "open", title: "Open", createdAt: 1, working: true, busyBotId: "scout" },
        { threadId: "draft", title: "Draft", createdAt: 3, working: true, busyBotId: "pixel" },
      ],
    })).toEqual(["scout", "pixel"]);
  });

  it("falls back to the room's own fields for a server that ran one thread at a time", () => {
    const legacy: Room = {
      threadId: "open",
      working: true,
      busyBotId: "scout",
      tasks: [
        { threadId: "open", title: "Open", createdAt: 1 },
        { threadId: "other", title: "Other", createdAt: 2 },
      ],
    };
    expect(roomThreadWorking(legacy, "open")).toBe(true);
    expect(roomThreadWorking(legacy, "other")).toBe(false);
    expect(roomThreadSpeakerId(legacy, "open")).toBe("scout");
    expect(roomThreadSpeakerId(legacy, "other")).toBeNull();
    expect(roomThreadsWorkingElsewhere(legacy)).toBe(0);
    expect(roomThreadWorking({ threadId: "dm", working: true }, "dm")).toBe(true);
  });

  it("does not inherit room-level unread onto an empty new thread when other threads track unread", () => {
    const roomWithUnreadSibling = {
      threadId: "fresh",
      unread: true,
      working: false,
      busyBotId: null,
      tasks: [
        { threadId: "fresh", title: "New task", createdAt: 2 },
        { threadId: "other", title: "Other", createdAt: 1, unread: true },
      ],
    };
    expect(roomThreadAttention(roomWithUnreadSibling, roomWithUnreadSibling.tasks[0]!, []).unread).toBe(false);
    expect(roomThreadAttention(roomWithUnreadSibling, roomWithUnreadSibling.tasks[1]!, []).unread).toBe(true);
  });
});

describe("room queue labels", () => {
  const queue = [
    { botId: "scout", threadId: "open", state: "running" as const, position: 1, of: 3 },
    { botId: "pixel", threadId: "open", state: "queued" as const, position: 2, of: 3, waitingForBotId: "scout" },
    { botId: "ada", threadId: "other", state: "queued" as const, position: 2, of: 2 },
  ];

  it("lists only the open thread's waiting members and says on whom they wait", () => {
    const waiting = roomThreadQueue({ queue }, "open");
    expect(waiting.map((entry) => entry.botId)).toEqual(["pixel"]);
    expect(roomQueueLabel(waiting[0]!, (id) => (id === "scout" ? "Scout" : undefined))).toBe("排队中 · 等待Scout（第 2/3 个）");
    expect(roomQueueLabel(roomThreadQueue({ queue }, "other")[0]!, () => undefined)).toBe("排队中（第 2/2 个）");
    expect(roomThreadQueue({}, "open")).toEqual([]);
  });

  it("says where a waiting member is busy, by a name this viewer can see, and that it starts when that finishes", () => {
    const placeOf = busyPlaceOf([{ id: "room-1", name: "Group 1" }], [{ id: "coder", tasks: [{ threadId: "own", title: "Fix login", createdAt: 1 }] }]);
    const inRoom = { botId: "coder", threadId: "open", state: "queued" as const, position: 1, of: 2, busyIn: { groupId: "room-1", threadId: "g1" } };
    expect(roomQueueLabel(inRoom, () => "Scout", placeOf)).toBe("正在 Group 1 中忙碌 · 已排队（第 1/2 位），完成后开始");
    expect(roomQueueLabel({ ...inRoom, busyIn: { threadId: "own" } }, () => "Scout", placeOf)).toBe("正在 Fix login 中忙碌 · 已排队（第 1/2 位），完成后开始");
    // A room or thread this viewer can't see is not named.
    expect(roomQueueLabel({ ...inRoom, busyIn: { groupId: "private-room", threadId: "p" } }, () => "Scout", placeOf))
      .toBe("正在另一对话中忙碌 · 已排队（第 1/2 位），完成后开始");
    expect(roomQueueLabel(inRoom, () => "Scout")).toBe("正在另一对话中忙碌 · 已排队（第 1/2 位），完成后开始");
  });

  it("keeps who a busy-elsewhere member also waits for in this room", () => {
    const placeOf = busyPlaceOf([{ id: "room-1", name: "Group 1" }], []);
    const entry = { botId: "coder", threadId: "open", state: "queued" as const, position: 2, of: 2, waitingForBotId: "scout", busyIn: { groupId: "room-1", threadId: "g1" } };
    expect(roomQueueLabel(entry, () => "Scout", placeOf)).toBe("正在 Group 1 中忙碌 · 排在 Scout 之后（第 2/2 位），两者完成后开始");
    expect(roomQueueLabel(entry, () => "Scout")).toBe("正在另一对话中忙碌 · 排在 Scout 之后（第 2/2 位），两者完成后开始");
    // A waited-for member this viewer can't name still keeps the wait in this room.
    expect(roomQueueLabel(entry, () => undefined, placeOf)).toBe("正在 Group 1 中忙碌 · 排在 一位队友 之后（第 2/2 位），两者完成后开始");
    expect(roomQueueLabel(entry, () => undefined)).toBe("正在另一对话中忙碌 · 排在 一位队友 之后（第 2/2 位），两者完成后开始");
  });
});

describe("the room thread a bot speaks in", () => {
  const rooms = (speaker: string) => [
    {
      id: "salon",
      threadId: "salon-open",
      working: true,
      busyBotId: speaker,
      tasks: [
        { threadId: "salon-open", title: "Open", createdAt: 1, busyBotId: "other" },
        { threadId: "salon-work", title: "Work", createdAt: 3, busyBotId: speaker },
      ],
    },
    {
      id: "atelier",
      threadId: "atelier-open",
      working: true,
      busyBotId: speaker,
      tasks: [{ threadId: "atelier-open", title: "Open", createdAt: 5 }],
    },
  ];

  it("is the newest thread reporting the bot, then the room's own thread for a server that reports none", () => {
    expect(roomThreadOfSpeaker(rooms("coder"), "coder")?.threadId).toBe("salon-work");
    expect(roomThreadOfSpeaker([{ id: "legacy", threadId: "legacy-open", busyBotId: "coder" }], "coder")).toEqual({ groupId: "legacy", threadId: "legacy-open" });
  });

  it("is nothing for a bot no room has speaking", () => {
    expect(roomThreadOfSpeaker(rooms("coder"), "painter")).toBeNull();
    expect(roomThreadOfSpeaker([], "coder")).toBeNull();
  });

  it("ignores an archived thread even while it still names the bot", () => {
    const archived = [{ id: "salon", threadId: "salon-open", tasks: [{ threadId: "salon-work", title: "Old", createdAt: 9, busyBotId: "coder", archivedAt: 10 }] }];
    expect(roomThreadOfSpeaker(archived, "coder")).toBeNull();
  });
});

describe("browserConversationActive", () => {
  const laneTask = {
    threadId: "lane-1",
    title: "Room · Check QQ Mail",
    createdAt: 10,
    busy: false,
    activity: "idle" as const,
    openedBy: { botId: "tianshu", name: "多米", threadId: "room-t1", kind: "work" as const, roomLane: true as const, at: 10 },
  };
  const room = (patch: Partial<Group> = {}) => ({
    id: "room-1",
    threadId: "room-t1",
    working: true,
    busyBotId: "tianshu",
    tasks: [{ threadId: "room-t1", title: "Room", createdAt: 1, working: true, busyBotId: "tianshu" }],
    ...patch,
  });

  it("is true for a room resource lane while the bot is speaking in its room thread", () => {
    const bot = { id: "tianshu", threadId: "lane-1", busy: false, activity: "idle" as const, tasks: [laneTask] };
    expect(browserConversationActive(bot, [room()], [{ id: "tianshu", activity: "working" }])).toBe(true);
    // Stops once the room turn finishes or another bot takes over.
    expect(browserConversationActive(bot, [room({ working: false, busyBotId: null, tasks: [{ threadId: "room-t1", title: "Room", createdAt: 1, working: false, busyBotId: null }] })])).toBe(false);
    expect(browserConversationActive(bot, [room({ busyBotId: "other", tasks: [{ threadId: "room-t1", title: "Room", createdAt: 1, working: true, busyBotId: "other" }] })])).toBe(false);
  });

  it("is false when the room turn is waiting on the user or for a delegated parallel job whose own turn ended", () => {
    const bot = { id: "tianshu", threadId: "lane-1", busy: false, activity: "idle" as const, tasks: [laneTask] };
    expect(browserConversationActive(
      bot,
      [room({ tasks: [{ threadId: "room-t1", title: "Room", createdAt: 1, working: true, busyBotId: "tianshu", activity: "waiting-on-you" }] })],
      [{ id: "tianshu", activity: "waiting-on-you" }],
    )).toBe(false);
    expect(browserConversationActive(bot, [room()], [{ id: "tianshu", activity: "waiting-on-you" }])).toBe(false);
    // An unrelated direct chat waiting on the user does not suppress an active room turn's lane.
    expect(browserConversationActive(
      { ...bot, tasks: [laneTask, { threadId: "other-chat", title: "Other", createdAt: 2, activity: "waiting-on-you" }] },
      [room()],
      [{ id: "tianshu", activity: "waiting-on-you" }],
    )).toBe(true);
    // Delegated parallel job opened by another bot relies on its own task.busy instead of the room speaker.
    const delegated = {
      ...bot,
      tasks: [{ ...laneTask, openedBy: { ...laneTask.openedBy, botId: "lead" } }],
    };
    expect(browserConversationActive(delegated, [room()])).toBe(false);
  });
});
