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
  { urls: "stun:stun2.l.google.com:19302" },
  { urls: "stun:stun.cloudflare.com:3478" },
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
  const remoteStreamsRef = useRef<Record<string, MediaStream>>({});
  const pendingCandidatesRef = useRef<Record<string, RTCIceCandidateInit[]>>({});
  const signalQueueRef = useRef<Record<string, Promise<void>>>({});
  const peersMetaRef = useRef<Record<string, VoicePeerMeta>>({});
  const micOnRef = useRef(false);

  const tryPlayAllRemoteAudio = useCallback(() => {
    Object.values(audioElsRef.current).forEach((audio) => {
      if (audio && audio.paused && audio.srcObject) {
        audio.muted = false;
        audio.volume = 1;
        audio.play().catch(() => {});
      }
    });
  }, []);

  // Tự động kích hoạt phát âm thanh từ xa ngay khi người dùng chạm/click trên trang (vượt chặn Autoplay trình duyệt)
  useEffect(() => {
    const resumeAudio = () => tryPlayAllRemoteAudio();
    window.addEventListener("pointerdown", resumeAudio, { passive: true });
    window.addEventListener("keydown", resumeAudio, { passive: true });
    return () => {
      window.removeEventListener("pointerdown", resumeAudio);
      window.removeEventListener("keydown", resumeAudio);
    };
  }, [tryPlayAllRemoteAudio]);

  const cleanupPeer = useCallback((peerId: string) => {
    delete pendingCandidatesRef.current[peerId];
    delete remoteStreamsRef.current[peerId];
    const pc = pcsRef.current[peerId];
    if (pc) {
      try {
        pc.onicecandidate = null;
        pc.ontrack = null;
        pc.onconnectionstatechange = null;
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
    async (
      targetId: string,
      payload: Omit<SignalPayload, "from" | "createdAt">
    ) => {
      if (!roomId || !myId || !targetId) return;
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

  const ensureLocalTrackAttached = useCallback((pc: RTCPeerConnection) => {
    const stream = localStreamRef.current;
    if (!micOnRef.current || !stream) return false;
    const audioTrack = stream.getAudioTracks()[0];
    if (!audioTrack) return false;

    const existingSender = pc
      .getSenders()
      .find((s) => !s.track || s.track.kind === "audio");

    if (existingSender) {
      if (existingSender.track !== audioTrack) {
        existingSender.replaceTrack(audioTrack).catch(() => {});
      }
      // Đảm bảo chiều gửi được bật nếu transceiver đang recvonly
      const transceivers = pc.getTransceivers?.() || [];
      for (const tr of transceivers) {
        if (tr.sender === existingSender && tr.direction === "recvonly") {
          try {
            tr.direction = "sendrecv";
          } catch {}
          return true; // Cần đàm phán lại SDP
        }
      }
      return false;
    }

    pc.addTrack(audioTrack, stream);
    return true;
  }, []);

  const flushPendingCandidates = useCallback(
    async (peerId: string, pc: RTCPeerConnection) => {
      const queued = pendingCandidatesRef.current[peerId];
      if (!queued || queued.length === 0 || !pc.remoteDescription) return;
      pendingCandidatesRef.current[peerId] = [];
      for (const cand of queued) {
        try {
          await pc.addIceCandidate(new RTCIceCandidate(cand));
        } catch {}
      }
    },
    []
  );

  const getOrCreatePC = useCallback(
    (peerId: string) => {
      if (pcsRef.current[peerId]) {
        const existing = pcsRef.current[peerId];
        if (
          existing.connectionState !== "closed" &&
          existing.connectionState !== "failed"
        ) {
          return existing;
        }
        cleanupPeer(peerId);
      }

      const pc = new RTCPeerConnection({ iceServers: ICE_SERVERS });
      pcsRef.current[peerId] = pc;

      if (micOnRef.current && localStreamRef.current) {
        localStreamRef.current.getAudioTracks().forEach((track) => {
          pc.addTrack(track, localStreamRef.current!);
        });
      }

      pc.onicecandidate = (ev) => {
        if (ev.candidate) {
          sendSignal(peerId, {
            type: "candidate",
            candidate: ev.candidate.toJSON(),
          }).catch(() => {});
        }
      };

      pc.ontrack = (ev) => {
        let remoteStream = ev.streams?.[0];
        if (!remoteStream) {
          if (!remoteStreamsRef.current[peerId]) {
            remoteStreamsRef.current[peerId] = new MediaStream();
          }
          remoteStream = remoteStreamsRef.current[peerId];
          remoteStream.addTrack(ev.track);
        } else {
          remoteStreamsRef.current[peerId] = remoteStream;
        }

        let audio = audioElsRef.current[peerId];
        if (!audio) {
          audio = document.createElement("audio");
          audio.autoplay = true;
          audio.muted = false;
          audio.volume = 1;
          audio.setAttribute("playsinline", "true");
          audio.style.display = "none";
          document.body.appendChild(audio);
          audioElsRef.current[peerId] = audio;
        }
        if (audio.srcObject !== remoteStream) {
          audio.srcObject = remoteStream;
        }
        audio.muted = false;
        audio.volume = 1;
        audio.play().catch(() => {});
      };

      pc.onconnectionstatechange = () => {
        if (pc.connectionState === "failed") {
          cleanupPeer(peerId);
          // Tự kết nối lại nếu mình hoặc đối phương đang bật Mic
          if (
            micOnRef.current ||
            Boolean(peersMetaRef.current[peerId]?.micOn)
          ) {
            setTimeout(() => {
              if (
                micOnRef.current &&
                peersMetaRef.current[peerId] &&
                !pcsRef.current[peerId]
              ) {
                negotiatePeer(peerId);
              }
            }, 900);
          }
        } else if (pc.connectionState === "closed") {
          cleanupPeer(peerId);
        }
      };

      return pc;
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [cleanupPeer, sendSignal]
  );

  const negotiatePeer = useCallback(
    async (peerId: string) => {
      if (!peerId || peerId === myId) return;
      try {
        const pc = getOrCreatePC(peerId);
        ensureLocalTrackAttached(pc);
        if (pc.signalingState !== "stable") return;

        const offer = await pc.createOffer({
          offerToReceiveAudio: true,
        });
        if (pc.signalingState !== "stable") return;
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
    [ensureLocalTrackAttached, getOrCreatePC, myId, sendSignal]
  );

  // Đăng ký hiện diện trong phòng & lắng nghe tín hiệu WebRTC tuần tự theo từng peer
  useEffect(() => {
    if (!roomId || !myId) return;

    const myPeerRef = ref(db, `rooms/${roomId}/voicePeers/${myId}`);
    const myInboxRef = ref(db, `rooms/${roomId}/voiceSignals/${myId}`);
    const allPeersRef = ref(db, `rooms/${roomId}/voicePeers`);

    remove(myInboxRef).catch(() => {});
    set(myPeerRef, {
      id: myId,
      micOn: micOnRef.current,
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

        if (p.id === myId) return;

        // Nếu mình đang bật Mic mà có người mới vào phòng -> kết nối gửi giọng cho họ
        if (!prevPeers[p.id] && micOnRef.current) {
          negotiatePeer(p.id);
        } else if (
          p.micOn &&
          !prevPeers[p.id]?.micOn &&
          !pcsRef.current[p.id] &&
          myId < p.id
        ) {
          // Dự phòng kết nối chiều nghe nếu chưa có PC
          negotiatePeer(p.id);
        }
      });

      Object.keys(pcsRef.current).forEach((pid) => {
        if (!val[pid]) cleanupPeer(pid);
      });

      setMicPeers(nextMicMap);
      setSpeakingMap(nextSpeakMap);
    });

    const unsubSignals = onChildAdded(myInboxRef, (snap) => {
      const sig = snap.val() as SignalPayload | null;
      if (snap.key) {
        remove(ref(db, `rooms/${roomId}/voiceSignals/${myId}/${snap.key}`)).catch(
          () => {}
        );
      }
      if (!sig || !sig.from || sig.from === myId) return;

      const peerId = sig.from;
      const prevChain = signalQueueRef.current[peerId] || Promise.resolve();

      signalQueueRef.current[peerId] = prevChain
        .then(async () => {
          try {
            if (sig.type === "offer" && sig.sdp) {
              const pc = getOrCreatePC(peerId);
              const isPolite = myId < peerId;
              const offerCollision = pc.signalingState !== "stable";

              if (offerCollision) {
                if (!isPolite) {
                  return;
                }
                await pc.setLocalDescription({ type: "rollback" });
              }

              await pc.setRemoteDescription(new RTCSessionDescription(sig.sdp));
              ensureLocalTrackAttached(pc);
              await flushPendingCandidates(peerId, pc);

              const answer = await pc.createAnswer();
              await pc.setLocalDescription(answer);
              await sendSignal(peerId, {
                type: "answer",
                sdp: pc.localDescription
                  ? {
                      type: pc.localDescription.type,
                      sdp: pc.localDescription.sdp,
                    }
                  : answer,
              });
            } else if (sig.type === "answer" && sig.sdp) {
              const pc = pcsRef.current[peerId];
              if (pc && pc.signalingState === "have-local-offer") {
                await pc.setRemoteDescription(
                  new RTCSessionDescription(sig.sdp)
                );
                await flushPendingCandidates(peerId, pc);
              }
            } else if (sig.type === "candidate" && sig.candidate) {
              const pc = pcsRef.current[peerId];
              if (pc && pc.remoteDescription && pc.remoteDescription.type) {
                await pc.addIceCandidate(new RTCIceCandidate(sig.candidate));
              } else {
                // Xếp hàng đợi ICE candidate đến sớm trước khi SDP hoàn tất!
                if (!pendingCandidatesRef.current[peerId]) {
                  pendingCandidatesRef.current[peerId] = [];
                }
                pendingCandidatesRef.current[peerId].push(sig.candidate);
              }
            }
          } catch {
            // Ignore stale ICE/SDP errors
          }
        })
        .catch(() => {});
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
  }, [
    roomId,
    myId,
    cleanupPeer,
    ensureLocalTrackAttached,
    flushPendingCandidates,
    getOrCreatePC,
    negotiatePeer,
    sendSignal,
  ]);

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
        if (audioCtx.state === "suspended") {
          audioCtx.resume().catch(() => {});
        }
        const source = audioCtx.createMediaStreamSource(localStreamRef.current);
        const analyser = audioCtx.createAnalyser();
        analyser.fftSize = 256;
        source.connect(analyser);
        const data = new Uint8Array(analyser.frequencyBinCount);

        timer = setInterval(() => {
          if (audioCtx && audioCtx.state === "suspended") {
            audioCtx.resume().catch(() => {});
          }
          analyser.getByteFrequencyData(data);
          let sum = 0;
          for (let i = 0; i < data.length; i++) sum += data[i];
          const avg = sum / data.length;
          const speakingNow = avg > 12;

          if (speakingNow !== lastSentSpeaking) {
            lastSentSpeaking = speakingNow;
            setSpeakingMap((prev) => ({ ...prev, [myId]: speakingNow }));
            set(ref(db, `rooms/${roomId}/voicePeers/${myId}`), {
              id: myId,
              micOn: true,
              speaking: speakingNow,
              updatedAt: Date.now(),
            }).catch(() => {});
          }
        }, 220);
      }
    } catch {}

    return () => {
      if (timer) clearInterval(timer);
      if (audioCtx) audioCtx.close().catch(() => {});
    };
  }, [micOn, roomId, myId]);

  const toggleMic = useCallback(async () => {
    setMicError(null);
    tryPlayAllRemoteAudio();

    if (micOnRef.current) {
      // Tắt Mic: Gỡ track gửi đi nhưng GIỮ kết nối nghe với người khác trong phòng!
      micOnRef.current = false;
      setMicOn(false);
      setSpeakingMap((prev) => ({ ...prev, [myId]: false }));

      Object.values(pcsRef.current).forEach((pc) => {
        pc.getSenders().forEach((sender) => {
          if (sender.track && sender.track.kind === "audio") {
            sender.replaceTrack(null).catch(() => {});
          }
        });
      });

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
      return;
    }

    // Bật Mic
    if (
      typeof window !== "undefined" &&
      !window.isSecureContext &&
      window.location.hostname !== "localhost" &&
      window.location.hostname !== "127.0.0.1"
    ) {
      setMicError("Micro yêu cầu truy cập qua HTTPS hoặc localhost.");
      return;
    }

    if (
      typeof navigator === "undefined" ||
      !navigator.mediaDevices?.getUserMedia
    ) {
      setMicError("Trình duyệt này không hỗ trợ Micro.");
      return;
    }

    try {
      let stream: MediaStream;
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          audio: {
            echoCancellation: true,
            noiseSuppression: true,
            autoGainControl: true,
          },
        });
      } catch {
        // Fallback nếu thiết bị thu âm không hỗ trợ các constraint nâng cao
        stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      }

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

      // Đính kèm track âm thanh mới hoặc đàm phán lại tới tất cả người chơi đang ở trong phòng
      Object.keys(peersMetaRef.current).forEach((pid) => {
        if (pid === myId) return;
        const existingPc = pcsRef.current[pid];
        if (existingPc && existingPc.connectionState === "connected") {
          const needsRenegotiation = ensureLocalTrackAttached(existingPc);
          if (needsRenegotiation) {
            negotiatePeer(pid);
          }
        } else {
          negotiatePeer(pid);
        }
      });
    } catch (err) {
      const errName = (err as { name?: string })?.name || "";
      if (errName === "NotAllowedError" || errName === "PermissionDeniedError") {
        setMicError(
          "Trình duyệt đang chặn Micro — hãy bấm biểu tượng ổ khóa trên thanh địa chỉ để Cho phép Micro."
        );
      } else if (errName === "NotFoundError" || errName === "DevicesNotFoundError") {
        setMicError("Không tìm thấy thiết bị Micro nào trên máy của bạn.");
      } else {
        setMicError("Không thể bật Micro — vui lòng kiểm tra quyền Micro trên trình duyệt.");
      }
    }
  }, [
    ensureLocalTrackAttached,
    myId,
    negotiatePeer,
    roomId,
    tryPlayAllRemoteAudio,
  ]);

  return {
    micOn,
    micError,
    speakingMap,
    micPeers,
    toggleMic,
  };
}
