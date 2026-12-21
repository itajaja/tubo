import { ReactNode, useRef, useState } from "react";
import { VideoWithDetails } from "./youtube";
import YouTubePlayer, { YouTubePlayerHandle } from "./YouTubePlayer";
import { usePullDown } from "./usePullDown";
import ChannelAvatar from "./ChannelAvatar";
import { ChevronDownIcon, CloseIcon, ExternalIcon, NextIcon, PauseIcon, PlayIcon } from "./icons";

/** Desktop side pane, full-screen on mobile, or docked above the mobile tab bar. */
export type WatchMode = "desktop" | "full" | "mini";

const PANE: Record<WatchMode, string> = {
  desktop: "flex-1 min-w-0 flex flex-col bg-[#141110] overflow-hidden",
  full: "fixed inset-0 z-40 flex flex-col bg-[#1c1714] pt-[env(safe-area-inset-top)] transition-transform duration-200 animate-pane-in",
  mini: "fixed z-40 h-16 bottom-[calc(3.5rem+env(safe-area-inset-bottom)+4px)] left-[calc(env(safe-area-inset-left)+8px)] right-[calc(env(safe-area-inset-right)+8px)] flex flex-col rounded-xl overflow-hidden bg-[#302a22] shadow-lg shadow-black/40",
};
const BODY: Record<WatchMode, string> = {
  desktop: "flex-1 min-h-0 flex flex-col p-4 overflow-y-auto",
  full: "flex-1 min-h-0 flex flex-col landscape:flex-row landscape:bg-black landscape:pl-[env(safe-area-inset-left)] landscape:pr-[env(safe-area-inset-right)]",
  mini: "flex h-full",
};
const PLAYER: Record<WatchMode, string> = {
  desktop: "w-full aspect-video [&_iframe]:rounded-xl",
  full: "shrink-0 w-full aspect-video bg-black landscape:shrink landscape:flex-1 landscape:w-auto landscape:h-full landscape:aspect-auto",
  mini: "shrink-0 h-full aspect-video bg-black",
};

