import {
  useState, useRef, useCallback, useEffect,
} from 'react';
import { useChat } from '../../context/ChatContext';
import { useAuth } from '../../context/AuthContext';
import { useSocket } from '../../context/SocketContext';
import EmojiPickerComponent from './EmojiPicker';
import api from '../../utils/api';
import toast from 'react-hot-toast';
import {
  Send, Smile, Paperclip, X, Image, FileText, Film, Music, Mic, Square,
} from 'lucide-react';
import { getFileUrl, formatFileSize } from '../../utils/helpers';

const MAX_FILES = 5;
const TEXT_LIMIT = 5000;

export default function MessageInput() {
  const { activeChat, addMessage, loadConversations } = useChat();
  const { user } = useAuth();
  const { socket } = useSocket();
  const [content, setContent] = useState('');
  const [files, setFiles] = useState([]);
  const [isRecording, setIsRecording] = useState(false);
  const [voiceFile, setVoiceFile] = useState(null);
  const [voicePreview, setVoicePreview] = useState('');
  const [recordingTime, setRecordingTime] = useState(0);

  const mediaRecorderRef = useRef(null);
  const audioChunksRef = useRef([]);
  const recordingTimerRef = useRef(null);
  const [filePreviews, setFilePreviews] = useState([]);
  const [showEmoji, setShowEmoji] = useState(false);
  const [sending, setSending] = useState(false);
  const textareaRef = useRef(null);
  const fileInputRef = useRef(null);
  const typingTimerRef = useRef(null);
  const isTypingRef = useRef(false);

  const chatId = activeChat?.id;
  const chatType = activeChat?.type;

  // Auto-resize textarea
  useEffect(() => {
    const ta = textareaRef.current;
    if (ta) {
      ta.style.height = 'auto';
      ta.style.height = Math.min(ta.scrollHeight, 150) + 'px';
    }
  }, [content]);

  // Paste image support
  useEffect(() => {
    const handlePaste = (e) => {
      const items = e.clipboardData?.items;
      if (!items) return;
      const imageItems = Array.from(items).filter((item) => item.type.startsWith('image/'));
      if (!imageItems.length) return;
      e.preventDefault();
      const newFiles = imageItems.map((item) => item.getAsFile()).filter(Boolean);
      addFiles(newFiles);
    };
    document.addEventListener('paste', handlePaste);
    return () => document.removeEventListener('paste', handlePaste);
  }, [files]);

  const addFiles = useCallback((newFiles) => {
    if (files.length + newFiles.length > MAX_FILES) {
      toast.error(`Max ${MAX_FILES} files per message`);
      return;
    }
    const updated = [...files, ...newFiles].slice(0, MAX_FILES);
    setFiles(updated);
    // Create previews
    const previews = updated.map((file) => ({
      name: file.name,
      size: file.size,
      type: file.type,
      url: file.type.startsWith('image/') ? URL.createObjectURL(file) : null,
    }));
    setFilePreviews(previews);
  }, [files]);

  const removeFile = (index) => {
    const updated = files.filter((_, i) => i !== index);
    setFiles(updated);
    const updatedPreviews = filePreviews.filter((_, i) => i !== index);
    setFilePreviews(updatedPreviews);
  };

  const handleFileSelect = (e) => {
    if (e.target.files) addFiles(Array.from(e.target.files));
    e.target.value = '';
  };
  // Start voice recording
  const startRecording = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: true,
      });

      const mimeType = MediaRecorder.isTypeSupported('audio/webm')
        ? 'audio/webm'
        : '';

      const recorder = new MediaRecorder(
        stream,
        mimeType ? { mimeType } : undefined
      );

      mediaRecorderRef.current = recorder;
      audioChunksRef.current = [];

      recorder.ondataavailable = (event) => {
        if (event.data.size > 0) {
          audioChunksRef.current.push(event.data);
        }
      };

      recorder.onstop = () => {
        const audioBlob = new Blob(audioChunksRef.current, {
          type: recorder.mimeType || 'audio/webm',
        });
        console.log('Voice size:', audioBlob.size, 'Type:', audioBlob.type);

        const audio = new File(
          [audioBlob],
          `voice-message-${Date.now()}.webm`,
          { type: recorder.mimeType || 'audio/webm' }
        );

        setVoiceFile(audio);
        setVoicePreview(URL.createObjectURL(audio));
        stream.getTracks().forEach((track) => track.stop());
      };

      recorder.start();
      setIsRecording(true);
      setRecordingTime(0);

      recordingTimerRef.current = setInterval(() => {
        setRecordingTime((prev) => prev + 1);
      }, 1000);
    } catch (error) {
      toast.error('Microphone permission is required');
    }
  };

  // Stop voice recording
  const stopRecording = () => {
    if (mediaRecorderRef.current?.state === 'recording') {
      mediaRecorderRef.current.stop();
    }

    clearInterval(recordingTimerRef.current);
    setIsRecording(false);
  };

  const emitTyping = useCallback(() => {
    if (!socket || !chatId) return;
    if (!isTypingRef.current) {
      isTypingRef.current = true;
      socket.emit('typing_start', {
        roomId: chatId,
        type: chatType === 'group' ? 'group' : 'dm',
      });
    }
    clearTimeout(typingTimerRef.current);
    typingTimerRef.current = setTimeout(() => {
      isTypingRef.current = false;
      socket.emit('typing_stop', {
        roomId: chatId,
        type: chatType === 'group' ? 'group' : 'dm',
      });
    }, 2000);
  }, [socket, chatId, chatType]);

  const sendMessage = async () => {
    if (!content.trim() && files.length === 0 && !voiceFile) return;
    if (!activeChat) return;
    setSending(true);

    // Stop typing
    clearTimeout(typingTimerRef.current);
    isTypingRef.current = false;
    socket?.emit('typing_stop', { roomId: chatId, type: chatType });

    try {
      const formData = new FormData();
      if (content.trim()) formData.append('content', content.trim());
      files.forEach((file) => formData.append('files', file));
      if (voiceFile) formData.append('files', voiceFile);

      const url =
        chatType === 'group'
          ? `/messages/group/${chatId}`
          : `/messages/dm/${activeChat.data?.participants?.find((p) => p._id !== user?._id)?._id || chatId}`;

      const { data } = await api.post(url, formData);

      // Immediately update sender chat
      if (data.message && data.conversationId) {
        addMessage(data.conversationId, data.message);
      }
      await loadConversations();

      setContent('');
      setFiles([]);
      setFilePreviews([]);
      setShowEmoji(false);
      setVoiceFile(null);
      setVoicePreview('');
      setRecordingTime(0);
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Failed to send message');
    } finally {
      setSending(false);
    }
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      sendMessage();
    }
  };

  const onEmojiSelect = (emoji) => {
    setContent((prev) => prev + emoji.emoji);
    textareaRef.current?.focus();
  };

  const getFileIcon = (type) => {
    if (type.startsWith('image/')) return <Image size={16} className="text-blue-400" />;
    if (type.startsWith('video/')) return <Film size={16} className="text-purple-400" />;
    if (type.startsWith('audio/')) return <Music size={16} className="text-yellow-400" />;
    return <FileText size={16} className="text-green-400" />;
  };

  if (!activeChat) return null;

  return (
    <div className="relative px-4 pb-4 pt-2 flex-shrink-0">
      {/* File previews */}
      {filePreviews.length > 0 && (
        <div className="flex gap-2 mb-2 flex-wrap">
          {filePreviews.map((fp, i) => (
            <div
              key={i}
              className="relative group flex items-center gap-2 bg-gray-700 rounded-lg p-2 text-sm max-w-[160px]"
            >
              {fp.url ? (
                <img src={fp.url} alt="" className="w-12 h-12 object-cover rounded" />
              ) : (
                <div className="w-10 h-10 bg-gray-600 rounded flex items-center justify-center">
                  {getFileIcon(fp.type)}
                </div>
              )}
              <div className="min-w-0">
                <p className="text-xs text-gray-300 truncate">{fp.name}</p>
                <p className="text-xs text-gray-500">{formatFileSize(fp.size)}</p>
              </div>
              <button
                onClick={() => removeFile(i)}
                className="absolute -top-1.5 -right-1.5 w-5 h-5 bg-red-500 rounded-full flex items-center justify-center
                           opacity-0 group-hover:opacity-100 transition-opacity"
              >
                <X size={10} />
              </button>
            </div>
          ))}
        </div>
      )}
      {/* Voice Preview */}
      {voicePreview && (
        <div className="flex items-center gap-2 mb-2 bg-gray-700 rounded-lg p-2">
          <audio src={voicePreview} controls className="flex-1" />
          <button
            type="button"
            onClick={sendMessage}
            disabled={sending}
            className="text-indigo-400 hover:text-indigo-300 p-2"
            title="Send voice message"
          >
            <Send size={20} />
          </button>
          <button
            type="button"
            onClick={() => {
              URL.revokeObjectURL(voicePreview);
              setVoicePreview('');
              setVoiceFile(null);
            }}
            className="text-red-400 p-2"
          >
            <X size={18} />
          </button>
        </div>
      )}

      {/* Input area */}
      <div className="relative flex items-end gap-2 bg-green-700 rounded-xl px-3 py-2">
        {/* Emoji button */}
        <button
          type="button"
          onClick={() => setShowEmoji((v) => !v)}
          className={`p-1.5 rounded-lg transition-colors flex-shrink-0 ${showEmoji ? 'text-brand-400' : 'text-gray-400 hover:text-gray-200'
            }`}
        >
          <Smile size={20} />
        </button>

        {/* Textarea */}
        <textarea
          ref={textareaRef}
          rows={1}
          className="flex-1 bg-transparent text-white resize-none outline-none text-sm
                     placeholder-gray-100 min-h-[36px] max-h-[150px] py-1.5"
          placeholder={`Message ${activeChat?.data?.name || '...'}`}
          value={content}
          onChange={(e) => {
            if (e.target.value.length <= TEXT_LIMIT) {
              setContent(e.target.value);
              emitTyping();
            }
          }}
          onKeyDown={handleKeyDown}
        />
        {/* Voice Recording Button */}
        {isRecording ? (
          <button
            type="button"
            onClick={stopRecording}
            className="p-2 text-red-400 hover:text-red-300 rounded-lg"
            title="Stop recording"
          >
            <Square size={20} />
          </button>
        ) : (
          <button
            type="button"
            onClick={startRecording}
            className="p-1.5 text-gray-400 hover:text-gray-200 rounded-lg"
            title="Record voice message"
          >
            <Mic size={20} />
          </button>
        )}

        {/* File attach */}
        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          className="p-1.5 text-gray-400 hover:text-gray-200 rounded-lg flex-shrink-0"
        >
          <Paperclip size={20} />
        </button>
        <input
          ref={fileInputRef}
          type="file"
          multiple
          accept="image/*,video/*,.pdf,.doc,.docx,.txt,.zip"
          className="hidden"
          onChange={handleFileSelect}
        />

        {/* Send button */}
        <button
          onClick={sendMessage}
          disabled={sending || isRecording || (!content.trim() && files.length === 0 && !voiceFile)}
          className="p-2 bg-green-700 hover:bg-gray-700 text-white rounded-lg flex-shrink-0
                     disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
        >
          {sending ? (
            <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin block" />
          ) : (
            <Send size={16} />
          )}
        </button>
      </div>

      {content.length > TEXT_LIMIT - 200 && (
        <p className="text-xs text-gray-500 mt-1 text-right">
          {content.length}/{TEXT_LIMIT}
        </p>
      )}

      {/* Emoji picker */}
      {showEmoji && (
        <div className="absolute bottom-full mb-2 left-4 z-50">
          <EmojiPickerComponent onEmojiClick={onEmojiSelect} onClose={() => setShowEmoji(false)} />
        </div>
      )}
    </div>
  );
}
