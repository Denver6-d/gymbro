import { useEffect, useState } from 'react';
import type { TextStyle } from 'react-native';
import type { Workout } from '@/data';
import { elapsedMs, formatDuration } from '@/domain/workoutTime';
import { AppText } from './AppText';

type Times = Pick<Workout, 'startedAt' | 'endedAt' | 'pausedAt' | 'pausedTotalMs'>;

/** Live workout duration, recomputed from stored timestamps every second. */
export function ElapsedTimer({
  workout,
  style,
  size = 'title',
}: {
  workout: Times;
  style?: TextStyle;
  /** `display` = the big glanceable in-workout clock. */
  size?: 'title' | 'display';
}) {
  const [now, setNow] = useState(Date.now);
  const running = workout.endedAt === null && workout.pausedAt === null;
  useEffect(() => {
    if (!running) return;
    // Refresh immediately: after a resume, `now` still holds the pre-pause time while the
    // paused total has grown, which would briefly show a smaller (or 0:00) duration.
    setNow(Date.now());
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [running]);
  return (
    <AppText variant={size} numberOfLines={1} adjustsFontSizeToFit style={[{ fontVariant: ['tabular-nums'] }, style]}>
      {formatDuration(elapsedMs(workout, now))}
    </AppText>
  );
}
