export default function ChannelAvatar({ src, name, className = "w-9 h-9" }: {
  src?: string;
  name: string;
  className?: string;
}) {
  return src ? (
    <img src={src} alt="" loading="lazy" referrerPolicy="no-referrer" className={`${className} shrink-0 rounded-full object-cover bg-[#302a22]`} />
  ) : (
    <span aria-hidden="true" className={`${className} shrink-0 rounded-full bg-[#302a22] text-[#a89a86] flex items-center justify-center font-semibold uppercase`}>
      {name.charAt(0)}
    </span>
  );
}
