import { useState, useEffect, useRef, useCallback } from 'react';
import { useLocation } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { useChat } from '../../context/ChatContext';
import { useSocket } from '../../context/SocketContext';
import toast from 'react-hot-toast';
import ChatSidebar from './ChatSidebar';
import ChatWindow from './ChatWindow';
import UserProfile from '../Profile/UserProfile';
import GroupInfo from '../Groups/GroupInfo';

export default function ChatLayout() {
  const { user } = useAuth();
  const { activeChat, openChat, groups, conversations } = useChat();
  const { on, emit } = useSocket();
  const location = useLocation();
  const [rightPanel, setRightPanel] = useState(null);
  const [rightPanelData, setRightPanelData] = useState(null);
  const [incomingCall, setIncomingCall] = useState(null);
  const [activeCall, setActiveCall] = useState(null);
  const [remoteStreams, setRemoteStreams] = useState({});
  const localVideoRef = useRef(null);

  const peerConnectionsRef = useRef({});
  const localStreamRef = useRef(null);
  const pendingIceCandidatesRef = useRef({});

  const rtcConfig = {
    iceServers: [
      { urls: 'stun:stun.l.google.com:19302' },
    ],
  };

  const getLocalMedia = useCallback(async (mode) => {
    try {

      if (localStreamRef.current) {
        return localStreamRef.current;
      }

      const stream = await navigator.mediaDevices.getUserMedia({
        audio: true,
        video: mode === 'video',
      });

      localStreamRef.current = stream;

      if (localVideoRef.current) {
        localVideoRef.current.srcObject = stream;
      }

      return stream;
    } catch (error) {
      console.error('Media access error:', error);
      toast.error('Please allow camera and microphone access');
      return null;
    }
  }, []);

  useEffect(() => {
    if (localVideoRef.current && localStreamRef.current) {
      localVideoRef.current.srcObject = localStreamRef.current;
    }


  }, [activeCall, remoteStreams]);

  const createPeerConnection = useCallback((targetId, roomId, type) => {
    const pc = new RTCPeerConnection(rtcConfig);

    pc.onicecandidate = (event) => {
      if (event.candidate) {
        emit('call_signal', {
          roomId,
          type,
          targetId,
          signal: {
            type: 'ice-candidate',
            candidate: event.candidate,
          },
        });
      }
    };

    pc.ontrack = (event) => {
      setRemoteStreams((prev) => ({
        ...prev,
        [targetId]: event.streams[0],
      }));
    };

    if (localStreamRef.current) {
      localStreamRef.current.getTracks().forEach((track) => {
        pc.addTrack(track, localStreamRef.current);
      });
    }

    peerConnectionsRef.current[targetId] = pc;
    return pc;
  }, [emit]);

  const applyPendingIceCandidates = async (pc, targetId) => {
    const candidates =
      pendingIceCandidatesRef.current[targetId] || [];

    for (const candidate of candidates) {
      await pc.addIceCandidate(
        new RTCIceCandidate(candidate)
      );
    }

    delete pendingIceCandidatesRef.current[targetId];
  };

  const startWebRTC = useCallback(async (targetId, roomId, type, mode) => {
    try {
      const stream = await getLocalMedia(mode);
      if (!stream) return;

      const pc = createPeerConnection(targetId, roomId, type);

      const offer = await pc.createOffer();
      await pc.setLocalDescription(offer);

      emit('call_signal', {
        roomId,
        type,
        targetId,
        signal: {
          type: 'offer',
          sdp: offer,
        },
      });
    } catch (error) {
      console.error('WebRTC offer error:', error);
      toast.error('Unable to start call');
    }
  }, [getLocalMedia, createPeerConnection, emit]);

  const handleIncomingOffer = async (from, roomId, type, offer, mode) => {
    try {
      const stream = await getLocalMedia(mode);
      if (!stream) return;

      const pc = createPeerConnection(from, roomId, type);

      await pc.setRemoteDescription(
        new RTCSessionDescription(offer)
      );
      await applyPendingIceCandidates(pc, from);

      const answer = await pc.createAnswer();
      await pc.setLocalDescription(answer);

      emit('call_signal', {
        roomId,
        type,
        targetId: from,
        signal: {
          type: 'answer',
          sdp: answer,
        },
      });
    } catch (error) {
      console.error('WebRTC answer error:', error);
      toast.error('Unable to accept call');
    }
  };

  useEffect(() => {
    const cleanup = on('incoming_call_signal', async (data) => {
      const { from, roomId, type, signal } = data;

      try {
        if (signal.type === 'offer') {
          await handleIncomingOffer(
            from,
            roomId,
            type,
            signal.sdp,
            activeCall?.mode || 'audio'
          );
        }

        if (signal.type === 'answer') {
          const pc = peerConnectionsRef.current[from];

          if (pc) {
            await pc.setRemoteDescription(
              new RTCSessionDescription(signal.sdp)
            );

            await applyPendingIceCandidates(pc, from);
          }
        }

        if (signal.type === 'ice-candidate' && signal.candidate) {
          const pc = peerConnectionsRef.current[from];

          if (pc && pc.remoteDescription) {
            await pc.addIceCandidate(
              new RTCIceCandidate(signal.candidate)
            );
          } else {
            if (!pendingIceCandidatesRef.current[from]) {
              pendingIceCandidatesRef.current[from] = [];
            }

            pendingIceCandidatesRef.current[from].push(signal.candidate);
          }
        }
      } catch (error) {
        console.error('Call signal error:', error);
        toast.error('Call connection failed');
      }
    });

    return cleanup;
  }, [on, activeCall]);

  // Listen for incoming calls
  useEffect(() => {
    const cleanup = on('incoming_call', (call) => {
      setIncomingCall(call);
      toast(`${call.username} is calling (${call.mode})`, {
        duration: 10000,
        icon: '📞',
      });

      console.log('Incoming call:', call);
    });

    return cleanup;
  }, [on]);


  // Restore chat from URL on page load or back/forward navigation
  useEffect(() => {
    const match = location.pathname.match(/^\/chat\/(group|dm)\/([^/]+)$/);
    if (!match) return;
    const [, urlType, urlId] = match;
    if (activeChat?.id === urlId) return;
    if (urlType === 'group' && groups.length > 0) {
      const group = groups.find((g) => g._id === urlId);
      if (group) openChat('group', urlId, group);
    } else if (urlType === 'dm' && conversations.length > 0) {
      const conv = conversations.find((c) => c._id === urlId);
      if (conv) openChat('dm', urlId, conv);
    }
  }, [location.pathname, groups, conversations]);

  const openGroupInfo = () => setRightPanel('group-info');
  const openUserProfile = (userData) => {
    setRightPanelData(userData);
    setRightPanel('user-profile');
  };
  const closeRightPanel = () => {
    setRightPanel(null);
    setRightPanelData(null);
  };

  const handleAcceptCall = () => {
    if (!incomingCall) return;

    emit('call_accept', {
      roomId: incomingCall.roomId,
      type: incomingCall.type,
    });

    setActiveCall(incomingCall);
    setIncomingCall(null);
  };

  const handleRejectCall = () => {
    if (!incomingCall) return;

    emit('call_reject', {
      roomId: incomingCall.roomId,
      type: incomingCall.type,
    });

    setIncomingCall(null);
  };

  const handleStartCall = useCallback((data) => {
    setActiveCall(data);
  }, []);

  // Listen for call started
  useEffect(() => {
    const cleanup = on('call_started', (data) => {
      handleStartCall(data);
    });

    return cleanup;
  }, [on, handleStartCall]);

  // Listen for call accepted
  useEffect(() => {
    const cleanup = on('call_accepted', async (data) => {
      if (!activeCall) return;

      await startWebRTC(
        data.userId,
        activeCall.roomId,
        activeCall.type,
        activeCall.mode
      );
    });

    return cleanup;
  }, [on, activeCall, startWebRTC]);

  // Listen for new group call participant
  useEffect(() => {
    const cleanup = on('call_participant_joined', async (data) => {
      if (!activeCall) return;

      await startWebRTC(
        data.userId,
        activeCall.roomId,
        activeCall.type,
        activeCall.mode
      );
    });

    return cleanup;
  }, [on, activeCall, startWebRTC]);

  // Listen for call rejected
  useEffect(() => {
    const cleanup = on('call_rejected', () => {
      toast.error('A participant declined the call');
    });

    return cleanup;
  }, [on]);

  // Listen for call ended
  useEffect(() => {
    const cleanup = on('call_ended', () => {
      Object.values(peerConnectionsRef.current).forEach((pc) => {
        pc.close();
      });

      peerConnectionsRef.current = {};
      pendingIceCandidatesRef.current = {};

      if (localStreamRef.current) {
        localStreamRef.current.getTracks().forEach((track) => track.stop());
        localStreamRef.current = null;
      }

      setRemoteStreams({});
      setActiveCall(null);
      setIncomingCall(null);
    });

    return cleanup;
  }, [on]);

  // Listen for participant left
  useEffect(() => {
    const cleanup = on('call_participant_left', (data) => {
      const pc = peerConnectionsRef.current[data.userId];

      if (pc) {
        pc.close();
        delete peerConnectionsRef.current[data.userId];
      }

      setRemoteStreams((prev) => {
        const updated = { ...prev };
        delete updated[data.userId];
        return updated;
      });
    });

    return cleanup;
  }, [on]);


  const handleEndCall = () => {
    if (!activeCall) return;

    emit('call_end', {
      roomId: activeCall.roomId,
      type: activeCall.type,
    });

    Object.values(peerConnectionsRef.current).forEach((pc) => {
      pc.close();
    });

    peerConnectionsRef.current = {};
    pendingIceCandidatesRef.current = {};

    if (localStreamRef.current) {
      localStreamRef.current.getTracks().forEach((track) => track.stop());
      localStreamRef.current = null;
    }

    setRemoteStreams({});
    setActiveCall(null);
  };

  return (
    <div className="flex h-full overflow-hidden bg-gray-50">
      {incomingCall && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70">
          <div className="bg-gray-800 rounded-xl p-6 w-80 text-center border border-gray-700">
            <div className="text-4xl mb-3">📞</div>

            <h2 className="text-lg font-semibold text-white">
              Incoming {incomingCall.mode} call
            </h2>

            <p className="text-gray-400 mt-2">
              {incomingCall.username} is calling you
            </p>

            <div className="flex gap-3 mt-6">
              <button
                onClick={handleRejectCall}
                className="flex-1 bg-red-600 hover:bg-red-700 text-white py-2 rounded-lg"
              >
                Reject
              </button>

              <button
                onClick={handleAcceptCall}
                className="flex-1 bg-green-600 hover:bg-green-700 text-white py-2 rounded-lg"
              >
                Accept
              </button>
            </div>
          </div>
        </div>
      )}
      {activeCall && (
        <div className="fixed bottom-5 right-5 z-50 bg-gray-800 border border-gray-700 rounded-xl p-5 shadow-xl w-80">
          <h3 className="text-white font-semibold">
            {activeCall.mode === 'video' ? '📹 Video Call' : '📞 Audio Call'}
          </h3>

          <p className="text-gray-400 text-sm mt-2">
            {activeCall.username || 'Call connected'}
          </p>

          {activeCall.mode === 'video' && (
            <div className="mt-3 space-y-2">
              <video
                ref={localVideoRef}
                autoPlay
                muted
                playsInline
                className="w-full rounded-lg"
              />

              {Object.entries(remoteStreams).map(([userId, stream]) => (
                <video
                  key={userId}
                  ref={(element) => {
                    if (element) element.srcObject = stream;
                  }}
                  autoPlay
                  playsInline
                  className="w-full rounded-lg"
                />
              ))}
            </div>
          )}

          {activeCall.mode === 'audio' &&
            Object.entries(remoteStreams).map(([userId, stream]) => (
              <audio
                key={userId}
                ref={(element) => {
                  if (element) element.srcObject = stream;
                }}
                autoPlay
              />
            ))}

          <button
            onClick={handleEndCall}
            className="mt-4 w-full bg-red-600 hover:bg-red-700 text-white py-2 rounded-lg"
          >
            End Call
          </button>
        </div>
      )}
      {/* Left sidebar */}
      <ChatSidebar onOpenUserProfile={openUserProfile} />

      {/* Main chat area */}
      <main className="flex-1 flex flex-col min-w-0 overflow-hidden">
        {activeChat ? (
          <ChatWindow
            onOpenGroupInfo={openGroupInfo}
            onOpenUserProfile={openUserProfile}
          />
        ) : (
          <div className="flex-1 flex flex-col items-center justify-center text-gray-400">
            <div className="w-20 h-20 bg-green-700 rounded-full flex items-center justify-center mb-4">
              <svg className="w-10 h-10 text-white" fill="currentColor" viewBox="0 0 24 24">
                <path d="M20 2H4a2 2 0 0 0-2 2v18l4-4h14a2 2 0 0 0 2-2V4a2 2 0 0 0-2-2z" />
              </svg>
            </div>
            <p className="text-lg font-medium text-gray-400">Select a conversation</p>
            <p className="text-sm mt-1">or join a group to start chatting</p>
          </div>
        )}
      </main>

      {/* Right panel */}
      {rightPanel && (
        <aside className="w-72 bg-gray-700 border-l border-green-950 overflow-y-auto">
          {rightPanel === 'group-info' && (
            <GroupInfo onClose={closeRightPanel} onOpenUserProfile={openUserProfile} />
          )}
          {rightPanel === 'user-profile' && (
            <UserProfile userId={rightPanelData?._id} userData={rightPanelData} onClose={closeRightPanel} />
          )}
        </aside>
      )}
    </div>
  );
}
