import { useCallback, useEffect, useRef, useState } from "react";

const CHUNK_TIMESLICE_MS = 5000;
const MIME_TYPE_PREFERRED = "audio/webm;codecs=opus";
const MIME_TYPE_FALLBACK = "audio/webm";

export default function useAudioRecorder({ onError } = {}) {
  const [isRecording, setIsRecording] = useState(false);
  const mediaRecorderRef = useRef(null);
  const mediaStreamRef = useRef(null);
  const onChunkReadyRef = useRef(null);
  const allChunksRef = useRef([]);
  const mimeTypeRef = useRef("");

  const clearResources = useCallback(() => {
    if (mediaRecorderRef.current) {
      mediaRecorderRef.current.ondataavailable = null;
      mediaRecorderRef.current.onerror = null;
      mediaRecorderRef.current.onstop = null;
      mediaRecorderRef.current = null;
    }
    if (mediaStreamRef.current) {
      mediaStreamRef.current.getTracks().forEach((track) => track.stop());
      mediaStreamRef.current = null;
    }
    onChunkReadyRef.current = null;
    allChunksRef.current = [];
  }, []);

  const stopRecording = useCallback(() => {
    const recorder = mediaRecorderRef.current;
    if (recorder && recorder.state !== "inactive") {
      try { recorder.requestData(); } catch (_e) {}
      recorder.stop();
      setIsRecording(false);
      return;
    }
    clearResources();
    setIsRecording(false);
  }, [clearResources]);

  const startRecording = useCallback(
    async (onChunkReady) => {
      if (isRecording) return;
      if (typeof onChunkReady !== "function") {
        onError?.("startRecording requires an onChunkReady callback.");
        return;
      }

      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        const mimeType = MediaRecorder.isTypeSupported(MIME_TYPE_PREFERRED)
          ? MIME_TYPE_PREFERRED
          : MIME_TYPE_FALLBACK;

        const recorder = new MediaRecorder(stream, { mimeType });
        mediaStreamRef.current = stream;
        mediaRecorderRef.current = recorder;
        onChunkReadyRef.current = onChunkReady;
        allChunksRef.current = [];
        mimeTypeRef.current = mimeType;

        recorder.ondataavailable = async (event) => {
          if (!event.data || event.data.size === 0) return;

          // Accumulate every fragment so we always have a complete webm file
          allChunksRef.current.push(event.data);

          // Build a full decodable blob from all fragments so far
          const fullBlob = new Blob(allChunksRef.current, { type: mimeTypeRef.current });

          try {
            await onChunkReadyRef.current?.(fullBlob);
          } catch (error) {
            onError?.(error?.message || "Failed to process audio chunk.");
          }
        };

        recorder.onerror = (event) => {
          onError?.(event?.error?.message || "MediaRecorder error.");
          stopRecording();
        };

        recorder.onstop = () => {
          clearResources();
          setIsRecording(false);
        };

        recorder.start(CHUNK_TIMESLICE_MS);
        setIsRecording(true);
      } catch (error) {
        const message = error?.name === "NotAllowedError"
          ? "Microphone permission was denied."
          : error?.message || "Failed to start recording.";
        onError?.(message);
        clearResources();
        setIsRecording(false);
      }
    },
    [clearResources, isRecording, onError, stopRecording],
  );

  useEffect(() => () => stopRecording(), [stopRecording]);

  return { isRecording, startRecording, stopRecording };
}
