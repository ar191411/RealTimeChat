import { useEffect, useRef } from 'react';
import EmojiPicker from 'emoji-picker-react';

export default function EmojiPickerComponent({ onEmojiClick, onClose }) {
  const containerRef = useRef(null);

  // Close on outside click
  useEffect(() => {
    const handler = (e) => {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        onClose?.();
      }
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, [onClose]);

  return (
    <div ref={containerRef}>
      <EmojiPicker
        onEmojiClick={onEmojiClick}
        theme="dark"
        skinTonesDisabled={false}
        searchDisabled={false}
        lazyLoadEmojis
        height={380}
        width={320}
        previewConfig={{ showPreview: false }}
      />
    </div>
  );
}
