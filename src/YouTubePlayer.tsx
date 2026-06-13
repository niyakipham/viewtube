import { useEffect, useRef, useState, useImperativeHandle, forwardRef } from "react";

declare global {
  interface Window {
    YT: any;
    onYouTubeIframeAPIReady?: () => void;
  }
}

export type YTPlayerHandle = {
  play: () => void;
  pause: () => void;
  seekBy: (seconds: number) => void;
  seekTo: (seconds: number) => void;
  setRate: (rate: number) => void;
  setLoop: (loop: boolean) => void;
  setVolume: (volume: number) => void;
  mute: () => void;
  unMute: () => void;
  getDuration: () => number;
  getCurrentTime: () => number;
};

type Props = {
  videoId: string;
  onTimeUpdate?: (time: number) => void;
  onStateChange?: (state: "playing" | "paused" | "ended") => void;
  onReady?: () => void;
  onError?: (code: number) => void;
};

export const YouTubePlayer = forwardRef<YTPlayerHandle, Props>(
  ({ videoId, onTimeUpdate, onStateChange, onReady, onError }, ref) => {
    const containerRef = useRef<HTMLDivElement>(null);
    const playerRef = useRef<any>(null);
    const timeInterval = useRef<any>(null);
    const [isLooping, setIsLooping] = useState(false);

    useImperativeHandle(ref, () => ({
      play: () => playerRef.current?.playVideo?.(),
      pause: () => playerRef.current?.pauseVideo?.(),
      seekBy: (s) => {
        if (!playerRef.current) return;
        const current = playerRef.current.getCurrentTime() || 0;
        playerRef.current.seekTo(current + s, true);
      },
      seekTo: (s) => playerRef.current?.seekTo?.(s, true),
      setRate: (rate) => playerRef.current?.setPlaybackRate?.(rate),
      setLoop: (loop) => {
        setIsLooping(loop);
        if (loop) playerRef.current?.setLoop?.(true);
        else playerRef.current?.setLoop?.(false);
      },
      setVolume: (vol) => {
        if (!playerRef.current) return;
        if (vol > 0 && playerRef.current.isMuted?.()) {
          playerRef.current.unMute();
        }
        playerRef.current.setVolume?.(vol);
      },
      mute: () => playerRef.current?.mute?.(),
      unMute: () => playerRef.current?.unMute?.(),
      getDuration: () => playerRef.current?.getDuration?.() || 0,
      getCurrentTime: () => playerRef.current?.getCurrentTime?.() || 0,
    }));

    useEffect(() => {
      if (document.getElementById("yt-iframe-api")) return;
      const tag = document.createElement("script");
      tag.id = "yt-iframe-api";
      tag.src = "https://www.youtube.com/iframe_api";
      document.head.appendChild(tag);
    }, []);

    const loopRef = useRef(isLooping);
    loopRef.current = isLooping;

    useEffect(() => {
      if (!videoId || !containerRef.current) return;

      const createPlayer = () => {
        if (playerRef.current) {
          playerRef.current.destroy?.();
        }
        const origin = window.location.origin;
        playerRef.current = new window.YT.Player(containerRef.current, {
          videoId,
          width: "100%",
          height: "100%",
          playerVars: {
            autoplay: 1,
            rel: 0,
            modestbranding: 1,
            controls: 0,
            disablekb: 1,
            fs: 0,
            iv_load_policy: 3,
            cc_load_policy: 0,
            mute: 1,
            playsinline: 1,
            origin,
          },
          events: {
            onReady: (e: any) => {
              e.target.unMute();
              e.target.setVolume(80);
              e.target.playVideo();
              onReady?.();
            },
            onError: (e: any) => {
              onError?.(e.data);
            },
            onStateChange: (e: any) => {
              if (e.data === window.YT.PlayerState.PLAYING) {
                onStateChange?.("playing");
                timeInterval.current = setInterval(() => {
                  onTimeUpdate?.(playerRef.current?.getCurrentTime?.() || 0);
                }, 100);
              } else {
                clearInterval(timeInterval.current);
                if (e.data === window.YT.PlayerState.PAUSED) onStateChange?.("paused");
                if (e.data === window.YT.PlayerState.ENDED) {
                  onStateChange?.("ended");
                  if (loopRef.current) {
                    playerRef.current?.seekTo(0);
                    playerRef.current?.playVideo();
                  }
                }
              }
            },
          },
        });
      };

      if (window.YT && window.YT.Player) {
        createPlayer();
      } else {
        const prev = window.onYouTubeIframeAPIReady;
        window.onYouTubeIframeAPIReady = () => {
          prev?.();
          createPlayer();
        };
      }

      return () => {
        clearInterval(timeInterval.current);
        if (playerRef.current) {
          try { playerRef.current.destroy(); } catch {}
          playerRef.current = null;
        }
      };
    }, [videoId]);

    // Keep loop state in sync with external changes if needed (closure captures old state otherwise)
    useEffect(() => {
      if (playerRef.current?.setLoop) {
        playerRef.current.setLoop(isLooping);
      }
    }, [isLooping]);

    return (
      <div className="absolute inset-0 z-0 h-full w-full bg-black pointer-events-none min-h-[200px]">
        <div ref={containerRef} className="h-full w-full" />
      </div>
    );
  }
);
