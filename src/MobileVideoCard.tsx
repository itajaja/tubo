import { VideoWithDetails } from "./youtube";
import { formatDuration, timeAgo } from "./utils";
import ChannelAvatar from "./ChannelAvatar";
import { CheckIcon, CloseIcon, PlusIcon } from "./icons";

/**
 * Large edge-to-edge card in portrait, or a row when `compact`. Landscape
 * phones are too short for large thumbnails, so there every card is a row.
 */
export default function MobileVideoCard({ video, avatar, compact, watched, active, queued, onOpen, onToggleQueue, removable }: {
  video: VideoWithDetails;
  avatar?: string;
  compact?: boolean;
  watched?: boolean;
  active?: boolean;
  queued: boolean;
  onOpen: () => void;
  onToggleQueue: () => void;
  removable?: boolean;
}) {
  const large = !compact;
  const queueLabel = queued ? "Remove from queue" : "Add to queue";
  return (
    <article
      className={`relative flex transition-colors active:bg-[#252019] ${active ? "bg-[#252019]" : ""} ${
        large
          ? "flex-col pt-2 pb-4 landscape:flex-row landscape:gap-3 landscape:pl-4 landscape:pr-1 landscape:py-2"
          : "gap-3 pl-4 pr-1 py-2"
      }`}
    >
      <div className={`relative shrink-0 self-start ${large ? "w-full landscape:w-36" : "w-36"}`}>
        <img
          src={video.thumbnail}
          srcSet={video.largeThumbnail && `${video.thumbnail} 320w, ${video.largeThumbnail.url} ${video.largeThumbnail.width}w`}
          sizes={large ? "(orientation: landscape) 144px, 100vw" : "144px"}
          alt=""
          loading="lazy"
          decoding="async"
          className={`w-full aspect-video object-cover bg-[#252019] ${large ? "landscape:rounded-lg" : "rounded-lg"} ${watched ? "opacity-50" : ""}`}
        />
        {video.duration > 0 && (
          <span className={`absolute rounded-md font-medium tabular-nums bg-[#141110]/85 text-[#d4c5b0] ${
            large ? "bottom-2 right-2 px-1.5 py-0.5 text-xs" : "bottom-1 right-1 px-1 text-[11px]"
          }`}>
            {formatDuration(video.duration)}
          </span>
        )}
      </div>
      <div className={`flex min-w-0 flex-1 ${large ? "gap-3 pt-3 pl-4 pr-1 landscape:p-0" : ""}`}>
        {large && (
          <span className="landscape:hidden"><ChannelAvatar src={avatar} name={video.channelTitle} /></span>
        )}
        <div className="min-w-0 flex-1">
          {/* The button's ::after covers the whole card, so all of it is tappable. */}
          <button onClick={onOpen} className="block w-full text-left cursor-pointer after:absolute after:inset-0">
            <span className={`leading-snug font-medium line-clamp-2 wrap-anywhere ${large ? "text-base landscape:text-sm" : "text-sm"} ${watched ? "text-[#a89a86]" : "text-[#e0d2be]"}`}>
              {video.title}
            </span>
          </button>
          <p className="mt-1 text-[13px] leading-snug text-[#94887a] line-clamp-2">
            {video.channelTitle} · {timeAgo(video.publishedAt)}{watched ? " · Watched" : ""}
          </p>
        </div>
        <button
          onClick={onToggleQueue}
          aria-label={`${queueLabel}: ${video.title}`}
          className={`relative z-10 shrink-0 w-11 h-11 -mt-2 flex items-center justify-center rounded-full cursor-pointer active:bg-[#302a22] ${
            queued && !removable ? "text-[#d4a574]" : "text-[#94887a]"
          }`}
        >
          {removable ? <CloseIcon className="w-5 h-5" /> : queued ? <CheckIcon className="w-5 h-5" /> : <PlusIcon className="w-5 h-5" />}
        </button>
      </div>
    </article>
  );
}
