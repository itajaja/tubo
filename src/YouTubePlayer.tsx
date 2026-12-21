import { useEffect, useRef, useImperativeHandle, forwardRef } from "react";

declare global {
  interface Window {
    YT: any;
    onYouTubeIframeAPIReady: (() => void) | undefined;
  }
}

let apiReady = false;
let apiLoading = false;
const waiters: (() => void)[] = [];

function loadYTApi(): Promise<void> {
  if (apiReady) return Promise.resolve();
  return new Promise((resolve) => {
    waiters.push(resolve);
    if (apiLoading) return;
    apiLoading = true;
    const prev = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => {
      apiReady = true;
      prev?.();
      for (const w of waiters) w();
      waiters.length = 0;
    };
    const script = document.createElement("script");
    script.src = "https://www.youtube.com/iframe_api";
    document.head.appendChild(script);
  });
}

export interface YouTubePlayerHandle {
  play: () => void;
  restart: () => void;
  pause: () => void;
}

const YouTubePlayer = forwardRef<YouTubePlayerHandle, {
  videoId: string;
  onEnded?: () => void;
  onPlayingChange?: (playing: boolean) => void;
  className?: string;
}>(({ videoId, onEnded, onPlayingChange, className = "" }, ref) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const playerRef = useRef<any>(null);
  const readyRef = useRef(false);
  const latest = useRef({ videoId, onEnded, onPlayingChange });
  latest.current = { videoId, onEnded, onPlayingChange };

  useImperativeHandle(ref, () => ({
    play: () => playerRef.current?.playVideo?.(),
    restart: () => {
      playerRef.current?.seekTo?.(0, true);
      playerRef.current?.playVideo?.();
    },
    pause: () => playerRef.current?.pauseVideo?.(),
  }));

  useEffect(() => {
    let destroyed = false;

    loadYTApi().then(() => {
      if (destroyed || !containerRef.current) return;

      // Clear any previous content
      containerRef.current.innerHTML = "";
      const el = document.createElement("div");
      containerRef.current.appendChild(el);

      const initialId = latest.current.videoId;
      playerRef.current = new window.YT.Player(el, {
        videoId: initialId,
        playerVars: {
          autoplay: 1,
          rel: 0,
          // Without this iPhones force every video into the native fullscreen player.
          playsinline: 1,
          origin: window.location.origin,
        },
        events: {
          onReady: () => {
            if (destroyed) return;
            readyRef.current = true;
            if (latest.current.videoId !== initialId) {
              playerRef.current.loadVideoById(latest.current.videoId);
            }
          },
          onStateChange: (event: any) => {
            const { PLAYING, BUFFERING, ENDED } = window.YT.PlayerState;
            latest.current.onPlayingChange?.(event.data === PLAYING || event.data === BUFFERING);
            if (event.data === ENDED) latest.current.onEnded?.();
          },
        },
      });
    });

    return () => {
      destroyed = true;
      readyRef.current = false;
      if (playerRef.current?.destroy) {
        playerRef.current.destroy();
        playerRef.current = null;
      }
    };
  }, []);

  // Reuse the player between videos: mobile browsers tie autoplay permission to
  // the iframe the user tapped, so a fresh one would stall when the queue advances.
  const loadedIdRef = useRef(videoId);
  useEffect(() => {
    if (loadedIdRef.current === videoId) return;
    loadedIdRef.current = videoId;
    if (readyRef.current) playerRef.current.loadVideoById(videoId);
  }, [videoId]);

  return (
    <div
      ref={containerRef}
      id="tubo-player"
      className={`[&>div]:w-full [&>div]:h-full [&_iframe]:w-full [&_iframe]:h-full ${className}`}
    />
  );
});

export default YouTubePlayer;
