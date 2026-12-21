import { ReactNode, useState, useEffect, useRef } from "react";
import { Profile, ALL_PROFILE_ID } from "./profiles";
import { searchChannels, ChannelSearchResult } from "./youtube";
import { ChannelInfo } from "./utils";
import EmojiPickerButton from "./EmojiPickerButton";
import ChannelAvatar from "./ChannelAvatar";
import { CloseIcon } from "./icons";

interface SettingsProps {
  channels: string[];
  channelInfos: Map<string, ChannelInfo>;
  activeProfile: Profile;
  filterShorts: boolean;
  userName: string;
  userPhoto: string;
  onAdd: (handle: string) => void;
  onRemove: (handle: string) => void;
  onUpdateProfile: (updates: { name?: string; emoji?: string }) => void;
  onToggleFilterShorts: () => void;
  onSignOut: () => void;
  onImportSubscriptions: () => void;
  /** Shown only when given. Confirmation is handled here. */
  onDeleteProfile?: () => void;
}

/** Settings body, shown in a dialog on desktop and as a tab on mobile. */
export function SettingsContent({
  channels,
  channelInfos,
  activeProfile,
  filterShorts,
  userName,
  userPhoto,
  onAdd,
  onRemove,
  onUpdateProfile,
  onToggleFilterShorts,
  onSignOut,
  onImportSubscriptions,
  onDeleteProfile,
}: SettingsProps) {
  const isAllProfile = activeProfile.id === ALL_PROFILE_ID;
  const [newChannel, setNewChannel] = useState("");
  const [suggestions, setSuggestions] = useState<ChannelSearchResult[]>([]);
  const [searching, setSearching] = useState(false);
  const debounceRef = useRef<ReturnType<typeof setTimeout>>(null);
  const [profileName, setProfileName] = useState(activeProfile.name);
  const [profileEmoji, setProfileEmoji] = useState(activeProfile.emoji);

  useEffect(() => {
    if (debounceRef.current) clearTimeout(debounceRef.current);
    const q = newChannel.trim();
    if (q.length < 2) { setSuggestions([]); setSearching(false); return; }
    setSearching(true);
    debounceRef.current = setTimeout(async () => {
      try {
        const results = await searchChannels(q);
        setSuggestions(results.filter(r => r.handle && !channels.includes(r.handle)));
      } catch {
        setSuggestions([]);
      } finally {
        setSearching(false);
      }
    }, 400);
    return () => { if (debounceRef.current) clearTimeout(debounceRef.current); };
  }, [newChannel, channels]);

  const selectSuggestion = (result: ChannelSearchResult) => {
    onAdd(result.handle);
    setNewChannel("");
    setSuggestions([]);
  };

  return (
    <div className="space-y-7 md:space-y-6">
      {isAllProfile ? (
        <p className="text-sm leading-relaxed text-[#94887a]">
          You're viewing all profiles together. Switch to a single profile to edit it and its channels.
        </p>
      ) : (
        <>
          <Section title="Profile">
            <div className="flex items-center gap-2">
              <EmojiPickerButton
                value={profileEmoji}
                onChange={(emoji) => { setProfileEmoji(emoji); onUpdateProfile({ emoji }); }}
              />
              <input
                value={profileName}
                onChange={(e) => setProfileName(e.target.value)}
                onBlur={() => { if (profileName.trim() && profileName !== activeProfile.name) onUpdateProfile({ name: profileName.trim() }); }}
                aria-label="Profile name"
                className={INPUT}
              />
            </div>
            {onDeleteProfile && (
              <button
                onClick={() => { if (window.confirm(`Delete the profile "${activeProfile.name}" and its channel list?`)) onDeleteProfile(); }}
                className="h-11 text-sm text-red-400 cursor-pointer"
              >
                Delete profile
              </button>
            )}
          </Section>

          <Section title={`Channels (${channels.length})`}>
            <div className="relative">
              <input
                value={newChannel}
                onChange={(e) => setNewChannel(e.target.value)}
                placeholder="Add a channel..."
                aria-label="Add a channel"
                className={INPUT}
              />
              {searching && (
                <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-[#94887a]">...</span>
              )}
            </div>
            {suggestions.length > 0 && (
              <div className="rounded-lg bg-[#1c1714] border border-[#3a332a] overflow-hidden">
                {suggestions.map((s) => (
                  <button
                    key={s.id}
                    onClick={() => selectSuggestion(s)}
                    className="flex items-center gap-3 w-full px-3 py-2.5 md:py-2 text-left hover:bg-[#302a22] cursor-pointer transition-colors"
                  >
                    <ChannelAvatar src={s.thumbnail} name={s.title} className="w-8 h-8" />
                    <div className="min-w-0">
                      <p className="text-sm text-[#c4b5a0] truncate">{s.title}</p>
                      <p className="text-xs text-[#94887a] truncate">@{s.handle}</p>
                    </div>
                  </button>
                ))}
              </div>
            )}
            <button
              onClick={onImportSubscriptions}
              className="w-full h-11 md:h-10 rounded-lg border border-[#3a332a] text-sm text-[#a89a86] hover:text-[#c4b5a0] hover:border-[#5a5044] cursor-pointer transition-colors"
            >
              Import from YouTube
            </button>
            <div>
              {channels.map((handle) => {
                const info = channelInfos.get(handle);
                const label = info?.title || handle;
                return (
                  <div key={handle} className="flex items-center gap-3 min-h-14 md:min-h-12">
                    <ChannelAvatar src={info?.thumbnail} name={label} className="w-8 h-8" />
                    <div className="flex-1 min-w-0">
                      <p className="text-sm text-[#c4b5a0] truncate">{label}</p>
                      <p className="text-xs text-[#94887a] truncate">@{handle}</p>
                    </div>
                    <button
                      onClick={() => onRemove(handle)}
                      aria-label={`Remove ${label}`}
                      className="shrink-0 w-11 h-11 -mr-3 flex items-center justify-center text-[#94887a] hover:text-red-400 cursor-pointer"
                    >
                      <CloseIcon className="w-5 h-5 md:w-4 md:h-4" />
                    </button>
                  </div>
                );
              })}
            </div>
          </Section>
        </>
      )}

      <Section title="Preferences">
        <label className="flex items-center justify-between min-h-11 cursor-pointer">
          <span className="text-sm text-[#c4b5a0]">Hide short videos (&lt;3min)</span>
          <button
            role="switch"
            aria-checked={filterShorts}
            onClick={onToggleFilterShorts}
            className={`w-12 h-7 rounded-full transition-colors cursor-pointer ${filterShorts ? "bg-[#7a6a50]" : "bg-[#3a332a]"}`}
          >
            <div className={`w-5 h-5 rounded-full bg-[#d4c5b0] transition-transform mx-1 ${filterShorts ? "translate-x-5" : "translate-x-0"}`} />
          </button>
        </label>
      </Section>

      <Section title="Account">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <ChannelAvatar src={userPhoto} name={userName} className="w-8 h-8" />
            <span className="text-sm text-[#c4b5a0] truncate">{userName}</span>
          </div>
          <button onClick={onSignOut} className="shrink-0 h-11 text-sm text-[#94887a] hover:text-red-400 cursor-pointer">
            Sign out
          </button>
        </div>
      </Section>
    </div>
  );
}

const INPUT = "flex-1 min-w-0 w-full h-11 md:h-10 px-3 rounded-lg bg-[#0e0c0a] border border-[#3a332a] focus:outline-none focus:border-[#a08860] text-[#c4b5a0] placeholder-[#857969] text-sm";

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="space-y-3">
      <h3 className="text-sm font-semibold text-[#a89a86]">{title}</h3>
      {children}
    </section>
  );
}

export default function SettingsPanel({ onClose, ...props }: SettingsProps & { onClose: () => void }) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60" onClick={onClose}>
      <div
        className="bg-[#252019] border border-[#3a332a] rounded-2xl w-full max-w-md mx-4 p-6 space-y-6 max-h-[80vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-bold text-[#d4c5b0]">Settings</h2>
          <button onClick={onClose} aria-label="Close" className="text-[#5a5044] hover:text-[#8a7e6e] text-xl cursor-pointer">
            &times;
          </button>
        </div>
        <SettingsContent {...props} />
      </div>
    </div>
  );
}
