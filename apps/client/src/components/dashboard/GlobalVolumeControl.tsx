"use client";

import { cn } from "@/lib/utils";
import { useGlobalStore } from "@/store/global";
import { Volume1, Volume2, VolumeX } from "lucide-react";
import { motion } from "motion/react";
import { useCallback, useMemo, useRef, useState } from "react";
import { Slider } from "../ui/slider";

interface GlobalVolumeControlProps {
  className?: string;
  isMobile?: boolean;
}

export const GlobalVolumeControl = ({ className, isMobile = false }: GlobalVolumeControlProps) => {
  // Volume is now purely local — no WebSocket, no canMutate gate
  const globalVolume = useGlobalStore((state) => state.globalVolume);
  const setGlobalVolume = useGlobalStore((state) => state.setGlobalVolume);

  const [isDragging, setIsDragging] = useState(false);
  const [localVolume, setLocalVolume] = useState(globalVolume);
  const prevVolumeRef = useRef(globalVolume > 0 ? globalVolume : 0.5);

  const displayVolume = isDragging ? localVolume : globalVolume;

  const volumeIcon = useMemo(() => {
    const pct = displayVolume * 100;
    if (pct === 0) return <VolumeX className="h-4 w-4" />;
    if (pct < 50) return <Volume1 className="h-4 w-4" />;
    return <Volume2 className="h-4 w-4" />;
  }, [displayVolume]);

  const handleChange = useCallback(
    (value: number[]) => {
      const vol = value[0] / 100;
      setIsDragging(true);
      setLocalVolume(vol);
      setGlobalVolume(vol); // instant local audio update
    },
    [setGlobalVolume]
  );

  const handleCommit = useCallback(
    (value: number[]) => {
      const vol = value[0] / 100;
      if (vol > 0) prevVolumeRef.current = vol;
      setGlobalVolume(vol);
      setIsDragging(false);
    },
    [setGlobalVolume]
  );

  const handleMuteToggle = useCallback(() => {
    if (displayVolume > 0) {
      prevVolumeRef.current = displayVolume;
      setGlobalVolume(0);
    } else {
      setGlobalVolume(prevVolumeRef.current);
    }
  }, [displayVolume, setGlobalVolume]);

  // Mobile layout
  if (isMobile) {
    return (
      <div className={cn("", className)}>
        <div className="flex items-center justify-between px-4 pt-3">
          <h2 className="text-xs font-medium uppercase tracking-wider text-neutral-500 flex items-center gap-2">
            <Volume2 className="h-3.5 w-3.5" />
            <span>My Volume</span>
          </h2>
        </div>
        <div className="px-4 pb-3">
          <div className="flex items-center gap-3 mt-2.5">
            <button
              className="text-neutral-400 hover:text-white transition-colors"
              onClick={handleMuteToggle}
            >
              {volumeIcon}
            </button>
            <Slider
              value={[displayVolume * 100]}
              min={0}
              max={100}
              step={1}
              onValueChange={handleChange}
              onValueCommit={handleCommit}
              className="flex-1"
            />
            <div className="text-xs text-neutral-400 min-w-[3rem] text-right">
              {Math.round(displayVolume * 100)}%
            </div>
          </div>
        </div>
      </div>
    );
  }

  // Desktop layout
  return (
    <motion.div
      className={cn("flex items-center gap-2", className)}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ delay: 0.2 }}
    >
      <button
        className="text-neutral-400 hover:text-white transition-colors"
        onClick={handleMuteToggle}
        title={displayVolume > 0 ? "Mute" : "Unmute"}
      >
        {volumeIcon}
      </button>
      <div className="w-24 flex items-center">
        <Slider
          value={[displayVolume * 100]}
          min={0}
          max={100}
          step={1}
          onValueChange={handleChange}
          onValueCommit={handleCommit}
          className="w-full"
        />
      </div>
      <span className="text-xs text-neutral-500 min-w-[2.5rem] text-right">
        {Math.round(displayVolume * 100)}%
      </span>
    </motion.div>
  );
};
