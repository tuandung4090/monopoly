"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  onChildAdded,
  onDisconnect,
  onValue,
  push,
  ref,
  remove,
  set,
} from "firebase/database";
import { db } from "@/lib/firebase";

const ICE_SERVERS: RTCIceServer[] = [
  { urls: "stun:stun.l.google.com:19302" },
  { urls: "stun:stun1.l.google.com:19302" },
];

interface VoicePeerMeta {
  id: string;
  micOn: boolean;
  speaking?: boolean;
  updatedAt: number;
}

interface SignalPayload {
  from: string;
  type: "offer" | "answer" | "candidate";
  sdp?: RTCSessionDescriptionInit;
  candidate?: RTCIceCandidateInit;
  createdAt: number;
}

export function useVoiceChat(roomId: string, myId: string) {
  const [micOn, setMicOn] = useState(false);
  const [micError, setMicError] = useState<string | null>(null);
  const [speakingMap, setSpeakingMap] = useState<Record<string, boolean>>({});
  const [micPeers, setMicPeers] = useState<Record<string, boolean>>({});

  const localStreamRef = useRef<MediaStream | null>(null);
  const pcsRef = useRef<Record<string, RTCPeerConnection>>({});
  const audioElsRef = useRef<Record<string, HTMLAudioElement>>({});
  const peersMetaRef = useRef<Record<string, VoicePeerMeta>>({});
  const micOnRef = useRef(false);

  const cleanupPeer = useCallback((peerId: string) => {
    const pc = pcsRef.current[peerId];
    if (pc) {
      try {
        pc.close();
      } catch {}
      delete pcsRef.current[peerId];
    }
    const audio = audioElsRef.current[peerId];
    if (audio) {
      audio.srcObject = null;
      audio.remove();
      delete audioElsRef.current[peerId];
    }
  }, []);

  const sendSignal = useCallback(
    async (targetId: string, payload: Omit<SignalPayload, "from" | "createdAt">) => {
      if (!roomId || !myId) return;
      const sigRef = push(ref(db, `rooms/${roomId}/voiceSignals/${targetId}`));
      await set(
        sigRef,
        JSON.parse(
          JSON.stringify({
            ...payload,
            from: myId,
            createdAt: Date.now(),
          })
        )
      );
    },
    [roomId, myId]
  );

  const getOrCreatePC = useCallback(
    (peerId: string) => {
      if (pcsRef.current[peerId]) return pcsRef.current[peerId];

      const pc = new RTCPeerConnection({ iceServers: ICE_SERVERS });
      pcsRef.current[peerId] = pc;

      if (localStreamRef.current) {
        localStreamRef.current.getTracks().forEach((track) => {
          pc.addTrack(track, localStreamRef.current!);
        });
      }

      pc.onicecandidate = (ev) => {
        if (ev.candidate) {
          sendSignal(peerId, {
            type: "candidate",
            candidate: ev.candidate.toJSON(),
          });
        }
      };

      pc.ontrack = (ev) => {
        const [remoteStream] = ev.streams;
        if (!remoteStream) return;
        let audio = audioElsRef.current[peerId];
        if (!audio) {
          audio = document.createElement("audio");
          audio.autoplay = true;
          audio.setAttribute("playsinline", "true");
          audio.style.display = "none";
          document.body.appendChild(audio);
          audioElsRef.current[peerId] = audio;
        }
        audio.srcObject = remoteStream;
        audio.play().catch(() => {});
      };

      pc.onconnectionstatechange = () => {
        if (
          pc.connectionState === "failed" ||
          pc.connectionState === "closed"
        ) {
          cleanupPeer(peerId);
        }
      };

      return pc;
    },
    [cleanupPeer, sendSignal]
  );

  const callPeer = useCallback(
    async (peerId: string) => {
      if (!peerId || peerId === myId) return;
      try {
        cleanupPeer(peerId);
        const pc = getOrCreatePC(peerId);
        const offer = await pc.createOffer({
          offerToReceiveAudio: true,
        });
        await pc.setLocalDescription(offer);
        await sendSignal(peerId, {
          type: "offer",
          sdp: pc.localDescription
            ? { type: pc.localDescription.type, sdp: pc.localDescription.sdp }
            : offer,
        });
      } catch {
        // Ignore transient WebRTC negotiation errors
      }
    },
    [cleanupPeer, getOrCreatePC, myId, sendSignal]
  );

  // Đăng ký hiện diện trong phòng & lắng nghe tín hiệu WebRTC
  useEffect(() => {
    if (!roomId || !myId) return;

    const myPeerRef = ref(db, `rooms/${roomId}/voicePeers/${myId}`);
    const myInboxRef = ref(db, `rooms/${roomId}/voiceSignals/${myId}`);
    const allPeersRef = ref(db, `rooms/${roomId}/voicePeers`);

    // Xóa tín hiệu cũ tồn đọng trong hộp thư của mình rồi đăng ký hiện diện
    remove(myInboxRef).catch(() => {});
    set(myPeerRef, {
      id: myId,
      micOn: false,
      speaking: false,
      updatedAt: Date.now(),
    }).catch(() => {});

    try {
      onDisconnect(myPeerRef).remove();
      onDisconnect(myInboxRef).remove();
    } catch {}

    const unsubPeers = onValue(allPeersRef, (snap) => {
      const val = (snap.val() || {}) as Record<string, VoicePeerMeta>;
      const prevPeers = peersMetaRef.current;
      peersMetaRef.current = val;

      const nextMicMap: Record<string, boolean> = {};
      const nextSpeakMap: Record<string, boolean> = {};

      Object.values(val).forEach((p) => {
        if (!p?.id) return;
        nextMicMap[p.id] = Boolean(p.micOn);
        nextSpeakMap[p.id] = Boolean(p.micOn && p.speaking);

        // Nếu mình đang bật Mic mà có người mới vào phòng -> gọi họ để họ nghe được mình
        if (p.id !== myId && !prevPeers[p.id] && micOnRef.current) {
          callPeer(p.id);
        }
      });

      // Dọn kết nối của người đã rời phòng
      Object.keys(pcsRef.current).forEach((pid) => {
        if (!val[pid]) cleanupPeer(pid);
      });

      setMicPeers(nextMicMap);
      setSpeakingMap(nextSpeakMap);
    });

    const unsubSignals = onChildAdded(myInboxRef, async (snap) => {
      const sig = snap.val() as SignalPayload | null;
      if (snap.key) {
        remove(ref(db, `rooms/${roomId}/voiceSignals/${myId}/${snap.key}`)).catch(
          () => {}
        );
      }
      if (!sig || !sig.from || sig.from === myId) return;

      try {
        if (sig.type === "offer" && sig.sdp) {
          cleanupPeer(sig.from);
          const pc = getOrCreatePC(sig.from);
          await pc.setRemoteDescription(new RTCSessionDescription(sig.sdp));
          const answer = await pc.createAnswer();
          await pc.setLocalDescription(answer);
          await sendSignal(sig.from, {
            type: "answer",
            sdp: pc.localDescription
              ? { type: pc.localDescription.type, sdp: pc.localDescription.sdp }
              : answer,
          });
        } else if (sig.type === "answer" && sig.sdp) {
          const pc = pcsRef.current[sig.from];
          if (pc && pc.signalingState === "have-local-offer") {
            await pc.setRemoteDescription(new RTCSessionDescription(sig.sdp));
          }
        } else if (sig.type === "candidate" && sig.candidate) {
          const pc = pcsRef.current[sig.from];
          if (pc && pc.remoteDescription) {
            await pc.addIceCandidate(new RTCIceCandidate(sig.candidate));
          }
        }
      } catch {
        // Ignore stale ICE/SDP errors
      }
    });

    return () => {
      unsubPeers();
      unsubSignals();
      remove(myPeerRef).catch(() => {});
      remove(myInboxRef).catch(() => {});
      Object.keys(pcsRef.current).forEach((pid) => cleanupPeer(pid));
      if (localStreamRef.current) {
        localStreamRef.current.getTracks().forEach((t) => t.stop());
        localStreamRef.current = null;
      }
    };
  }, [roomId, myId, callPeer, cleanupPeer, getOrCreatePC, sendSignal]);

  // Đo âm lượng giọng nói khi bật Mic để hiện vòng sáng quanh avatar
  useEffect(() => {
    if (!micOn || !localStreamRef.current || !roomId || !myId) return;

    let audioCtx: AudioContext | null = null;
    let timer: ReturnType<typeof setInterval> | null = null;
    let lastSentSpeaking = false;

    try {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext })
          .webkitAudioContext;
      if (AudioCtx) {
        audioCtx = new AudioCtx();
        const source = audioCtx.createMediaStreamSource(localStreamRef.current);
        const analyser = audioCtx.createAnalyser();
        analyser.fftSize = 256;
        source.connect(analyser);
        const data = new Uint8Array(analyser.frequencyBinCount);

        timer = setInterval(() => {
          analyser.getByteFrequencyData(data);
          let sum = 0;
          for (let i = 0; i < data.length; i++) sum += data[i];
          const avg = sum / data.length;
          const speakingNow = avg > 16;

          if (speakingNow !== lastSentSpeaking) {
            lastSentSpeaking = speakingNow;
            set(ref(db, `rooms/${roomId}/voicePeers/${myId}`), {
              id: myId,
              micOn: true,
              speaking: speakingNow,
              updatedAt: Date.now(),
            }).catch(() => {});
          }
        }, 260);
      }
    } catch {}

    return () => {
      if (timer) clearInterval(timer);
      if (audioCtx) audioCtx.close().catch(() => {});
    };
  }, [micOn, roomId, myId]);

  const toggleMic = useCallback(async () => {
    setMicError(null);
    if (micOnRef.current) {
      // Tắt Mic
      micOnRef.current = false;
      setMicOn(false);
      if (localStreamRef.current) {
        localStreamRef.current.getTracks().forEach((t) => t.stop());
        localStreamRef.current = null;
      }
      if (roomId && myId) {
        set(ref(db, `rooms/${roomId}/voicePeers/${myId}`), {
          id: myId,
          micOn: false,
          speaking: false,
          updatedAt: Date.now(),
        }).catch(() => {});
      }
      // Renegotiate / đóng đường gửi của mình nhưng vẫn sẵn sàng nhận chiều nghe
      Object.keys(peersMetaRef.current).forEach((pid) => {
        if (pid !== myId && peersMetaRef.current[pid]?.micOn) {
          // Giữ nguyên nếu họ đang nói với mình, hoặc gọi lại không có track mic
        } else if (pid !== myId) {
          cleanupPeer(pid);
        }
      });
      return;
    }

    // Bật Mic
    if (
      typeof navigator === "undefined" ||
      !navigator.mediaDevices?.getUserMedia
    ) {
      setMicError("Trình duyệt này không hỗ trợ Micro.");
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
      });
      localStreamRef.current = stream;
      micOnRef.current = true;
      setMicOn(true);

      if (roomId && myId) {
        await set(ref(db, `rooms/${roomId}/voicePeers/${myId}`), {
          id: myId,
          micOn: true,
          speaking: false,
          updatedAt: Date.now(),
        });
      }

      // Kết nối tới tất cả người chơi đang có mặt trong phòng
      Object.keys(peersMetaRef.current).forEach((pid) => {
        if (pid !== myId) {
          callPeer(pid);
        }
      });
    } catch {
      setMicError("Không thể mở Micro (hãy cấp quyền Micro trên trình duyệt).");
    }
  }, [callPeer, cleanupPeer, myId, roomId]);

  return {
    micOn,
    micError,
    speakingMap,
    micPeers,
    toggleMic,
  };
}
