import { useState } from 'react';

function getInitials(name) {
  const parts = String(name || '')
    .trim()
    .split(/\s+/);
  if (parts.length === 0 || !parts[0]) return 'FM';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function MemberAvatar({
  member,
  sizeClass = 'w-12 h-12',
  textSizeClass = 'text-base',
}) {
  const [imgFailed, setImgFailed] = useState(false);
  const name = member?.name || 'Member';
  const showImage = Boolean(member?.avatarUrl && !imgFailed);

  if (showImage) {
    return (
      <img
        src={member.avatarUrl}
        alt={name}
        referrerPolicy="no-referrer"
        onError={() => setImgFailed(true)}
        className={`${sizeClass} rounded-full object-cover border-2 border-[#93C5FD] shrink-0 bg-[#DBEAFE]`}
      />
    );
  }

  return (
    <div
      className={`${sizeClass} rounded-full bg-[#DBEAFE] text-[#1E40AF] border-2 border-[#93C5FD] flex items-center justify-center font-display font-bold ${textSizeClass} shrink-0`}
      aria-label={name}
    >
      {getInitials(name)}
    </div>
  );
}