// All modes render through one tree with the player in a fixed position in it.
// Moving the iframe to another parent would reload it and restart the video.
export default function WatchPane({ mode, video, avatar, queue, onPlayQueued, onRemoveQueued, onMinimize, onExpand, onClose }: {
  mode: WatchMode;
  video: VideoWithDetails;
  avatar?: string;
  queue: VideoWithDetails[];
  onPlayQueued: (videoId: string) => void;
  onRemoveQueued: (videoId: string) => void;
  onMinimize: () => void;
  onExpand: () => void;
  onClose: () => void;
}) {
  const playerRef = useRef<YouTubePlayerHandle>(null);
  const paneRef = useRef<HTMLDivElement>(null);
  const [playing, setPlaying] = useState(false);
  const youtubeUrl = `https://www.youtube.com/watch?v=${video.videoId}`;
  const playQueued = (videoId: string) => {
    onPlayQueued(videoId);
    // The current video can be queued again. Its id doesn't change then, so
    // nothing would tell the player to start over.
    if (videoId === video.videoId) playerRef.current?.restart();
  };
  const playNext = queue.length > 0 ? () => playQueued(queue[0].videoId) : undefined;

  usePullDown(paneRef, {
    enabled: mode === "full",
    threshold: 100,
    onMove: (d) => {
      const pane = paneRef.current;
      if (!pane) return;
      pane.style.transition = d > 0 ? "none" : "";
      pane.style.transform = d > 0 ? `translateY(${d}px)` : "";
    },
    onRelease: onMinimize,
  });

  const handlePip = async () => {
    playerRef.current?.pause();
    const pip = await (window as any).documentPictureInPicture.requestWindow({ width: 640, height: 360 });
    pip.document.write(`<!doctype html><html><head><style>*{margin:0;padding:0}body{background:#141110}iframe{width:100vw;height:100vh;border:none}</style></head><body><iframe src="https://www.youtube.com/embed/${video.videoId}?autoplay=1&rel=0" allow="autoplay; encrypted-media; picture-in-picture" allowfullscreen></iframe></body></html>`);
    pip.document.close();
  };

  return (
    <div ref={paneRef} className={PANE[mode]}>
      {mode === "desktop" && (
        <div className="flex items-center justify-end gap-1 py-2 px-4">
          {"documentPictureInPicture" in window && (
            <button onClick={handlePip} className="p-2 text-[#5a5044] hover:text-[#8a7e6e] text-sm cursor-pointer" title="Picture in Picture">PiP</button>
          )}
          <button onClick={onClose} aria-label="Close video" className="p-2 text-[#5a5044] hover:text-[#8a7e6e] text-xl cursor-pointer">&times;</button>
        </div>
      )}
      <div className={BODY[mode]}>
        <YouTubePlayer
          ref={playerRef}
          videoId={video.videoId}
          onEnded={playNext}
          onPlayingChange={setPlaying}
          className={PLAYER[mode]}
        />

        {mode === "desktop" && (
          <>
            <div className="mt-3 space-y-2 px-1">
              <div className="flex items-start gap-2">
                <h2 className="flex-1 min-w-0 text-lg font-semibold text-[#d4c5b0] leading-snug">{video.title}</h2>
                <a href={youtubeUrl} target="_blank" rel="noopener noreferrer" className="shrink-0 p-1 text-[#5a5044] hover:text-[#8a7e6e]" title="Open in YouTube" aria-label="Open in YouTube">
                  <ExternalIcon className="w-5 h-5" />
                </a>
              </div>
              <div className="flex items-center gap-3 text-sm text-[#8a7e6e]">
                <span className="font-medium text-[#c4b5a0]">{video.channelTitle}</span>
                <span>{formatDate(video.publishedAt)}</span>
              </div>
              {video.description && (
                <p className="text-sm text-[#8a7e6e] whitespace-pre-line leading-relaxed">{video.description}</p>
              )}
            </div>
            <UpNext queue={queue} onPlay={playQueued} onRemove={onRemoveQueued} />
          </>
        )}

        {mode === "full" && (
          <>
            <div data-scroll className="flex-1 min-h-0 overflow-y-auto overscroll-none px-4 pt-4 pb-6 landscape:hidden">
              <h1 className="text-lg font-semibold leading-snug text-[#e0d2be] wrap-anywhere">{video.title}</h1>
              <div className="mt-3 flex items-center gap-3">
                <ChannelAvatar src={avatar} name={video.channelTitle} />
                <div className="min-w-0">
                  <p className="truncate font-medium text-[#d4c5b0]">{video.channelTitle}</p>
                  <p className="text-[13px] text-[#94887a]">{formatDate(video.publishedAt)}</p>
                </div>
              </div>
              <UpNext queue={queue} onPlay={playQueued} onRemove={onRemoveQueued} touch />
              {video.description && <Description key={video.videoId} text={video.description} />}
            </div>
            {/* Actions sit within thumb reach; in landscape they become a rail beside the video. */}
            <div className="shrink-0 border-t border-[#302a22] pb-[env(safe-area-inset-bottom)] landscape:border-0 landscape:pb-0">
              <div className="flex h-14 landscape:flex-col landscape:justify-center landscape:gap-2 landscape:w-14 landscape:h-full">
                <Action label="Minimize" onClick={onMinimize}><ChevronDownIcon /></Action>
                {playNext && <Action label="Next" onClick={playNext}><NextIcon /></Action>}
                <a href={youtubeUrl} target="_blank" rel="noopener noreferrer" onClick={() => playerRef.current?.pause()} className={ACTION}>
                  <ExternalIcon /><span className="text-[11px] font-medium">YouTube</span>
                </a>
                <Action label="Close" onClick={onClose}><CloseIcon /></Action>
              </div>
            </div>
          </>
        )}

        {mode === "mini" && (
          <>
            {/* ::after covers the bar, including the iframe, which would swallow the tap. */}
            <button onClick={onExpand} aria-label={`Expand player: ${video.title}`} className="flex-1 min-w-0 px-3 text-left cursor-pointer after:absolute after:inset-0">
              <span className="block truncate text-sm font-medium text-[#e0d2be]">{video.title}</span>
              <span className="block truncate text-[13px] text-[#a89a86]">{video.channelTitle}</span>
            </button>
            <button onClick={() => (playing ? playerRef.current?.pause() : playerRef.current?.play())} aria-label={playing ? "Pause" : "Play"} className="relative z-10 w-12 shrink-0 flex items-center justify-center text-[#e0d2be] cursor-pointer">
              {playing ? <PauseIcon /> : <PlayIcon />}
            </button>
            <button onClick={onClose} aria-label="Close video" className="relative z-10 w-12 shrink-0 flex items-center justify-center text-[#a89a86] cursor-pointer">
              <CloseIcon />
            </button>
          </>
        )}
      </div>
    </div>
  );
}

