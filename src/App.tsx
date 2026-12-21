import { useState, useEffect, useCallback, useRef, useMemo } from "react";
import { Profile, ALL_PROFILE_ID, getAllProfile } from "./profiles";
import {
  resolveChannel,
  getLatestVideos,
  getVideoById,
  searchVideos,
  setYouTubeToken,
  VideoWithDetails,
} from "./youtube";
import { ChannelInfo } from "./utils";
import { initialUrlState, useUrlSync } from "./useUrlState";
import {
  signIn,
  doSignOut,
  onAuthChange,
  loadUserConfig,
  saveUserConfig,
  UserConfig,
  refreshAccessToken,
  getAccessToken,
} from "./firebase";
import { User } from "firebase/auth";
import VideoCard from "./VideoCard";
import ChannelPills from "./ChannelPills";
import ProfileSwitcher from "./ProfileSwitcher";
import SettingsPanel, { SettingsContent } from "./SettingsPanel";
import ImportWizard from "./ImportWizard";
import WatchPane from "./WatchPane";
import MobileBrowse, { MobileTab } from "./MobileBrowse";
import { useIsMobile } from "./useIsMobile";

function SignInScreen() {
  const [signingIn, setSigningIn] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSignIn = async () => {
    setSigningIn(true);
    setError(null);
    try {
      await signIn();
    } catch (err: any) {
      setError(err.message || "Sign-in failed");
      setSigningIn(false);
    }
  };

  return (
    <div className="flex items-center justify-center h-dvh bg-[#1c1714] text-[#c4b5a0]">
      <div className="max-w-md w-full p-5 md:p-8 space-y-4 bg-[#252019] rounded-2xl border border-[#3a332a] mx-4 text-center">
        <h1 className="text-2xl font-bold text-[#d4c5b0]">Tubo</h1>
        <p className="text-sm text-[#8a7e6e]">
          Distraction-free YouTube. Sign in with Google to get started.
        </p>
        {error && <p className="text-sm text-red-400">{error}</p>}
        <button
          onClick={handleSignIn}
          disabled={signingIn}
          className="w-full py-3 md:py-2 rounded-lg bg-[#7a6a50] hover:bg-[#8a7a60] text-[#1c1714] font-medium cursor-pointer disabled:opacity-50"
        >
          {signingIn ? "Signing in..." : "Sign in with Google"}
        </button>
      </div>
    </div>
  );
}

export default function App() {
  const [user, setUser] = useState<User | null | undefined>(undefined); // undefined = loading
  const [config, setConfig] = useState<UserConfig | null>(null);
  const configRef = useRef<UserConfig | null>(null);

  // Auth listener
  useEffect(() => {
    return onAuthChange(async (u) => {
      setUser(u);
      if (u) {
        // Ensure we have a YouTube access token
        if (!getAccessToken()) {
          try {
            await refreshAccessToken();
          } catch {
            // Re-auth failed — user will need to sign in again
            setUser(null);
            return;
          }
        } else {
          setYouTubeToken(getAccessToken());
        }
        try {
          const cfg = await loadUserConfig(u.uid);
          configRef.current = cfg;
          setConfig(cfg);
        } catch (err) {
          console.error("Failed to load config:", err);
        }
      } else {
        setYouTubeToken(null);
        configRef.current = null;
        setConfig(null);
      }
    });
  }, []);

  const updateConfig = useCallback((updater: (prev: UserConfig) => UserConfig) => {
    if (!user || !configRef.current) return;
    const next = updater(configRef.current);
    configRef.current = next;
    setConfig(next);
    saveUserConfig(user.uid, next);
  }, [user]);

  // Loading state
  if (user === undefined) {
    return (
      <div className="flex items-center justify-center h-dvh bg-[#1c1714] text-[#5a5044]">
        Loading...
      </div>
    );
  }

  // Not signed in
  if (!user || !config) {
    return <SignInScreen />;
  }

  return (
    <MainApp
      user={user}
      config={config}
      updateConfig={updateConfig}
    />
  );
}

interface MainAppProps {
  user: User;
  config: UserConfig;
  updateConfig: (updater: (prev: UserConfig) => UserConfig) => void;
}

