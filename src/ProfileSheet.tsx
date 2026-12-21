import { useState } from "react";
import { Profile, ALL_PROFILE_ID } from "./profiles";
import BottomSheet from "./BottomSheet";
import EmojiPickerButton from "./EmojiPickerButton";
import { CheckIcon, PlusIcon } from "./icons";

export default function ProfileSheet({ profiles, activeId, onSwitch, onAdd, onClose }: {
  profiles: Profile[];
  activeId: string;
  onSwitch: (id: string) => void;
  onAdd: (name: string, emoji: string) => void;
  onClose: () => void;
}) {
  const [creating, setCreating] = useState(false);
  const [name, setName] = useState("");
  const [emoji, setEmoji] = useState("");

  return (
    <BottomSheet title="Profiles" onClose={onClose}>
      {profiles.map((p) => {
        const isAll = p.id === ALL_PROFILE_ID;
        const active = p.id === activeId;
        return (
          <button
            key={p.id}
            onClick={() => { onSwitch(p.id); onClose(); }}
            aria-current={active}
            className={`flex items-center gap-3 w-full min-h-14 px-3 rounded-xl text-left cursor-pointer active:bg-[#302a22] ${active ? "bg-[#302a22]" : ""}`}
          >
            <span className="w-8 text-center text-xl">{isAll ? "✳️" : p.emoji}</span>
            <span className="flex-1 min-w-0">
              <span className="block truncate text-base text-[#e0d2be]">{isAll ? "All profiles" : p.name}</span>
              <span className="block text-[13px] text-[#94887a]">{p.channels.length} channel{p.channels.length === 1 ? "" : "s"}</span>
            </span>
            {active && <CheckIcon className="w-5 h-5 text-[#d4a574]" />}
          </button>
        );
      })}
      {creating ? (
        <form
          className="flex items-center gap-2 px-3 pt-3"
          onSubmit={(e) => {
            e.preventDefault();
            if (!name.trim()) return;
            onAdd(name.trim(), emoji || "📁");
            onClose();
          }}
        >
          <EmojiPickerButton value={emoji} onChange={setEmoji} />
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Profile name"
            aria-label="Profile name"
            autoFocus
            className="flex-1 min-w-0 h-11 px-3 rounded-lg bg-[#0e0c0a] border border-[#3a332a] text-[#c4b5a0] placeholder-[#857969] focus:outline-none focus:border-[#a08860]"
          />
          <button type="submit" disabled={!name.trim()} className="h-11 px-4 rounded-lg bg-[#7a6a50] text-[#1c1714] font-medium cursor-pointer disabled:opacity-50">Add</button>
        </form>
      ) : (
        <button onClick={() => setCreating(true)} className="flex items-center gap-3 w-full min-h-14 px-3 rounded-xl text-left text-[#a89a86] cursor-pointer active:bg-[#302a22]">
          <span className="w-8 flex justify-center"><PlusIcon className="w-5 h-5" /></span>
          New profile
        </button>
      )}
    </BottomSheet>
  );
}
