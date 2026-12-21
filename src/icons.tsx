import { ReactNode } from "react";

function icon(paths: ReactNode) {
  return function Icon({ className = "w-6 h-6" }: { className?: string }) {
    return (
      <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        {paths}
      </svg>
    );
  };
}

export const VideosIcon = icon(<><rect x="3" y="7" width="18" height="13" rx="3" /><path d="m8 3 4 4 4-4" /><path d="m10.5 11 4 2.5-4 2.5z" fill="currentColor" /></>);
export const SearchIcon = icon(<><circle cx="11" cy="11" r="7" /><path d="m20 20-4-4" /></>);
export const QueueIcon = icon(<><path d="M4 6h16M4 12h9M4 18h9" /><path d="m17 12.5 4 2.75-4 2.75z" fill="currentColor" /></>);
export const SettingsIcon = icon(<><path d="M4 7h9M19 7h1M4 17h1M11 17h9" /><circle cx="16" cy="7" r="2.5" /><circle cx="8" cy="17" r="2.5" /></>);
export const FilterIcon = icon(<path d="M4 7h16M7 12h10M10 17h4" />);
export const RefreshIcon = icon(<><path d="M20 11a8 8 0 1 0-2.3 6.3" /><path d="M20 5v6h-6" /></>);
export const ChevronDownIcon = icon(<path d="m6 9 6 6 6-6" />);
export const CloseIcon = icon(<path d="M6 6l12 12M18 6 6 18" />);
export const CheckIcon = icon(<path d="m5 12.5 4.5 4.5L19 7.5" />);
export const PlusIcon = icon(<path d="M12 5v14M5 12h14" />);
export const PlayIcon = icon(<path d="m8 5 11 7-11 7z" fill="currentColor" />);
export const PauseIcon = icon(<path d="M9 5v14M15 5v14" strokeWidth="3.5" />);
export const NextIcon = icon(<><path d="m6 5 10 7-10 7z" fill="currentColor" /><path d="M19 5v14" /></>);
export const ExternalIcon = icon(<><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6" /><path d="M15 3h6v6" /><path d="M10 14 21 3" /></>);
