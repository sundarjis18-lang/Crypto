import { useEffect, useState } from 'react';

/**
 * Format total seconds into MM:SS (or HH:MM:SS if >= 1 hour).
 */
export function formatEventTime(totalSec = 0) {
  const safeSec = Math.max(0, Math.floor(Number(totalSec) || 0));
  const hrs = Math.floor(safeSec / 3600);
  const mins = Math.floor((safeSec % 3600) / 60);
  const secs = safeSec % 60;
  const mm = String(mins).padStart(2, '0');
  const ss = String(secs).padStart(2, '0');
  if (hrs > 0) {
    return `${String(hrs).padStart(2, '0')}:${mm}:${ss}`;
  }
  return `${mm}:${ss}`;
}

/**
 * Live ticking timer synchronized with backend event state.
 * When eventState.status === 'LIVE' & isTimerRunning, increments every 1s.
 * When PAUSED, freezes at elapsedSeconds.
 * When STOPPED, resets to 00:00.
 */
export function useLiveEventTimer(eventState) {
  const [seconds, setSeconds] = useState(() => Number(eventState?.elapsedSeconds || 0));

  useEffect(() => {
    const baseSec = Number(eventState?.elapsedSeconds || 0);
    const isRunning = Boolean(eventState?.isTimerRunning);
    setSeconds(baseSec);

    if (!isRunning) {
      return;
    }

    const startEpoch = Date.now();
    const interval = setInterval(() => {
      const deltaSec = Math.floor((Date.now() - startEpoch) / 1000);
      setSeconds(baseSec + deltaSec);
    }, 1000);

    return () => clearInterval(interval);
  }, [
    eventState?.elapsedSeconds,
    eventState?.isTimerRunning,
    eventState?.timerStartedAt,
    eventState?.status,
    eventState?.updatedAt,
  ]);

  return {
    seconds,
    formatted: formatEventTime(seconds),
    isTimerRunning: Boolean(eventState?.isTimerRunning),
    status: eventState?.status || 'LIVE',
  };
}
