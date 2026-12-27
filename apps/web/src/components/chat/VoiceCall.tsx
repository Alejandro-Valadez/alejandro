import { useGT } from "gt-react";
import { PhoneIcon, PhoneOffIcon } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useClientSettings } from "../../hooks/useSettings";
import { useStableCallback } from "../../hooks/useStableCallback";
import { readAloudController } from "../../speech/readAloud";
import {
  type useEnvironmentSpeechInput,
  useVoiceTranscriptionDestination,
} from "../../speech/useEnvironmentSpeechInput";
import {
  useRetainedVoiceInputSession,
  useVoiceInputSessionActivity,
} from "../../speech/voiceInputSession";
import { toastManager } from "../ui/toast";

type Props = {
  speech: ReturnType<typeof useEnvironmentSpeechInput>;
  owner: string;
  busy: boolean;
  disabled: boolean;
  reply: { id: string; text: string } | undefined;
  submit: () => boolean;
  onSetup: () => void;
};

export function VoiceCall(props: Props) {
  const gt = useGT();
  const [active, setActive] = useState(false);
  if (active) return <LiveCall {...props} onEnd={() => setActive(false)} />;
  return (
    <button
      type="button"
      disabled={props.speech.blocksSubmission}
      className="flex items-center gap-1 rounded-md px-2 py-1 text-xs hover:bg-accent disabled:opacity-50"
      aria-description={gt`Call sends your speech after a pause and reads replies aloud`}
      onClick={() => {
        if (props.busy || props.disabled) {
          toastManager.add({
            type: "info",
            title: props.busy
              ? gt`Start a call after the current reply finishes`
              : gt`Send or clear your draft before calling`,
          });
          return;
        }
        if (!props.speech.available) return props.onSetup();
        setActive(true);
      }}
    >
      <PhoneIcon className="size-3.5" />
      {gt`Call`}
    </button>
  );
}

function LiveCall({
  speech,
  owner,
  busy,
  reply,
  submit,
  onEnd,
  disabled,
}: Props & { onEnd: () => void }) {
  const gt = useGT();
  const settings = useClientSettings((value) => value.readAloud);
  const { session } = useRetainedVoiceInputSession(useVoiceTranscriptionDestination());
  const { level, levels } = useVoiceInputSessionActivity(session, owner, (activity) => activity);
  const [stage, setStage] = useState<"listening" | "sending" | "waiting" | "speaking">("listening");
  const alive = useRef(false);
  const previous = useRef(reply?.id);
  const reading = useRef<string | null>(null);
  const lastSpeech = useRef(0);
  const finish = useStableCallback(() => {
    alive.current = false;
    speech.cancel();
    if (
      reading.current &&
      (readAloudController.isReading(reading.current) ||
        readAloudController.getSnapshot().status === "idle")
    )
      readAloudController.stop();
  });
  const end = useStableCallback(() => {
    finish();
    onEnd();
  });
  const listen = useStableCallback(() => {
    if (!alive.current || document.hidden || busy || speech.busyElsewhere) return end();
    lastSpeech.current = 0;
    setStage("listening");
    void speech.start().catch(end);
  });
  // oxlint-disable-next-line t3code/no-unreasoned-state-sync -- The call owns the microphone and its playback only while visible.
  useEffect(() => {
    alive.current = true;
    const hide = () => {
      if (document.hidden) end();
    };
    document.addEventListener("visibilitychange", hide);
    const start = window.setTimeout(listen, 0);
    return () => {
      window.clearTimeout(start);
      document.removeEventListener("visibilitychange", hide);
      finish();
    };
  }, [end, finish, listen]);

  const send = useStableCallback(() => {
    if (!alive.current || stage !== "listening" || speech.state.phase !== "recording" || busy)
      return;
    previous.current = reply?.id;
    setStage("sending");
    speech.submitAfterDictation((text) => {
      if (!alive.current || document.hidden || !text.trim() || !submit()) return end();
      setStage("waiting");
    });
  });
  // oxlint-disable-next-line t3code/no-unreasoned-state-sync -- The worklet reports normalized microphone energy even during silence.
  useEffect(() => {
    if (!levels || stage !== "listening" || speech.state.phase !== "recording") return;
    const now = performance.now();
    if (level >= 0.07) lastSpeech.current = now;
    else if (lastSpeech.current && now - lastSpeech.current >= 1400) send();
  }, [stage, level, levels, speech.state.phase, send]);

  // oxlint-disable-next-line t3code/no-unreasoned-state-sync -- Cancel the idle timer when setup opens or transcription starts.
  useEffect(() => {
    if (
      speech.state.phase !== "idle" ||
      speech.setup.open ||
      (stage !== "sending" && stage !== "listening")
    )
      return;
    const timeout = window.setTimeout(end, stage === "sending" ? 1000 : 15000);
    return () => window.clearTimeout(timeout);
  }, [stage, speech.state.phase, speech.setup.open, end]);

  const resume = useStableCallback(() => {
    if (disabled || speech.blocksSubmission) end();
    else listen();
  });
  const speak = useStableCallback(async (message: NonNullable<Props["reply"]>) => {
    if (reading.current || !alive.current) return;
    reading.current = message.id;
    setStage("speaking");
    await readAloudController.start(
      message.id,
      message.text,
      settings.provider === "off" ? { ...settings, provider: "system" } : settings,
    );
    reading.current = null;
    if (!alive.current) return;
    const result = readAloudController.getSnapshot();
    if (result.status !== "idle") {
      if (result.status === "error")
        toastManager.add({
          type: "error",
          title: gt`Could not read aloud`,
          description: result.error,
        });
      end();
    } else resume();
  });
  // oxlint-disable-next-line t3code/no-unreasoned-state-sync -- Wait for the server to finish streaming the new reply before playback.
  useEffect(() => {
    if (speech.state.phase === "error" || speech.busyElsewhere || (busy && stage === "listening"))
      return end();
    if (stage === "waiting" && !busy && reply && reply.id !== previous.current && reply.text.trim())
      void speak(reply).catch(end);
  }, [busy, stage, reply, speech.state.phase, speech.busyElsewhere, speak, end]);

  return (
    <button
      type="button"
      onClick={end}
      className="flex items-center gap-1 rounded-full bg-destructive/10 px-2 py-1 text-xs text-destructive"
      aria-label={gt`End call`}
    >
      <PhoneOffIcon className="size-3.5" />
      {stage === "speaking"
        ? gt`Speaking`
        : stage === "waiting"
          ? gt`Waiting`
          : stage === "sending"
            ? gt`Sending`
            : speech.state.phase === "recording"
              ? gt`Listening`
              : gt`Starting…`}
      <span>{gt`End`}</span>
    </button>
  );
}
