import { repos } from '@/data';
import { greetingInputFrom, type GreetingInput } from '@/domain/onboarding';
import { suggestToday } from '@/domain/todayPlan';

/** What the daily welcome screen needs: recent training and whether today is a planned day. */
export async function loadGreetingInput(now: number): Promise<GreetingInput> {
  const workouts = await repos.workouts.listCompleted();
  const program = (await repos.programs.list()).find((p) => p.isCurrent && p.status === 'active') ?? null;
  const lastDay = program ? await repos.workouts.lastProgramDay(program.id) : null;
  const plannedToday = program ? suggestToday(program.days, lastDay, now).status === 'train' : false;
  return greetingInputFrom(
    workouts.map((w) => w.startedAt),
    plannedToday,
    now,
  );
}
