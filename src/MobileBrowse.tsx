import { ReactNode, useRef } from "react";
import { VideoWithDetails } from "./youtube";
import MobileFeed, { MobileFeedProps } from "./MobileFeed";
import MobileVideoCard from "./MobileVideoCard";
import { CloseIcon, PlayIcon, QueueIcon, RefreshIcon, SearchIcon, SettingsIcon, VideosIcon } from "./icons";

export type MobileTab = "videos" | "search" | "queue" | "settings";

const TABS = [
  { id: "videos", label: "Videos", Icon: VideosIcon },
  { id: "search", label: "Search", Icon: SearchIcon },
  { id: "queue", label: "Queue", Icon: QueueIcon },
  { id: "settings", label: "Settings", Icon: SettingsIcon },
] as const;

export default function MobileBrowse({ tab, onTab, feed, search, queue, onPlayQueued, settings, playerOpen, inert }: {
  tab: MobileTab;
  onTab: (tab: MobileTab) => void;
  feed: MobileFeedProps;
  search: {
    query: string;
    onQuery: (query: string) => void;
    results: VideoWithDetails[];
    searching: boolean;
  };
  queue: VideoWithDetails[];
  onPlayQueued: (videoId: string) => void;
  settings: ReactNode;
  playerOpen: boolean;
  inert: boolean;
}) {
  const feedScrollRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const selectTab = (id: MobileTab) => {
    if (id !== tab) return onTab(id);
    if (id === "videos") feedScrollRef.current?.scrollTo({ top: 0, behavior: "smooth" });
    if (id === "search") inputRef.current?.focus();
  };

  const card = (v: VideoWithDetails) => ({
    video: v,
    compact: true,
    watched: feed.watchedIds.has(v.videoId),
    active: v.videoId === feed.activeVideoId,
    queued: feed.queuedIds.has(v.videoId),
    onToggleQueue: () => feed.onToggleQueue(v),
  });

  const hasQuery = search.query.trim().length >= 2;

  return (
    <div inert={inert} className="flex-1 min-w-0 flex flex-col pt-[env(safe-area-inset-top)] pl-[env(safe-area-inset-left)] pr-[env(safe-area-inset-right)]">
      <main className="relative flex-1 min-h-0 overflow-hidden">
        {/* Kept mounted (and laid out) under the other tabs so it holds its scroll position. */}
        <div className={`absolute inset-0 ${tab === "videos" ? "" : "invisible"}`}>
          <MobileFeed {...feed} scrollRef={feedScrollRef} />
        </div>

        {tab === "search" && (
          <div className="absolute inset-0 flex flex-col">
            <form
              className="relative shrink-0 px-4 pt-3 pb-2"
              onSubmit={(e) => { e.preventDefault(); inputRef.current?.blur(); }}
            >
              <SearchIcon className="absolute left-7 top-6 w-5 h-5 text-[#94887a] pointer-events-none" />
              <input
                ref={inputRef}
                value={search.query}
                onChange={(e) => search.onQuery(e.target.value)}
                placeholder="Search YouTube"
                aria-label="Search YouTube"
                enterKeyHint="search"
                autoFocus={!search.query}
                className="w-full h-12 pl-11 pr-12 rounded-full bg-[#0e0c0a] border border-[#3a332a] text-[#e0d2be] placeholder-[#857969] focus:outline-none focus:border-[#a08860]"
              />
              {search.query && (
                <button
                  type="button"
                  aria-label="Clear search"
                  onClick={() => { search.onQuery(""); inputRef.current?.focus(); }}
                  className="absolute right-4 top-3 w-12 h-12 flex items-center justify-center text-[#94887a] cursor-pointer"
                >
                  <CloseIcon className="w-5 h-5" />
                </button>
              )}
            </form>
            <div className="flex-1 min-h-0 overflow-y-auto overscroll-none landscape:grid landscape:grid-cols-2 landscape:content-start">
              {hasQuery && search.searching && <p className="col-span-full flex justify-center py-8 text-[#94887a]" role="status" aria-label="Searching"><RefreshIcon className="w-5 h-5 animate-spin" /></p>}
              {hasQuery && !search.searching && search.results.length === 0 && <p className="col-span-full py-8 text-center text-sm text-[#94887a]">No results found</p>}
              {hasQuery && !search.searching && search.results.map((v) => (
                <MobileVideoCard key={v.videoId} {...card(v)} onOpen={() => feed.onOpen(v)} />
              ))}
            </div>
          </div>
        )}

        {tab === "queue" && (
          <div className="absolute inset-0 overflow-y-auto overscroll-none">
            <div className="flex items-center justify-between min-h-12 px-4 mt-2">
              <h1 className="text-xl font-bold text-[#e0d2be]">Queue</h1>
              {queue.length > 0 && (
                <button onClick={() => onPlayQueued(queue[0].videoId)} className="flex items-center gap-1.5 h-11 pl-3 pr-4 rounded-full bg-[#7a6a50] text-[#1c1714] text-sm font-semibold cursor-pointer">
                  <PlayIcon className="w-5 h-5" /> Play
                </button>
              )}
            </div>
            {queue.length === 0 ? (
              <div className="px-8 py-20 text-center">
                <p className="text-lg font-medium text-[#d4c5b0]">Nothing queued</p>
                <p className="mt-1 text-sm text-[#94887a]">Tap + on a video and it plays after the current one.</p>
              </div>
            ) : (
              <div className="pt-2 landscape:grid landscape:grid-cols-2">
                {queue.map((v) => (
                  <MobileVideoCard key={v.videoId} {...card(v)} removable onOpen={() => onPlayQueued(v.videoId)} />
                ))}
              </div>
            )}
          </div>
        )}

        {tab === "settings" && (
          <div className="absolute inset-0 overflow-y-auto overscroll-none px-4 pb-8">
            <h1 className="flex items-center min-h-12 mt-2 mb-3 text-xl font-bold text-[#e0d2be]">Settings</h1>
            {settings}
          </div>
        )}
      </main>

      {/* Room for the docked player */}
      {playerOpen && <div className="shrink-0 h-[72px]" />}

      <nav className="shrink-0 border-t border-[#302a22] pb-[env(safe-area-inset-bottom)]">
        <div className="flex h-14">
          {TABS.map(({ id, label, Icon }) => (
            <button
              key={id}
              onClick={() => selectTab(id)}
              aria-current={tab === id ? "page" : undefined}
              aria-label={id === "queue" && queue.length > 0 ? `Queue, ${queue.length} videos` : label}
              className={`flex-1 flex flex-col items-center justify-center gap-0.5 cursor-pointer transition-colors ${tab === id ? "text-[#d4a574]" : "text-[#94887a]"}`}
            >
              <span className="relative">
                <Icon />
                {id === "queue" && queue.length > 0 && (
                  <span className="absolute -top-1 left-4 min-w-[18px] h-[18px] px-1 rounded-full bg-[#d4a574] text-[#1c1714] text-[11px] font-bold leading-[18px] text-center">{queue.length}</span>
                )}
              </span>
              <span className="text-[11px] font-medium">{label}</span>
            </button>
          ))}
        </div>
      </nav>
    </div>
  );
}
