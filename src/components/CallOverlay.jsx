import { useState, useEffect, useRef, useCallback } from 'react';
import { Phone, PhoneOff, Video, VideoOff, Mic, MicOff, Settings, X } from 'lucide-react';
import socket from '../socket';
import './CallOverlay.css';

const ICE_SERVERS = {
  iceServers: [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
    { urls: 'stun:stun2.l.google.com:19302' },
  ],
};

export default function CallOverlay({ callData, onClose, currentUser }) {
  /* callData shape:
   * { targetUserId, targetName, targetAvatar, callType ('audio'|'video'), direction ('outgoing'|'incoming'), callerId? }
   */
  const [callState, setCallState] = useState('ringing'); // 'ringing' | 'connecting' | 'connected'
  const [isMuted, setIsMuted] = useState(false);
  const [isCameraOff, setIsCameraOff] = useState(false);
  const [showDevices, setShowDevices] = useState(false);
  const [devices, setDevices] = useState({ audioInput: [], videoInput: [] });
  const [selectedMic, setSelectedMic] = useState('');
  const [selectedCam, setSelectedCam] = useState('');
  const [callDuration, setCallDuration] = useState(0);
  const [callType] = useState(callData.callType);

  const pcRef = useRef(null);
  const localStreamRef = useRef(null);
  const remoteStreamRef = useRef(null);
  const localVideoRef = useRef(null);
  const remoteVideoRef = useRef(null);
  const timerRef = useRef(null);
  const iceCandidateQueue = useRef([]);
  const pendingOfferRef = useRef(null);    // Stores SDP offer that arrived before PC was created
  const pendingCallerIdRef = useRef(null); // Stores callerId from the offer
  const closedRef = useRef(false);         // Prevent double-close
  const targetUserId = callData.direction === 'outgoing' ? callData.targetUserId : callData.callerId;

  // Format call duration as mm:ss
  const formatTime = (s) => {
    const m = Math.floor(s / 60);
    const sec = s % 60;
    return `${m.toString().padStart(2, '0')}:${sec.toString().padStart(2, '0')}`;
  };

  // ─── CLEANUP ─────────────────────────────────────────────
  const cleanup = useCallback(() => {
    if (timerRef.current) { clearInterval(timerRef.current); timerRef.current = null; }
    if (localStreamRef.current) {
      localStreamRef.current.getTracks().forEach(t => t.stop());
      localStreamRef.current = null;
    }
    if (pcRef.current) {
      pcRef.current.close();
      pcRef.current = null;
    }
    remoteStreamRef.current = null;
    iceCandidateQueue.current = [];
    pendingOfferRef.current = null;
    pendingCallerIdRef.current = null;
  }, []);

  const safeClose = useCallback(() => {
    if (closedRef.current) return;
    closedRef.current = true;
    cleanup();
    onClose();
  }, [cleanup, onClose]);

  // ─── ENUMERATE DEVICES ───────────────────────────────────
  const loadDevices = useCallback(async () => {
    try {
      const devList = await navigator.mediaDevices.enumerateDevices();
      setDevices({
        audioInput: devList.filter(d => d.kind === 'audioinput'),
        videoInput: devList.filter(d => d.kind === 'videoinput'),
      });
    } catch (err) {
      console.error('Failed to enumerate devices:', err);
    }
  }, []);

  // ─── GET LOCAL MEDIA STREAM ──────────────────────────────
  const getLocalStream = useCallback(async (audioDeviceId, videoDeviceId) => {
    const constraints = {
      audio: audioDeviceId ? { deviceId: { exact: audioDeviceId } } : true,
      video: callType === 'video'
        ? (videoDeviceId ? { deviceId: { exact: videoDeviceId }, width: 1280, height: 720 } : { width: 1280, height: 720 })
        : false,
    };
    try {
      const stream = await navigator.mediaDevices.getUserMedia(constraints);
      localStreamRef.current = stream;
      if (localVideoRef.current) localVideoRef.current.srcObject = stream;
      await loadDevices(); // Re-enumerate after permission grant to get labels
      return stream;
    } catch (err) {
      console.error('Failed to get media:', err);
      return null;
    }
  }, [callType, loadDevices]);

  // ─── CREATE PEER CONNECTION ──────────────────────────────
  const createPeerConnection = useCallback(() => {
    const pc = new RTCPeerConnection(ICE_SERVERS);

    pc.onicecandidate = (event) => {
      if (event.candidate) {
        console.log('📡 Sending ICE candidate');
        socket.sendIceCandidate(targetUserId, event.candidate);
      }
    };

    pc.ontrack = (event) => {
      console.log('🎥 Received remote track:', event.track.kind);
      remoteStreamRef.current = event.streams[0];
      if (remoteVideoRef.current) {
        remoteVideoRef.current.srcObject = event.streams[0];
      }
    };

    pc.oniceconnectionstatechange = () => {
      console.log('🧊 ICE state:', pc.iceConnectionState);
      if (pc.iceConnectionState === 'connected' || pc.iceConnectionState === 'completed') {
        setCallState('connected');
        if (!timerRef.current) {
          timerRef.current = setInterval(() => setCallDuration(d => d + 1), 1000);
        }
      } else if (pc.iceConnectionState === 'failed') {
        console.error('❌ ICE connection failed');
        socket.endCall(targetUserId);
        safeClose();
      } else if (pc.iceConnectionState === 'disconnected') {
        // Give it a few seconds to recover before closing
        setTimeout(() => {
          if (pcRef.current && pcRef.current.iceConnectionState === 'disconnected') {
            socket.endCall(targetUserId);
            safeClose();
          }
        }, 5000);
      }
    };

    pc.onconnectionstatechange = () => {
      console.log('🔗 Connection state:', pc.connectionState);
    };

    pcRef.current = pc;
    return pc;
  }, [targetUserId, safeClose]);

  // ─── PROCESS QUEUED ICE CANDIDATES ───────────────────────
  const processIceCandidateQueue = useCallback(() => {
    const pc = pcRef.current;
    if (!pc || !pc.remoteDescription) return;
    console.log(`📡 Processing ${iceCandidateQueue.current.length} queued ICE candidates`);
    while (iceCandidateQueue.current.length > 0) {
      const candidate = iceCandidateQueue.current.shift();
      pc.addIceCandidate(new RTCIceCandidate(candidate)).catch(err => {
        console.error('Failed to add ICE candidate:', err);
      });
    }
  }, []);

  // ─── PROCESS PENDING OFFER (for incoming calls) ──────────
  const processPendingOffer = useCallback(async (pc) => {
    if (!pendingOfferRef.current || !pc) return;
    console.log('📥 Processing pending SDP offer');
    try {
      await pc.setRemoteDescription(new RTCSessionDescription(pendingOfferRef.current));
      processIceCandidateQueue();
      const answer = await pc.createAnswer();
      await pc.setLocalDescription(answer);
      const callerId = pendingCallerIdRef.current || targetUserId;
      console.log('📤 Sending SDP answer');
      socket.sendCallAnswer(callerId, answer);
      pendingOfferRef.current = null;
      pendingCallerIdRef.current = null;
      setCallState('connecting');
    } catch (err) {
      console.error('Failed to process pending offer:', err);
    }
  }, [processIceCandidateQueue, targetUserId]);

  // ─── OUTGOING CALL FLOW ─────────────────────────────────
  const startOutgoingCall = useCallback(async () => {
    console.log('📞 Starting outgoing call to', targetUserId);
    const stream = await getLocalStream(selectedMic, selectedCam);
    if (!stream) { safeClose(); return; }

    // Notify callee
    socket.initiateCall(targetUserId, callType, {
      displayName: currentUser.displayName,
      avatar: currentUser.avatar,
      username: currentUser.username,
    });

    const pc = createPeerConnection();
    stream.getTracks().forEach(track => {
      console.log('📡 Adding local track:', track.kind);
      pc.addTrack(track, stream);
    });

    // Create and send offer
    const offer = await pc.createOffer();
    await pc.setLocalDescription(offer);
    console.log('📤 Sending SDP offer');
    socket.sendCallOffer(targetUserId, offer);

    setCallState('ringing');
  }, [getLocalStream, selectedMic, selectedCam, targetUserId, callType, currentUser, createPeerConnection, safeClose]);

  // ─── INCOMING CALL: ACCEPT ──────────────────────────────
  const handleAcceptCall = useCallback(async () => {
    console.log('📞 Accepting incoming call');
    setCallState('connecting');
    const stream = await getLocalStream(selectedMic, selectedCam);
    if (!stream) { safeClose(); return; }

    const pc = createPeerConnection();
    stream.getTracks().forEach(track => {
      console.log('📡 Adding local track:', track.kind);
      pc.addTrack(track, stream);
    });

    // Process the offer that was stored before PC existed
    if (pendingOfferRef.current) {
      await processPendingOffer(pc);
    }
    // If offer hasn't arrived yet, the socket listener will handle it
    // (pcRef.current now exists, so the listener won't skip it)
  }, [getLocalStream, selectedMic, selectedCam, createPeerConnection, safeClose, processPendingOffer]);

  // ─── REJECT / END ───────────────────────────────────────
  const handleRejectCall = useCallback(() => {
    socket.rejectCall(targetUserId);
    safeClose();
  }, [targetUserId, safeClose]);

  const handleEndCall = useCallback(() => {
    socket.endCall(targetUserId);
    safeClose();
  }, [targetUserId, safeClose]);

  // ─── MIC / CAMERA TOGGLES ──────────────────────────────
  const toggleMute = () => {
    if (localStreamRef.current) {
      localStreamRef.current.getAudioTracks().forEach(t => { t.enabled = !t.enabled; });
      setIsMuted(!isMuted);
    }
  };

  const toggleCamera = () => {
    if (localStreamRef.current) {
      localStreamRef.current.getVideoTracks().forEach(t => { t.enabled = !t.enabled; });
      setIsCameraOff(!isCameraOff);
    }
  };

  // ─── SWITCH DEVICES ─────────────────────────────────────
  const switchMic = async (deviceId) => {
    setSelectedMic(deviceId);
    if (!localStreamRef.current || !pcRef.current) return;
    try {
      const newStream = await navigator.mediaDevices.getUserMedia({ audio: { deviceId: { exact: deviceId } } });
      const newAudioTrack = newStream.getAudioTracks()[0];
      const sender = pcRef.current.getSenders().find(s => s.track?.kind === 'audio');
      if (sender) await sender.replaceTrack(newAudioTrack);
      localStreamRef.current.getAudioTracks().forEach(t => t.stop());
      localStreamRef.current.removeTrack(localStreamRef.current.getAudioTracks()[0]);
      localStreamRef.current.addTrack(newAudioTrack);
    } catch (err) { console.error('Failed to switch mic:', err); }
  };

  const switchCamera = async (deviceId) => {
    setSelectedCam(deviceId);
    if (!localStreamRef.current || !pcRef.current) return;
    try {
      const newStream = await navigator.mediaDevices.getUserMedia({ video: { deviceId: { exact: deviceId }, width: 1280, height: 720 } });
      const newVideoTrack = newStream.getVideoTracks()[0];
      const sender = pcRef.current.getSenders().find(s => s.track?.kind === 'video');
      if (sender) await sender.replaceTrack(newVideoTrack);
      localStreamRef.current.getVideoTracks().forEach(t => t.stop());
      localStreamRef.current.removeTrack(localStreamRef.current.getVideoTracks()[0]);
      localStreamRef.current.addTrack(newVideoTrack);
      if (localVideoRef.current) localVideoRef.current.srcObject = localStreamRef.current;
    } catch (err) { console.error('Failed to switch camera:', err); }
  };

  // ─── SOCKET LISTENERS ──────────────────────────────────
  useEffect(() => {
    // Handle SDP offer (for incoming calls)
    const unsubOffer = socket.onCallOffer(async ({ callerId, sdpOffer }) => {
      console.log('📥 Received SDP offer from', callerId);
      const pc = pcRef.current;
      if (!pc) {
        // PC doesn't exist yet (user hasn't clicked Accept) — store the offer
        console.log('⏳ PC not ready, storing pending offer');
        pendingOfferRef.current = sdpOffer;
        pendingCallerIdRef.current = callerId;
        return;
      }
      // PC exists — process the offer immediately
      try {
        await pc.setRemoteDescription(new RTCSessionDescription(sdpOffer));
        processIceCandidateQueue();
        const answer = await pc.createAnswer();
        await pc.setLocalDescription(answer);
        console.log('📤 Sending SDP answer');
        socket.sendCallAnswer(callerId, answer);
        setCallState('connecting');
      } catch (err) {
        console.error('Failed to handle offer:', err);
      }
    });

    // Handle SDP answer (for outgoing calls)
    const unsubAnswer = socket.onCallAnswer(async ({ sdpAnswer }) => {
      console.log('📥 Received SDP answer');
      const pc = pcRef.current;
      if (!pc) return;
      try {
        await pc.setRemoteDescription(new RTCSessionDescription(sdpAnswer));
        processIceCandidateQueue();
        setCallState('connecting');
      } catch (err) {
        console.error('Failed to handle answer:', err);
      }
    });

    // Handle ICE candidates
    const unsubIce = socket.onIceCandidate(({ candidate }) => {
      const pc = pcRef.current;
      if (pc && pc.remoteDescription) {
        pc.addIceCandidate(new RTCIceCandidate(candidate)).catch(err => {
          console.error('Failed to add ICE candidate:', err);
        });
      } else {
        // Queue ICE candidate — will be processed after remote description is set
        iceCandidateQueue.current.push(candidate);
      }
    });

    // Handle rejection
    const unsubReject = socket.onCallRejected(() => {
      console.log('📞 Call rejected');
      safeClose();
    });

    // Handle call ended by other party
    const unsubEnd = socket.onCallEnded(() => {
      console.log('📞 Call ended by other party');
      safeClose();
    });

    return () => { unsubOffer(); unsubAnswer(); unsubIce(); unsubReject(); unsubEnd(); };
  }, [processIceCandidateQueue, safeClose]);

  // ─── INIT CALL ON MOUNT ─────────────────────────────────
  useEffect(() => {
    if (callData.direction === 'outgoing') {
      startOutgoingCall();
    }
    return () => cleanup();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // Enumerate devices on mount
  useEffect(() => { loadDevices(); }, [loadDevices]);

  const avatarUrl = callData.targetAvatar || `https://api.dicebear.com/7.x/avataaars/svg?seed=${callData.targetName || 'x'}`;

  // ─── RINGING UI (outgoing calling / incoming ring) ──────
  if (callState === 'ringing') {
    return (
      <div className="call-overlay">
        <div className="call-ringing">
          <div className="call-ringing-avatar-wrap">
            <div className="call-ring-pulse" />
            <div className="call-ring-pulse" />
            <div className="call-ring-pulse" />
            <img src={avatarUrl} alt="" className="call-ringing-avatar" />
          </div>
          <div className="call-ringing-name">{callData.targetName}</div>
          <div className="call-ringing-status">
            {callData.direction === 'outgoing' ? 'Calling...' : `Incoming ${callType} call...`}
          </div>
          <div className="call-ringing-actions">
            {callData.direction === 'incoming' && (
              <button className="call-action-btn accept" onClick={handleAcceptCall} title="Accept">
                <Phone size={28} />
              </button>
            )}
            <button
              className="call-action-btn reject"
              onClick={callData.direction === 'incoming' ? handleRejectCall : handleEndCall}
              title={callData.direction === 'incoming' ? 'Reject' : 'Cancel'}
            >
              <PhoneOff size={28} />
            </button>
          </div>
        </div>
      </div>
    );
  }

  // ─── CONNECTED / CONNECTING UI ──────────────────────────
  return (
    <div className="call-overlay">
      <div className="call-connected">
        {/* Remote video/audio */}
        {callType === 'video' ? (
          <video ref={remoteVideoRef} autoPlay playsInline className="call-remote-video" />
        ) : (
          <div className="call-remote-audio-only">
            <audio ref={remoteVideoRef} autoPlay playsInline style={{ display: 'none' }} />
            <img src={avatarUrl} alt="" className="call-audio-avatar" />
            <div className="call-audio-name">{callData.targetName}</div>
            <div className="call-audio-status">
              {callState === 'connecting' ? 'Connecting...' : formatTime(callDuration)}
            </div>
            {callState === 'connected' && (
              <div className="call-audio-viz">
                {[...Array(8)].map((_, i) => <div key={i} className="call-audio-bar" />)}
              </div>
            )}
          </div>
        )}

        {/* Info bar */}
        <div className="call-info-bar">
          <div className="call-info-user">
            <img src={avatarUrl} alt="" className="call-info-avatar" />
            <div>
              <div className="call-info-name">{callData.targetName}</div>
              <div className="call-info-type">{callType} call</div>
            </div>
          </div>
          {callState === 'connected' && (
            <div className="call-timer">{formatTime(callDuration)}</div>
          )}
        </div>

        {/* Local video PiP */}
        {callType === 'video' && (
          <div className="call-local-video">
            {!isCameraOff ? (
              <video ref={localVideoRef} autoPlay playsInline muted />
            ) : (
              <div className="call-local-off">Camera Off</div>
            )}
          </div>
        )}

        {/* Device selector */}
        {showDevices && (
          <div className="call-device-selector">
            <div className="call-device-group">
              <div className="call-device-label">Microphone</div>
              <select
                className="call-device-select"
                value={selectedMic}
                onChange={(e) => switchMic(e.target.value)}
              >
                {devices.audioInput.map(d => (
                  <option key={d.deviceId} value={d.deviceId}>{d.label || `Mic ${d.deviceId.slice(0, 8)}`}</option>
                ))}
              </select>
            </div>
            {callType === 'video' && (
              <div className="call-device-group">
                <div className="call-device-label">Camera</div>
                <select
                  className="call-device-select"
                  value={selectedCam}
                  onChange={(e) => switchCamera(e.target.value)}
                >
                  {devices.videoInput.map(d => (
                    <option key={d.deviceId} value={d.deviceId}>{d.label || `Camera ${d.deviceId.slice(0, 8)}`}</option>
                  ))}
                </select>
              </div>
            )}
          </div>
        )}

        {/* Controls bar */}
        <div className="call-controls">
          <button className={`call-ctrl-btn ${isMuted ? 'active' : ''}`} onClick={toggleMute} title={isMuted ? 'Unmute' : 'Mute'}>
            {isMuted ? <MicOff size={22} /> : <Mic size={22} />}
          </button>
          {callType === 'video' && (
            <button className={`call-ctrl-btn ${isCameraOff ? 'active' : ''}`} onClick={toggleCamera} title={isCameraOff ? 'Turn on camera' : 'Turn off camera'}>
              {isCameraOff ? <VideoOff size={22} /> : <Video size={22} />}
            </button>
          )}
          <button className={`call-ctrl-btn ${showDevices ? 'active' : ''}`} onClick={() => setShowDevices(!showDevices)} title="Devices">
            <Settings size={20} />
          </button>
          <button className="call-ctrl-btn end-call" onClick={handleEndCall} title="End call">
            <PhoneOff size={24} />
          </button>
        </div>
      </div>
    </div>
  );
}
