import { avatarById } from "@/lib/constants";

export default function Avatar({ avatar, size = 36, name = "" }: { avatar: string | null | undefined; size?: number; name?: string }) {
  const a = avatarById(avatar);
  return (
    <span
      className="avatar"
      style={{ width: size, height: size, background: a.bg, color: a.fg, fontSize: Math.round(size * 0.42) }}
      aria-hidden={name ? undefined : true}
      aria-label={name ? `${name}'s avatar` : undefined}
      title={name || a.label}
    >
      {a.glyph}
    </span>
  );
}