function MainApp({ user, config, updateConfig }: MainAppProps) {
  const realProfiles = config.profiles;
  const watchedIds = useMemo(() => new Set(config.watchedIds), [config.watchedIds]);
  const filterShorts = config.filterShorts;

  const allProfile = useMemo(() => getAllProfile(realProfiles), [realProfiles]);
  const profiles = useMemo(() => [allProfile, ...realProfiles], [allProfile, realProfiles]);

  const activeProfile = useMemo(() => {
    const idx = initialUrlState.profileIndex;
    if (idx !== null && !isNaN(idx) && idx >= 0 && idx < profiles.length) {
      return profiles[idx];
    }
    return profiles[1] || profiles[0];
  }, []); // only compute once on mount

  const [activeProfileId, setActiveProfileId] = useState(activeProfile.id);
  const isAllProfile = activeProfileId === ALL_PROFILE_ID;
  const currentProfile = useMemo(
    () => {
      if (activeProfileId === ALL_PROFILE_ID) return allProfile;
      return realProfiles.find((p) => p.id === activeProfileId) || realProfiles[0];
    },
    [realProfiles, allProfile, activeProfileId]
  );

  const channels = currentProfile.channels;

  const [channelInfos, setChannelInfos] = useState<Map<string, ChannelInfo>>(new Map());
  const [videos, setVideos] = useState<VideoWithDetails[]>([]);
  const [loading, setLoading] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [selectedVideo, setSelectedVideo] = useState<VideoWithDetails | null>(null);
  const [selectedChannels, setSelectedChannels] = useState<Set<string>>(() => {
    if (initialUrlState.channels) {
      const valid = initialUrlState.channels.filter(c => channels.includes(c));
      if (valid.length > 0) return new Set(valid);
    }
    return new Set(channels);
  });
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const isMobile = useIsMobile();
  const [tab, setTab] = useState<MobileTab>(initialUrlState.query ? "search" : "videos");
  // Mobile only: the player is docked above the tab bar instead of full-screen.
  const [minimized, setMinimized] = useState(false);
  const [listScrolled, setListScrolled] = useState(false);
  const [queue, setQueue] = useState<VideoWithDetails[]>([]);
  const [searchQuery, setSearchQuery] = useState(initialUrlState.query ?? "");
  const [searchResults, setSearchResults] = useState<VideoWithDetails[]>([]);
  const [searching, setSearching] = useState(false);
  const searchDebounceRef = useRef<ReturnType<typeof setTimeout>>(null);

  const markWatched = useCallback((videoId: string) => {
    updateConfig((prev) => {
      if (prev.watchedIds.includes(videoId)) return prev;
      const next = [videoId, ...prev.watchedIds].slice(0, 1000);
      return { ...prev, watchedIds: next };
    });
  }, [updateConfig]);

  const pageTokensRef = useRef<Record<string, string>>({});
  const sentinelRef = useRef<HTMLDivElement>(null);
  const loadMoreRef = useRef<(() => Promise<void>) | null>(null);
  const genRef = useRef(0);
  const loadingMoreRef = useRef(false);
  const loadIdRef = useRef(0);
  const pendingVideoIdRef = useRef<string | null>(initialUrlState.videoId);

  // Wrap YouTube API calls with token refresh on 401
  const withRetry = useCallback(async <T,>(fn: () => Promise<T>): Promise<T> => {
    try {
      return await fn();
    } catch (err: any) {
      if (err?.status === 401) {
        const newToken = await refreshAccessToken();
        setYouTubeToken(newToken);
        return await fn();
      }
      throw err;
    }
  }, []);

  const loadVideos = useCallback(async () => {
    // A slower load for the previous profile must not overwrite this one, and
    // neither must a page that loadMore requested before it.
    const loadId = ++loadIdRef.current;
    const isStale = () => loadId !== loadIdRef.current;
    genRef.current++;
    setLoading(true);
    setError(null);
    pageTokensRef.current = {};
    const currentChannels = channels;
    try {
      const channelResults = await Promise.allSettled(
        currentChannels.map(async (handle) => {
          const ch = await withRetry(() => resolveChannel(handle));
          return ch ? { handle, ...ch } : null;
        })
      );
      if (isStale()) return;
      const resolved = channelResults
        .filter((r) => r.status === "fulfilled" && r.value != null)
        .map((r) => (r as PromiseFulfilledResult<any>).value as ChannelInfo);

      const infoMap = new Map<string, ChannelInfo>();
      for (const ch of resolved) {
        infoMap.set(ch.handle, ch);
      }
      setChannelInfos(infoMap);

      const videoResults = await Promise.allSettled(
        resolved.map((ch) => withRetry(() => getLatestVideos(ch.uploadsPlaylistId, ch.handle)))
      );
      if (isStale()) return;
      const allVideos: VideoWithDetails[] = [];
      const tokens: Record<string, string> = {};
      videoResults.forEach((r, i) => {
        if (r.status === "fulfilled") {
          allVideos.push(...r.value.videos);
          if (r.value.nextPageToken) {
            tokens[resolved[i].handle] = r.value.nextPageToken;
          }
        }
      });

      allVideos.sort(
        (a, b) =>
          new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime()
      );
      pageTokensRef.current = tokens;
      setVideos(allVideos);

      const pendingId = pendingVideoIdRef.current;
      if (pendingId) {
        pendingVideoIdRef.current = null;
        const found = allVideos.find(v => v.videoId === pendingId);
        if (found) {
          setSelectedVideo(found);
          markWatched(found.videoId);
        } else {
          withRetry(() => getVideoById(pendingId)).then(v => {
            if (v) {
              setSelectedVideo(v);
              markWatched(v.videoId);
            }
          });
        }
      }
    } catch (err: any) {
      if (!isStale()) setError(err.message);
    } finally {
      if (!isStale()) setLoading(false);
    }
  }, [markWatched, channels, withRetry]);

  const loadMore = useCallback(async () => {
    if (loadingMoreRef.current) return;
    const tokens = pageTokensRef.current;
    const handles = selectedChannels.size === channels.length ? Object.keys(tokens) : [...selectedChannels].filter(h => tokens[h]);
    if (handles.length === 0) return;
    const gen = genRef.current;
    loadingMoreRef.current = true;
    setLoadingMore(true);
    try {
      const infos = handles.map(h => channelInfos.get(h)).filter(Boolean) as ChannelInfo[];
      const results = await Promise.allSettled(
        infos.map((info) => withRetry(() => getLatestVideos(info.uploadsPlaylistId, info.handle, 10, tokens[info.handle])))
      );
      if (gen !== genRef.current) return;
      const newVideos: VideoWithDetails[] = [];
      const newTokens = { ...pageTokensRef.current };
      results.forEach((r, i) => {
        if (r.status === "fulfilled") {
          newVideos.push(...r.value.videos);
          if (r.value.nextPageToken) {
            newTokens[infos[i].handle] = r.value.nextPageToken;
          } else {
            delete newTokens[infos[i].handle];
          }
        }
      });
      pageTokensRef.current = newTokens;
      setVideos((prev) => {
        const seen = new Set(prev.map(v => v.videoId));
        const deduped = newVideos.filter(v => !seen.has(v.videoId));
        const combined = [...prev, ...deduped];
        combined.sort(
          (a, b) =>
            new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime()
        );
        return combined;
      });
    } finally {
      loadingMoreRef.current = false;
      setLoadingMore(false);
    }
  }, [selectedChannels, channelInfos, channels, withRetry]);

  useEffect(() => {
    loadVideos();
  }, [loadVideos]);

  useEffect(() => {
    genRef.current++;
    loadMoreRef.current = loadMore;
  }, [loadMore]);

  useEffect(() => {
    const el = sentinelRef.current;
    if (!el) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0].isIntersecting) {
          loadMoreRef.current?.();
        }
      },
      // The mobile feed scrolls in its own container, and rootMargin only takes
      // effect there when that container is the root.
      { root: el.closest("[data-scroll]"), rootMargin: isMobile ? "600px" : "200px" }
    );
    observer.observe(el);
    return () => observer.disconnect();
  });

  const profileIndex = useMemo(() => {
    const idx = profiles.findIndex((p) => p.id === activeProfileId);
    return idx >= 0 ? idx : 0;
  }, [profiles, activeProfileId]);

  useUrlSync(
    isMobile && minimized ? null : selectedVideo?.videoId ?? null,
    selectedChannels,
    channels,
    profileIndex,
    isMobile && tab !== "search" ? "" : searchQuery,
    isMobile,
    (parsed) => {
      if (!isMobile || parsed.query) setSearchQuery(parsed.query ?? "");
      if (parsed.videoId) {
        setMinimized(false);
        const found = videos.find(v => v.videoId === parsed.videoId);
        if (found) {
          setSelectedVideo(found);
        } else {
          withRetry(() => getVideoById(parsed.videoId!)).then(v => setSelectedVideo(v));
        }
      } else if (isMobile) {
        setMinimized(true); // going back docks the player and keeps it playing
      } else {
        setSelectedVideo(null);
      }
      const idx = parsed.profileIndex;
      if (idx !== null && !isNaN(idx) && idx >= 0 && idx < profiles.length) {
        const profile = profiles[idx];
        if (profile.id !== activeProfileId) {
          setActiveProfileId(profile.id);
          setSelectedChannels(new Set(profile.channels));
          setVideos([]);
          setChannelInfos(new Map());
        }
      } else if (activeProfileId !== profiles[0].id) {
        setActiveProfileId(profiles[0].id);
        setSelectedChannels(new Set(profiles[0].channels));
        setVideos([]);
        setChannelInfos(new Map());
      }
    },
  );

  const handleAddChannel = (handle: string) => {
    if (isAllProfile) return;
    updateConfig((prev) => ({
      ...prev,
      profiles: prev.profiles.map((p) =>
        p.id === activeProfileId && !p.channels.includes(handle)
          ? { ...p, channels: [...p.channels, handle] }
          : p
      ),
    }));
    setSelectedChannels((prev) => new Set([...prev, handle]));
  };

  const handleRemoveChannel = (handle: string) => {
    if (isAllProfile) return;
    updateConfig((prev) => ({
      ...prev,
      profiles: prev.profiles.map((p) =>
        p.id === activeProfileId
          ? { ...p, channels: p.channels.filter((c) => c !== handle) }
          : p
      ),
    }));
    setSelectedChannels((prev) => {
      const next = new Set(prev);
      next.delete(handle);
      // Removing the only channel in the filter would leave nothing selected.
      return next.size > 0 ? next : new Set(channels.filter((c) => c !== handle));
    });
    setVideos((prev) => prev.filter((v) => v.handle !== handle));
  };

  // Search results replace the video list entirely, so a lingering query would
  // hide the videos of whichever profile you just picked.
  const clearSearch = () => {
    if (searchDebounceRef.current) clearTimeout(searchDebounceRef.current);
    setSearchQuery("");
    setSearchResults([]);
    setSearching(false);
  };

  const switchProfile = (id: string) => {
    setActiveProfileId(id);
    const profile = profiles.find((p) => p.id === id) || profiles[0];
    setSelectedChannels(new Set(profile.channels));
    setVideos([]);
    setChannelInfos(new Map());
    clearSearch();
  };

  const handleAddProfile = (name: string, emoji: string) => {
    const newProfile: Profile = {
      id: crypto.randomUUID(),
      name,
      emoji,
      channels: [],
    };
    updateConfig((prev) => ({
      ...prev,
      profiles: [...prev.profiles, newProfile],
    }));
    setActiveProfileId(newProfile.id);
    setSelectedChannels(new Set());
    setVideos([]);
    setChannelInfos(new Map());
    clearSearch();
  };

  const handleDeleteProfile = (id: string) => {
    if (id === ALL_PROFILE_ID) return;
    if (realProfiles.length <= 1) return;
    updateConfig((prev) => ({
      ...prev,
      profiles: prev.profiles.filter((p) => p.id !== id),
    }));
    if (activeProfileId === id) {
      const remaining = realProfiles.filter((p) => p.id !== id);
      switchProfile(remaining[0].id);
    }
  };

  const handleSignOut = async () => {
    await doSignOut();
  };

  const addToQueue = useCallback((video: VideoWithDetails) => {
    setQueue((prev) => prev.some((v) => v.videoId === video.videoId) ? prev : [...prev, video]);
  }, []);

  const removeFromQueue = useCallback((videoId: string) => {
    setQueue((prev) => prev.filter((v) => v.videoId !== videoId));
  }, []);

  const openVideo = (video: VideoWithDetails) => {
    removeFromQueue(video.videoId); // it's playing now, not next
    markWatched(video.videoId);
    setSelectedVideo(video);
    setMinimized(false);
  };

  // Leaves `minimized` alone, so the queue can advance while the player is docked.
  const playQueued = (videoId: string) => {
    const video = queue.find((v) => v.videoId === videoId);
    if (!video) return;
    removeFromQueue(videoId);
    markWatched(videoId);
    setSelectedVideo(video);
  };

  const minimizePlayer = () => {
    // Undo the history entry that opening the player added; the popstate
    // handler then docks it, exactly as the system back gesture would.
    if (window.history.state?.playerLayer) window.history.back();
    else setMinimized(true);
  };

  const closePlayer = () => {
    if (isMobile && !minimized && window.history.state?.playerLayer) window.history.back();
    setSelectedVideo(null);
  };

  const handleImport = (assignments: Map<string, string>) => {
    updateConfig((prev) => {
      const updated = prev.profiles.map((p) => {
        const newHandles = [...assignments.entries()]
          .filter(([, pid]) => pid === p.id)
          .map(([handle]) => handle)
          .filter((h) => !p.channels.includes(h));
        if (newHandles.length === 0) return p;
        return { ...p, channels: [...p.channels, ...newHandles] };
      });
      return { ...prev, profiles: updated };
    });
    const visible = [...assignments]
      .filter(([, pid]) => isAllProfile || pid === activeProfileId)
      .map(([handle]) => handle);
    setSelectedChannels((prev) => new Set([...prev, ...visible]));
    setImportOpen(false);
  };

  useEffect(() => {
    document.title = selectedVideo ? `${selectedVideo.title} · Tubo` : "Tubo";
    return () => {
      document.title = "Tubo";
    };
  }, [selectedVideo]);

  useEffect(() => {
    if (searchDebounceRef.current) clearTimeout(searchDebounceRef.current);
    const q = searchQuery.trim();
    if (q.length < 2) { setSearchResults([]); setSearching(false); return; }
    setSearching(true);
    searchDebounceRef.current = setTimeout(async () => {
      try {
        const results = await withRetry(() => searchVideos(q));
        setSearchResults(results);
      } catch {
        setSearchResults([]);
      } finally {
        setSearching(false);
      }
    }, 400);
    return () => { if (searchDebounceRef.current) clearTimeout(searchDebounceRef.current); };
  }, [searchQuery, withRetry]);

  const isSearching = searchQuery.trim().length >= 2;

  const allSelected = selectedChannels.size === channels.length;

  // Safe-to-display watermark, so the merged feed stays correctly date-sorted.
  // Each channel is fetched a page at a time, so a channel that still has more
  // pages (a pending nextPageToken) may hold unfetched videos newer than ones
  // we'd otherwise show from other channels. Its oldest *fetched* video is an
  // upper bound on the dates of its *unfetched* videos, so we can only safely
  // show videos at least as new as the newest of those per-channel boundaries.
  // Anything older is withheld until loadMore advances every pending channel
  // past it — preventing recent videos from popping in above the fold on scroll.
  const pageTokens = pageTokensRef.current;
  const relevantHandles = allSelected
    ? channels
    : channels.filter((h) => selectedChannels.has(h));
  const oldestByHandle = new Map<string, number>();
  for (const v of videos) {
    const t = new Date(v.publishedAt).getTime();
    const cur = oldestByHandle.get(v.handle);
    if (cur === undefined || t < cur) oldestByHandle.set(v.handle, t);
  }
  let cutoff = -Infinity;
  for (const h of relevantHandles) {
    if (!pageTokens[h]) continue; // exhausted channel — nothing more to wait for
    const oldest = oldestByHandle.get(h);
    if (oldest !== undefined && oldest > cutoff) cutoff = oldest;
  }

  const filteredVideos = (allSelected
    ? videos
    : videos.filter((v) => selectedChannels.has(v.handle))
  )
    .filter((v) => new Date(v.publishedAt).getTime() >= cutoff)
    .filter((v) => !filterShorts || v.duration === 0 || v.duration > 180);

  const hasMore = relevantHandles.some((h) => pageTokens[h]);
  const queuedIds = new Set(queue.map((v) => v.videoId));

  const settingsProps = {
    channels,
    channelInfos,
    activeProfile: currentProfile,
    filterShorts,
    userName: user.displayName || "",
    userPhoto: user.photoURL || "",
    onAdd: handleAddChannel,
    onRemove: handleRemoveChannel,
    onUpdateProfile: (updates: { name?: string; emoji?: string }) => {
      updateConfig((prev) => ({
        ...prev,
        profiles: prev.profiles.map((p) => (p.id === activeProfileId ? { ...p, ...updates } : p)),
      }));
    },
    onToggleFilterShorts: () => updateConfig((prev) => ({ ...prev, filterShorts: !prev.filterShorts })),
    onSignOut: handleSignOut,
    onImportSubscriptions: () => { setSettingsOpen(false); setImportOpen(true); },
  };

  return (
    <div className={`flex h-dvh bg-[#1c1714] text-[#c4b5a0] ${isMobile ? "" : "pt-[env(safe-area-inset-top)]"}`}>
      {isMobile ? (
        <MobileBrowse
          tab={tab}
          onTab={setTab}
          inert={selectedVideo !== null && !minimized}
          playerOpen={selectedVideo !== null}
          feed={{
            profiles,
            profile: currentProfile,
            onSwitchProfile: switchProfile,
            onAddProfile: handleAddProfile,
            channelInfos,
            selectedChannels,
            onSelectChannels: setSelectedChannels,
            videos: filteredVideos,
            loading,
            error,
            onRefresh: loadVideos,
            hasMore,
            sentinelRef,
            watchedIds,
            queuedIds,
            activeVideoId: selectedVideo?.videoId,
            onOpen: openVideo,
            onToggleQueue: (v) => (queuedIds.has(v.videoId) ? removeFromQueue(v.videoId) : addToQueue(v)),
            onManageChannels: () => setTab("settings"),
          }}
          search={{ query: searchQuery, onQuery: setSearchQuery, results: searchResults, searching }}
          queue={queue}
          onPlayQueued={(id) => { playQueued(id); setMinimized(false); }}
          settings={
            <SettingsContent
              key={activeProfileId}
              {...settingsProps}
              onDeleteProfile={realProfiles.length > 1 ? () => handleDeleteProfile(activeProfileId) : undefined}
            />
          }
        />
      ) : (
      <div className={`${selectedVideo ? "w-[420px] min-w-[420px] border-r border-[#302a22]" : "w-full"} h-full flex flex-col bg-[#1c1714] p-3`}>
        <div className="flex items-center justify-between mb-3 px-1 gap-3">
          <div className="flex items-center gap-2 shrink-0">
            <h1 className="text-lg font-bold text-[#d4c5b0]"><button onClick={() => { setSelectedVideo(null); }} className="cursor-pointer hover:text-[#e8d9c4]">Tubo</button></h1>
            <ProfileSwitcher
              profiles={profiles}
              activeProfile={currentProfile}
              onSwitch={switchProfile}
              onAdd={handleAddProfile}
              onDelete={handleDeleteProfile}
            />
          </div>
          {!selectedVideo && (
            <div className="relative flex-1 max-w-md">
              <input
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search videos..."
                className="w-full px-3 py-2 rounded-lg bg-[#0e0c0a] border border-[#3a332a] focus:outline-none focus:border-[#a08860] text-[#c4b5a0] placeholder-[#5a5044] text-sm"
              />
              {searchQuery && (
                <button
                  onClick={() => { setSearchQuery(""); setSearchResults([]); }}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-[#5a5044] hover:text-[#8a7e6e] cursor-pointer"
                >
                  &times;
                </button>
              )}
            </div>
          )}
          <div className="flex items-center gap-1 shrink-0">
            {!isAllProfile && (
              <button
                onClick={() => setSettingsOpen(true)}
                className="p-2 text-base text-[#5a5044] hover:text-[#8a7e6e] cursor-pointer"
                title="Settings"
              >
                &#9881;
              </button>
            )}
            <button
              onClick={loadVideos}
              disabled={loading}
              className="p-2 text-xs text-[#5a5044] hover:text-[#8a7e6e] cursor-pointer disabled:opacity-50"
            >
              {loading ? "Loading..." : "Refresh"}
            </button>
          </div>
        </div>

        {/* Search bar for sidebar mode */}
        {selectedVideo && (
          <div className="relative mb-2 px-1">
            <input
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search videos..."
              className="w-full px-3 py-2 rounded-lg bg-[#0e0c0a] border border-[#3a332a] focus:outline-none focus:border-[#a08860] text-[#c4b5a0] placeholder-[#5a5044] text-sm"
            />
            {searchQuery && (
              <button
                onClick={() => { setSearchQuery(""); setSearchResults([]); }}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-[#5a5044] hover:text-[#8a7e6e] cursor-pointer"
              >
                &times;
              </button>
            )}
          </div>
        )}

        {!isSearching && (
          <ChannelPills
            channels={channels}
            channelInfos={channelInfos}
            selectedChannels={selectedChannels}
            onToggle={(handle) => {
              setSelectedChannels((prev) => {
                const next = new Set(prev);
                if (next.has(handle)) {
                  next.delete(handle);
                } else {
                  next.add(handle);
                }
                return next;
              });
            }}
            onSelectAll={() => setSelectedChannels(new Set(channels))}
            onOnly={(handle) => setSelectedChannels(new Set([handle]))}
          />
        )}

        <div className={`relative flex-1 overflow-y-auto min-h-0 ${!isSearching && !selectedVideo ? "grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5 gap-3 content-start" : "space-y-1"}`} onScroll={(e) => setListScrolled(e.currentTarget.scrollTop > 0)}>
          {selectedVideo && <div className={`sticky top-0 h-3 -mb-3 z-10 pointer-events-none bg-gradient-to-b from-[#1c1714] to-transparent transition-opacity ${listScrolled ? "opacity-100" : "opacity-0"}`} />}

          {isSearching ? (
            <>
              {searching && <p className="text-sm text-[#5a5044] px-1 text-center py-4">Searching...</p>}
              {!searching && searchResults.length === 0 && <p className="text-sm text-[#5a5044] px-1 text-center py-4">No results found</p>}
              {searchResults.map((v) => (
                <VideoCard
                  key={v.videoId}
                  video={v}
                  isActive={selectedVideo?.videoId === v.videoId}
                  watched={watchedIds.has(v.videoId)}
                  onClick={() => openVideo(v)}
                />
              ))}
            </>
          ) : (
            <>
              {error && <p className="text-sm text-red-400 px-1">{error}</p>}
              {!loading && filteredVideos.length === 0 && !error && (
                <p className="text-sm text-[#5a5044] px-1 text-center">
                  No videos found.{" "}
                  {!isAllProfile && (
                    <button onClick={() => setSettingsOpen(true)} className="underline hover:text-[#8a7e6e] cursor-pointer">Add some channels</button>
                  )}
                </p>
              )}
              {filteredVideos.map((v) => (
                <VideoCard
                  key={v.videoId}
                  video={v}
                  isActive={selectedVideo?.videoId === v.videoId}
                  watched={watchedIds.has(v.videoId)}
                  queued={queue.some((q) => q.videoId === v.videoId)}
                  grid={!selectedVideo}
                  onClick={() => openVideo(v)}
                  onQueue={() => addToQueue(v)}
                />
              ))}
              {hasMore && (
                <div ref={sentinelRef} className="py-4 text-center text-sm text-[#5a5044]">
                  {loadingMore ? "Loading..." : ""}
                </div>
              )}
            </>
          )}
        </div>
      </div>

      )}

      {selectedVideo && (
        <WatchPane
          mode={!isMobile ? "desktop" : minimized ? "mini" : "full"}
          video={selectedVideo}
          avatar={channelInfos.get(selectedVideo.handle)?.thumbnail}
          queue={queue}
          onPlayQueued={playQueued}
          onRemoveQueued={removeFromQueue}
          onMinimize={minimizePlayer}
          onExpand={() => setMinimized(false)}
          onClose={closePlayer}
        />
      )}

      {settingsOpen && !isMobile && !isAllProfile && (
        <SettingsPanel
          {...settingsProps}
          onClose={() => setSettingsOpen(false)}
        />
      )}

      {importOpen && (
        <ImportWizard
          profiles={realProfiles}
          existingChannels={new Set(realProfiles.flatMap((p) => p.channels))}
          onImport={handleImport}
          onClose={() => setImportOpen(false)}
        />
      )}
    </div>
  );
}
