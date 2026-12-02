/**
 * The signed-in writer's publishing streak, as one figure in the dashboard's
 * <dl className="portal-figures"> row: a label and a number, like its neighbours.
 */
export function StreakCard({ currentStreak }: { currentStreak: number }) {
  return (
    <div className="portal-figure">
      <dt>Publishing streak</dt>
      <dd className={currentStreak > 0 ? undefined : 'text-muted'}>{currentStreak}</dd>
    </div>
  )
}