const ACTION = "flex-1 landscape:flex-none landscape:h-14 flex flex-col items-center justify-center gap-0.5 text-[#a89a86] active:text-[#e0d2be] cursor-pointer";

function Action({ label, onClick, children }: { label: string; onClick: () => void; children: ReactNode }) {
  return (
    <button onClick={onClick} className={ACTION}>
      {children}
      <span className="text-[11px] font-medium">{label}</span>
    </button>
  );
}

function Description({ text }: { text: string }) {
  const [open, setOpen] = useState(false);
  const long = text.length > 180 || text.split("\n").length > 4;
  return (
    <div className="mt-4 p-3.5 rounded-xl bg-[#252019]">
      <p className={`text-sm leading-relaxed whitespace-pre-line wrap-anywhere text-[#a89a86] ${long && !open ? "line-clamp-4" : ""}`}>{text}</p>
      {long && (
        <button onClick={() => setOpen(!open)} aria-expanded={open} className="h-11 -mb-3 text-sm font-medium text-[#d4a574] cursor-pointer">
          {open ? "Show less" : "Show more"}
        </button>
      )}
    </div>
  );
}

function UpNext({ queue, onPlay, onRemove, touch }: {
  queue: VideoWithDetails[];
  onPlay: (videoId: string) => void;
  onRemove: (videoId: string) => void;
  touch?: boolean;
}) {
  if (queue.length === 0) return null;
  return (
    <div className={touch ? "mt-4" : "mt-3 space-y-1"}>
      <p className={touch ? "mb-1 text-sm font-semibold text-[#a89a86]" : "text-xs text-[#5a5044] font-semibold uppercase tracking-wider"}>Up next ({queue.length})</p>
      {queue.map((v, i) => (
        <div key={v.videoId} className={`flex items-center rounded-lg ${touch ? "min-h-11" : "gap-2 px-2 py-1 bg-[#1c1714]"}`}>
          {!touch && <span className="text-xs text-[#5a5044] w-4 text-center shrink-0">{i + 1}</span>}
          <button onClick={() => onPlay(v.videoId)} className={`flex-1 min-w-0 truncate text-left text-sm text-[#c4b5a0] cursor-pointer ${touch ? "h-11" : ""}`}>{v.title}</button>
          <button
            onClick={() => onRemove(v.videoId)}
            aria-label={`Remove from queue: ${v.title}`}
            className={touch ? "w-11 h-11 -mr-2 shrink-0 flex items-center justify-center text-[#94887a] cursor-pointer" : "text-[#5a5044] hover:text-red-400 cursor-pointer text-sm shrink-0"}
          >
            {touch ? <CloseIcon className="w-5 h-5" /> : "×"}
          </button>
        </div>
      ))}
    </div>
  );
}

function formatDate(date: string) {
  return new Date(date).toLocaleDateString(undefined, { year: "numeric", month: "short", day: "numeric" });
}
