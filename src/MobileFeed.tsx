import { Fragment, Ref, useRef, useState } from "react";
import { VideoWithDetails } from "./youtube";
import { ChannelInfo, dateGroup } from "./utils";
import { Profile, ALL_PROFILE_ID } from "./profiles";
import { usePullDown } from "./usePullDown";
import BottomSheet from "./BottomSheet";
import ChannelAvatar from "./ChannelAvatar";
import MobileVideoCard from "./MobileVideoCard";
import ProfileSheet from "./ProfileSheet";
import { CheckIcon, ChevronDownIcon, FilterIcon, RefreshIcon, VideosIcon } from "./icons";

const PULL_THRESHOLD = 110;

export interface MobileFeedProps {
  profiles: Profile[];
  profile: Profile;
  onSwitchProfile: (id: string) => void;
  onAddProfile: (name: string, emoji: string) => void;
  channelInfos: Map<string, ChannelInfo>;
  selectedChannels: Set<string>;
  onSelectChannels: (channels: Set<string>) => void;
  videos: VideoWithDetails[];
  loading: boolean;
  error: string | null;
  onRefresh: () => void;
  hasMore: boolean;
  sentinelRef: Ref<HTMLDivElement>;
  watchedIds: Set<string>;
  queuedIds: Set<string>;
  activeVideoId?: string;
  onOpen: (video: VideoWithDetails) => void;
  onToggleQueue: (video: VideoWithDetails) => void;
  onManageChannels: () => void;
}

