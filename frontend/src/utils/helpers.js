import { format, isToday, isYesterday, formatDistanceToNow } from 'date-fns';

export const formatMessageTime = (date) => {
  const d = new Date(date);
  return format(d, 'HH:mm');
};

export const formatMessageDate = (date) => {
  const d = new Date(date);
  if (isToday(d)) return 'Today';
  if (isYesterday(d)) return 'Yesterday';
  return format(d, 'MMM d, yyyy');
};

export const formatRelative = (date) => {
  return formatDistanceToNow(new Date(date), { addSuffix: true });
};

export const getGreeting = () => {
  const hour = new Date().getHours();
  if (hour >= 5 && hour < 12) return 'Good morning';
  if (hour >= 12 && hour < 17) return 'Good afternoon';
  if (hour >= 17 && hour < 21) return 'Good evening';
  return 'Good night';
};

export const getAvatarUrl = (avatar) => {
  if (!avatar) return null;
  if (avatar.startsWith('http')) return avatar;
  return `http://localhost:3001${avatar}`;
};

export const getFileUrl = (url) => {
  if (!url) return null;
  if (url.startsWith('http')) return url;
  return `http://localhost:3001${url}`;
};

export const getInitials = (name = '') => {
  return name
    .split(' ')
    .map((n) => n[0])
    .join('')
    .toUpperCase()
    .slice(0, 2);
};

export const isImage = (mimeType) =>
  ['image/jpeg', 'image/jpg', 'image/png', 'image/gif', 'image/webp'].includes(mimeType);

export const isVideo = (mimeType) =>
  ['video/mp4', 'video/webm', 'video/ogg', 'video/quicktime', 'video/mkv'].includes(mimeType);

export const isAudio = (mimeType) =>
  ['audio/mpeg', 'audio/mp3', 'audio/ogg', 'audio/wav', 'audio/x-wav',
   'audio/mp4', 'audio/aac', 'audio/flac', 'audio/webm'].includes(mimeType);

// Parse text content into segments: text | image-url | video-url | audio-url | link
const URL_RE = /https?:\/\/[^\s<>"{}|\\^`[\]]+/g;
const IMAGE_EXT_RE = /\.(jpe?g|png|gif|webp|svg|bmp|avif)(\?[^\s]*)?$/i;
const VIDEO_EXT_RE = /\.(mp4|webm|mov|mkv|ogv)(\?[^\s]*)?$/i;
const AUDIO_EXT_RE = /\.(mp3|ogg|wav|m4a|aac|flac)(\?[^\s]*)?$/i;

export const parseMessageContent = (text) => {
  if (!text) return [];
  const segments = [];
  let lastIndex = 0;
  let match;
  URL_RE.lastIndex = 0;
  while ((match = URL_RE.exec(text)) !== null) {
    const url = match[0];
    const start = match.index;
    if (start > lastIndex) segments.push({ type: 'text', content: text.slice(lastIndex, start) });
    if (IMAGE_EXT_RE.test(url))      segments.push({ type: 'image', url });
    else if (VIDEO_EXT_RE.test(url)) segments.push({ type: 'video', url });
    else if (AUDIO_EXT_RE.test(url)) segments.push({ type: 'audio', url });
    else                             segments.push({ type: 'link',  url });
    lastIndex = start + url.length;
  }
  if (lastIndex < text.length) segments.push({ type: 'text', content: text.slice(lastIndex) });
  return segments;
};

export const formatFileSize = (bytes) => {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
};

export const shouldShowDateDivider = (messages, index) => {
  if (index === 0) return true;
  const curDate = new Date(messages[index].createdAt);
  const prevDate = new Date(messages[index - 1].createdAt);
  return (
    curDate.getDate() !== prevDate.getDate() ||
    curDate.getMonth() !== prevDate.getMonth() ||
    curDate.getFullYear() !== prevDate.getFullYear()
  );
};

export const groupReactions = (reactions) => {
  const grouped = {};
  for (const r of reactions) {
    if (!grouped[r.emoji]) grouped[r.emoji] = [];
    grouped[r.emoji].push(r.user);
  }
  return grouped;
};

export const canSendDM = (targetUser, currentUser) => {
  if (!targetUser || !currentUser) return false;
  if (targetUser.dmPrivacy === 'none') return false;
  if (targetUser.dmPrivacy === 'friends') {
    return currentUser.friends?.includes(targetUser._id);
  }
  return true;
};
