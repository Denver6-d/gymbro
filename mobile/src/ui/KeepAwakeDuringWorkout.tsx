import { useKeepAwake } from 'expo-keep-awake';
import { useActiveWorkout } from '@/state/ActiveWorkoutContext';

function KeepAwake() {
  useKeepAwake('gymbro-active-workout');
  return null;
}

/** Keeps the screen on for the whole workout, whichever tab is open. */
export function KeepAwakeDuringWorkout() {
  const { state } = useActiveWorkout();
  return state.status === 'ready' && state.workout ? <KeepAwake /> : null;
}