export default function MobileFeed({
  profiles, profile, onSwitchProfile, onAddProfile, channelInfos, selectedChannels, onSelectChannels,
  videos, loading, error, onRefresh, hasMore, sentinelRef, watchedIds, queuedIds, activeVideoId,
  onOpen, onToggleQueue, onManageChannels, scrollRef,
}: MobileFeedProps & { scrollRef: React.RefObject<HTMLDivElement | null> }) {
  const [sheet, setSheet] = useState<"profiles" | "channels" | null>(null);
  const spinnerRef = useRef<HTMLDivElement>(null);
  const { channels } = profile;
  const isAllProfile = profile.id === ALL_PROFILE_ID;
  const allSelected = selectedChannels.size === channels.length;

  usePullDown(scrollRef, {
    threshold: PULL_THRESHOLD,
    enabled: !loading,
    onMove: (d) => {
      const spinner = spinnerRef.current;
      if (!spinner) return;
      const progress = Math.min(1, d / PULL_THRESHOLD);
      spinner.style.transition = d > 0 ? "none" : "";
      spinner.style.opacity = d > 0 ? String(progress) : "";
      spinner.style.transform = d > 0 ? `translate(-50%, ${progress * 64}px) rotate(${progress * 270}deg)` : "";
    },
    onRelease: onRefresh,
  });

  const selectOnly = (handle: string) => {
    const isOnly = selectedChannels.size === 1 && selectedChannels.has(handle);
    onSelectChannels(new Set(isOnly ? channels : [handle]));
  };
  const toggle = (handle: string) => {
    const next = new Set(selectedChannels);
    if (!next.delete(handle)) next.add(handle);
    // Showing nothing is never useful, so unticking the last one resets.
    onSelectChannels(next.size === 0 ? new Set(channels) : next);
  };

  let lastGroup = "";

  return (
    <>
      <div
        ref={spinnerRef}
        className={`absolute left-1/2 -top-12 z-20 w-10 h-10 flex items-center justify-center rounded-full bg-[#302a22] text-[#d4a574] shadow-lg pointer-events-none transition-all duration-200 -translate-x-1/2 ${
          loading && videos.length > 0 ? "translate-y-16" : "opacity-0"
        }`}
      >
        <RefreshIcon className={`w-5 h-5 ${loading ? "animate-spin" : ""}`} />
      </div>

      <div ref={scrollRef} data-scroll className="h-full overflow-y-auto overscroll-none">
        <header className="flex items-center justify-between gap-2 pl-2 pr-2 pt-2">
          <button
            onClick={() => setSheet("profiles")}
            aria-label={`Switch profile, current: ${isAllProfile ? "All profiles" : profile.name}`}
            className="flex items-center gap-2 min-w-0 h-12 px-2 rounded-xl cursor-pointer active:bg-[#252019]"
          >
            {!isAllProfile && <span className="text-xl">{profile.emoji}</span>}
            <span className="truncate text-xl font-bold text-[#e0d2be]">{isAllProfile ? "All profiles" : profile.name}</span>
            <ChevronDownIcon className="w-5 h-5 shrink-0 text-[#94887a]" />
          </button>
          <div className="flex shrink-0">
            {channels.length > 1 && (
              <button onClick={() => setSheet("channels")} aria-label="Choose channels" className={`w-11 h-11 flex items-center justify-center rounded-full cursor-pointer active:bg-[#252019] ${allSelected ? "text-[#94887a]" : "text-[#d4a574]"}`}>
                <FilterIcon />
              </button>
            )}
            <button onClick={onRefresh} disabled={loading} aria-label="Refresh" className="w-11 h-11 flex items-center justify-center rounded-full text-[#94887a] cursor-pointer active:bg-[#252019] disabled:opacity-50">
              <RefreshIcon className="w-5 h-5" />
            </button>
          </div>
        </header>

        {channels.length > 1 && (
          <div className="flex gap-1 px-2 pt-2 pb-1 overflow-x-auto scrollbar-none" role="group" aria-label="Filter by channel">
            <ChannelButton label="All" selected={allSelected} dimmed={false} onClick={() => onSelectChannels(new Set(channels))}>
              <span className="w-14 h-14 rounded-full bg-[#302a22] flex items-center justify-center text-[#d4c5b0]"><VideosIcon /></span>
            </ChannelButton>
            {channels.map((handle) => {
              const info = channelInfos.get(handle);
              const label = info?.title || handle;
              const selected = !allSelected && selectedChannels.has(handle);
              return (
                <ChannelButton key={handle} label={label} selected={selected} dimmed={!allSelected && !selected} onClick={() => selectOnly(handle)}>
                  <ChannelAvatar src={info?.thumbnail} name={label} className="w-14 h-14 text-xl" />
                </ChannelButton>
              );
            })}
          </div>
        )}

        {error && <p className="px-4 py-3 text-sm text-red-400">{error}</p>}

        {loading && videos.length === 0 ? (
          <Skeleton />
        ) : videos.length === 0 && !hasMore && !error ? (
          <div className="px-8 py-20 text-center">
            <p className="text-lg font-medium text-[#d4c5b0]">{channels.length === 0 ? "No channels yet" : "No videos here"}</p>
            <p className="mt-1 text-sm text-[#94887a]">
              {channels.length === 0 ? "Add the channels you care about and their latest videos show up here." : "Nothing to show for the channels you picked."}
            </p>
            {channels.length === 0 && !isAllProfile && (
              <button onClick={onManageChannels} className="mt-5 h-11 px-6 rounded-full bg-[#7a6a50] text-[#1c1714] font-medium cursor-pointer">Add channels</button>
            )}
          </div>
        ) : (
          <div className="landscape:grid landscape:grid-cols-2">
            {videos.map((v) => {
              const group = dateGroup(v.publishedAt);
              const isNewGroup = group !== lastGroup;
              lastGroup = group;
              const watched = watchedIds.has(v.videoId);
              return (
                <Fragment key={v.videoId}>
                  {isNewGroup && <h2 className="col-span-full px-4 pt-4 pb-1 text-sm font-semibold text-[#a89a86]">{group}</h2>}
                  <MobileVideoCard
                    video={v}
                    avatar={channelInfos.get(v.handle)?.thumbnail}
                    compact={watched}
                    watched={watched}
                    active={v.videoId === activeVideoId}
                    queued={queuedIds.has(v.videoId)}
                    onOpen={() => onOpen(v)}
                    onToggleQueue={() => onToggleQueue(v)}
                  />
                </Fragment>
              );
            })}
          </div>
        )}
        {hasMore && !(loading && videos.length === 0) && (
          <div ref={sentinelRef} className="h-20 flex items-center justify-center text-[#94887a]">
            <RefreshIcon className="w-5 h-5 animate-spin" />
          </div>
        )}
      </div>

      {sheet === "profiles" && (
        <ProfileSheet profiles={profiles} activeId={profile.id} onSwitch={onSwitchProfile} onAdd={onAddProfile} onClose={() => setSheet(null)} />
      )}
      {sheet === "channels" && (
        <BottomSheet
          title="Show channels"
          onClose={() => setSheet(null)}
          action={!allSelected && (
            <button onClick={() => onSelectChannels(new Set(channels))} className="h-11 px-2 text-sm font-medium text-[#d4a574] cursor-pointer">Show all</button>
          )}
        >
          {channels.map((handle) => {
            const info = channelInfos.get(handle);
            const label = info?.title || handle;
            const selected = selectedChannels.has(handle);
            return (
              <button key={handle} role="checkbox" aria-checked={selected} onClick={() => toggle(handle)} className="flex items-center gap-3 w-full min-h-14 px-3 rounded-xl text-left cursor-pointer active:bg-[#302a22]">
                <ChannelAvatar src={info?.thumbnail} name={label} />
                <span className={`flex-1 min-w-0 truncate ${selected ? "text-[#e0d2be]" : "text-[#94887a]"}`}>{label}</span>
                <span className={`w-6 h-6 rounded-full flex items-center justify-center ${selected ? "bg-[#d4a574] text-[#1c1714]" : "border border-[#5a5044]"}`}>
                  {selected && <CheckIcon className="w-4 h-4" />}
                </span>
              </button>
            );
          })}
        </BottomSheet>
      )}
    </>
  );
}

function ChannelButton({ label, selected, dimmed, onClick, children }: {
  label: string;
  selected: boolean;
  dimmed: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button onClick={onClick} aria-pressed={selected} aria-label={label} className={`shrink-0 w-[72px] flex flex-col items-center cursor-pointer transition-opacity ${dimmed ? "opacity-50" : ""}`}>
      <span className={`p-[3px] rounded-full border-2 transition-colors ${selected ? "border-[#d4a574]" : "border-transparent"}`}>{children}</span>
      <span className={`mt-0.5 w-full px-1 truncate text-center text-xs ${selected ? "text-[#e0d2be]" : "text-[#94887a]"}`}>{label}</span>
    </button>
  );
}

function Skeleton() {
  return (
    <div className="pt-5 animate-pulse landscape:grid landscape:grid-cols-2" role="status" aria-label="Loading videos">
      {[0, 1, 2, 3].map((i) => (
        <div key={i} className="pb-6 landscape:px-4">
          <div className="w-full aspect-video bg-[#252019]" />
          <div className="flex gap-3 px-4 pt-3">
            <div className="w-9 h-9 rounded-full bg-[#252019]" />
            <div className="flex-1 space-y-2 pt-1">
              <div className="h-3.5 w-5/6 rounded bg-[#252019]" />
              <div className="h-3 w-2/5 rounded bg-[#252019]" />
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}
