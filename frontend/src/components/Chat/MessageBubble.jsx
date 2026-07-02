import { useState, useRef } from 'react';
import { useAuth } from '../../context/AuthContext';
import Avatar from '../common/Avatar';
import {
  formatMessageTime, getFileUrl, groupReactions,
  isImage, isVideo, isAudio, formatFileSize, parseMessageContent,
} from '../../utils/helpers';
import api from '../../utils/api';
import toast from 'react-hot-toast';
import EmojiPickerComponent from './EmojiPicker';
import {
  MoreHorizontal, Smile, Edit2, Trash2, Reply, Flag,
  Download, Play, FileText,
} from 'lucide-react';

export default function MessageBubble({ message, isOwn, isConsecutive, onOpenUserProfile }) {
  const { user } = useAuth();
  const [showActions, setShowActions] = useState(false);
  const [showEmojiPicker, setShowEmojiPicker] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [editContent, setEditContent] = useState(message.content);
  const [imageOpen, setImageOpen] = useState(null);
  const actionRef = useRef(null);

  if (message.type === 'system') {
    return (
      <div className="flex items-center justify-center py-1">
        <span className="text-xs text-gray-500 bg-gray-800 px-3 py-1 rounded-full">
          {message.content}
        </span>
      </div>
    );
  }

  const handleReact = async (emoji) => {
    try {
      await api.post(`/messages/${message._id}/react`, { emoji: emoji.emoji });
      setShowEmojiPicker(false);
    } catch { /* ignore */ }
  };

  const handleDelete = async () => {
    if (!confirm('Delete this message?')) return;
    try {
      await api.delete(`/messages/${message._id}`);
    } catch {
      toast.error('Failed to delete');
    }
  };

  const handleEdit = async () => {
    if (!editContent.trim()) return;
    try {
      await api.put(`/messages/${message._id}`, { content: editContent });
      setIsEditing(false);
    } catch {
      toast.error('Failed to edit');
    }
  };

  const handleFlag = async () => {
    try {
      await api.post(`/messages/${message._id}/flag`, { reason: 'Inappropriate content' });
      toast.success('Message reported');
    } catch { /* ignore */ }
  };

  const reactionGroups = groupReactions(message.reactions || []);
  const isDeleted = message.isDeleted;

  return (
    <div
      className={`group flex items-start gap-2.5 px-1 py-0.5 rounded-lg hover:bg-gray-800/50 transition-colors ${
        isOwn ? 'flex-row-reverse' : ''
      } ${isConsecutive ? 'mt-0' : 'mt-3'}`}
      onMouseEnter={() => setShowActions(true)}
      onMouseLeave={() => { setShowActions(false); setShowEmojiPicker(false); }}
    >
      {/* Avatar */}
      {!isConsecutive ? (
        <button
          onClick={() => !isOwn && onOpenUserProfile(message.sender)}
          className="flex-shrink-0 mt-0.5"
        >
          <Avatar user={message.sender} size="sm" />
        </button>
      ) : (
        <div className="w-8 flex-shrink-0" />
      )}

      {/* Content */}
      <div className={`max-w-[70%] min-w-0 ${isOwn ? 'items-end' : 'items-start'} flex flex-col`}>
        {/* Name + time */}
        {!isConsecutive && (
          <div className={`flex items-center gap-2 mb-1 ${isOwn ? 'flex-row-reverse' : ''}`}>
            <button
              className="text-sm font-semibold text-gray-200 hover:underline"
              onClick={() => !isOwn && onOpenUserProfile(message.sender)}
            >
              {isOwn ? 'You' : message.sender?.username}
            </button>
            <span className="text-xs text-gray-500">{formatMessageTime(message.createdAt)}</span>
            {message.isEdited && <span className="text-xs text-gray-500">(edited)</span>}
          </div>
        )}

        {/* Reply-to */}
        {message.replyTo && !isDeleted && (
          <div className={`text-xs bg-gray-700/50 border-l-2 border-brand-500 px-2 py-1 rounded mb-1 max-w-full ${
            isOwn ? 'border-r-2 border-l-0 rounded-l-none' : 'rounded-r-none'
          }`}>
            <span className="text-gray-400 truncate block">
              {message.replyTo.content || '[attachment]'}
            </span>
          </div>
        )}

        {/* Message body */}
        {isDeleted ? (
          <div className="bg-gray-700/50 rounded-xl px-3 py-2 italic text-gray-500 text-sm">
            Message deleted
          </div>
        ) : isEditing ? (
          <div className="w-full">
            <textarea
              className="input-field text-sm w-full resize-none"
              value={editContent}
              onChange={(e) => setEditContent(e.target.value)}
              rows={2}
              autoFocus
            />
            <div className="flex gap-2 mt-1">
              <button onClick={handleEdit} className="btn-primary text-xs py-1 px-3">Save</button>
              <button onClick={() => setIsEditing(false)} className="btn-secondary text-xs py-1 px-3">Cancel</button>
            </div>
          </div>
        ) : (
          <div className={`rounded-2xl px-3 py-2 break-words ${
            isOwn
              ? 'bg-brand-600 text-white rounded-tr-sm'
              : 'bg-gray-700 text-gray-100 rounded-tl-sm'
          }`}>
            {/* Attachments */}
            {message.attachments?.map((att, i) => (
              <div key={i} className="mb-1 last:mb-0">
                {isImage(att.mimeType) ? (
                  <button onClick={() => setImageOpen(att.url)} className="block">
                    <img
                      src={getFileUrl(att.url)}
                      alt={att.originalName}
                      className="max-w-xs max-h-64 rounded-lg object-contain cursor-pointer hover:opacity-90"
                      loading="lazy"
                    />
                  </button>
                ) : isVideo(att.mimeType) ? (
                  <video
                    src={getFileUrl(att.url)}
                    controls
                    className="max-w-xs max-h-48 rounded-lg"
                    preload="metadata"
                  />
                ) : isAudio(att.mimeType) ? (
                  <div className="flex flex-col gap-1 min-w-[260px]">
                    <p className="text-xs opacity-70 truncate">{att.originalName}</p>
                    <audio
                      src={getFileUrl(att.url)}
                      controls
                      style={{ width: '100%' }}
                      preload="metadata"
                    />
                  </div>
                ) : (
                  <a
                    href={getFileUrl(att.url)}
                    target="_blank"
                    rel="noopener noreferrer"
                    download={att.originalName}
                    className="flex items-center gap-2 bg-black/20 rounded-lg p-2 hover:bg-black/30 transition-colors"
                  >
                    <FileText size={20} />
                    <div className="min-w-0">
                      <p className="text-sm truncate">{att.originalName}</p>
                      <p className="text-xs opacity-70">{formatFileSize(att.size)}</p>
                    </div>
                    <Download size={14} className="flex-shrink-0" />
                  </a>
                )}
              </div>
            ))}

            {/* Text content — renders inline images/videos/audio from URLs */}
            {message.content && (
              <div className="text-sm whitespace-pre-wrap">
                {parseMessageContent(message.content).map((seg, i) => {
                  if (seg.type === 'image') return (
                    <button key={i} onClick={() => setImageOpen(seg.url)} className="block my-1">
                      <img
                        src={seg.url}
                        alt=""
                        className="max-w-xs max-h-64 rounded-lg object-contain hover:opacity-90"
                        loading="lazy"
                        onError={(e) => {
                          // Fall back to a link if image fails to load
                          e.currentTarget.parentElement.outerHTML =
                            `<a href="${seg.url}" target="_blank" rel="noopener noreferrer"
                               class="underline text-blue-300 break-all">${seg.url}</a>`;
                        }}
                      />
                    </button>
                  );
                  if (seg.type === 'video') return (
                    <video key={i} src={seg.url} controls
                      className="max-w-xs max-h-48 rounded-lg my-1" preload="metadata" />
                  );
                  if (seg.type === 'audio') return (
                    <div key={i} className="my-1 min-w-[260px]">
                      <audio src={seg.url} controls style={{ width: '100%' }} preload="metadata" />
                    </div>
                  );
                  if (seg.type === 'link') return (
                    <a key={i} href={seg.url} target="_blank" rel="noopener noreferrer"
                       className="underline text-blue-300 break-all">{seg.url}</a>
                  );
                  return <span key={i}>{seg.content}</span>;
                })}
              </div>
            )}
          </div>
        )}

        {/* Reactions */}
        {Object.keys(reactionGroups).length > 0 && (
          <div className={`flex flex-wrap gap-1 mt-1 ${isOwn ? 'justify-end' : ''}`}>
            {Object.entries(reactionGroups).map(([emoji, users]) => {
              const hasReacted = users.some(
                (u) => (u._id || u) === user?._id
              );
              return (
                <button
                  key={emoji}
                  onClick={() => handleReact({ emoji })}
                  className={`flex items-center gap-1 text-xs px-2 py-0.5 rounded-full border transition-colors ${
                    hasReacted
                      ? 'bg-brand-600/30 border-brand-500/50 text-brand-300'
                      : 'bg-gray-700 border-gray-600 text-gray-300 hover:bg-gray-600'
                  }`}
                  title={users.map((u) => u.username || u).join(', ')}
                >
                  <span>{emoji}</span>
                  <span>{users.length}</span>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Action buttons (on hover) */}
      {!isDeleted && showActions && (
        <div
          ref={actionRef}
          className={`flex items-center gap-0.5 bg-gray-800 border border-gray-700 rounded-lg p-0.5
                      shadow-lg flex-shrink-0 self-start mt-1 ${isOwn ? 'order-first' : ''}`}
        >
          <div className="relative">
            <button
              onClick={() => setShowEmojiPicker((v) => !v)}
              className="p-1.5 text-gray-400 hover:text-white rounded hover:bg-gray-700 transition-colors"
              title="React"
            >
              <Smile size={14} />
            </button>
            {showEmojiPicker && (
              <div className={`absolute bottom-full mb-1 z-50 ${isOwn ? 'right-0' : 'left-0'}`}>
                <EmojiPickerComponent onEmojiClick={handleReact} onClose={() => setShowEmojiPicker(false)} />
              </div>
            )}
          </div>

          {isOwn && message.type === 'text' && (
            <button
              onClick={() => setIsEditing(true)}
              className="p-1.5 text-gray-400 hover:text-white rounded hover:bg-gray-700"
              title="Edit"
            >
              <Edit2 size={14} />
            </button>
          )}

          {(isOwn || user?.role !== 'user') && (
            <button
              onClick={handleDelete}
              className="p-1.5 text-gray-400 hover:text-red-400 rounded hover:bg-gray-700"
              title="Delete"
            >
              <Trash2 size={14} />
            </button>
          )}

          {!isOwn && (
            <button
              onClick={handleFlag}
              className="p-1.5 text-gray-400 hover:text-yellow-400 rounded hover:bg-gray-700"
              title="Report"
            >
              <Flag size={14} />
            </button>
          )}
        </div>
      )}

      {/* Image lightbox */}
      {imageOpen && (
        <div
          className="fixed inset-0 bg-black/80 z-50 flex items-center justify-center p-4"
          onClick={() => setImageOpen(null)}
        >
          <img
            src={getFileUrl(imageOpen)}
            alt="Full size"
            className="max-w-full max-h-full object-contain rounded-lg"
            onClick={(e) => e.stopPropagation()}
          />
        </div>
      )}
    </div>
  );
}
