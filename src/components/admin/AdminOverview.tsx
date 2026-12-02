import Link from 'next/link'
import { buildAttentionItems, type AdminOverview as Overview, type Count } from '@/lib/adminOverview'

const show = (n: Count) => (n === null ? '—' : n.toLocaleString())

/** One group of figures: a small heading, label and number rows, and where to go next. */
function Group({ title, href, linkLabel, rows }: { title: string; href: string; linkLabel: string; rows: { label: string; value: Count; alert?: boolean }[] }) {
  return (
    <div>
      <div className="flex items-baseline justify-between gap-3 border-t border-rule-strong pt-2">
        <h3 className="text-ui font-semibold text-ink">{title}</h3>
        <Link href={href} className="portal-link text-meta">{linkLabel}</Link>
      </div>
      <dl className="mt-1">
        {rows.map((r) => (
          <div key={r.label} className="flex items-baseline justify-between gap-3 border-b border-rule py-1.5 text-ui">
            <dt className="text-muted">{r.label}</dt>
            <dd className={`font-semibold tabular-nums ${r.alert ? 'status--review' : 'text-ink'}`}>{show(r.value)}</dd>
          </div>
        ))}
      </dl>
    </div>
  )
}

/** The administrator's at-a-glance overview. Server-rendered from `loadAdminOverview`. */
export function AdminOverview({ overview }: { overview: Overview }) {
  const attention = buildAttentionItems(overview)
  const { content, debates, team, audience, system } = overview
  const unavailable = [content.published, debates.published, team.staff, audience.subscribers].some((v) => v === null)

  return (
    <section className="portal-section" aria-labelledby="overview-heading" data-testid="admin-overview">
      <div className="portal-section-head">
        <h2 id="overview-heading" className="portal-heading">Needs attention</h2>
      </div>

      {unavailable && (
        <p role="alert" className="portal-alert mb-3">
          Some figures could not be loaded and are shown as “—”. Reload to try again.
        </p>
      )}

      {attention.length === 0 ? (
        <p className="text-ui text-muted">Nothing is waiting on you.</p>
      ) : (
        <ul className="portal-list" aria-label="Needs attention">
          {attention.map((item) => (
            <li key={item.id}>
              <Link href={item.href} className={`text-ui underline-offset-4 hover:underline decoration-gold ${item.tone === 'warn' ? 'font-semibold text-ink' : 'text-muted'}`}>
                {item.message}
              </Link>
            </li>
          ))}
        </ul>
      )}

      <div className="mt-8 grid gap-x-8 gap-y-6 sm:grid-cols-2 xl:grid-cols-4">
        <Group title="Content" href="/editorial/articles" linkLabel="All articles" rows={[
          { label: 'Published', value: content.published },
          { label: 'Drafts', value: content.drafts },
          { label: 'Awaiting review', value: content.pendingReview, alert: (content.pendingReview ?? 0) > 0 },
          { label: 'In trash', value: content.trashed },
        ]} />
        <Group title="Debates" href="/editorial/debates" linkLabel="Manage debates" rows={[
          { label: 'Published', value: debates.published },
          { label: 'Unpublished', value: debates.unpublished },
          { label: 'Deleted', value: debates.deleted },
        ]} />
        <Group title="Team members" href="/editorial/members" linkLabel="Team Members" rows={[
          { label: 'Team accounts', value: team.staff },
          { label: 'Without a public profile', value: team.needProfile, alert: (team.needProfile ?? 0) > 0 },
          { label: 'Invitations waiting', value: team.pendingInvites },
        ]} />
        <Group title="Subscribers" href="/admin/subscribers" linkLabel="Subscribers" rows={[
          { label: 'Total', value: audience.subscribers },
          { label: 'New in 30 days', value: audience.newLast30Days },
          { label: 'Failed sign-ins (24h)', value: overview.security.failedSignIns24h },
        ]} />
      </div>

      <dl className="mt-6 grid gap-x-8 gap-y-3 text-ui sm:grid-cols-2" aria-label="System status">
        <div>
          <dt className="font-semibold text-ink">Deployment</dt>
          <dd className={`mt-0.5 ${system.deploymentHealthy ? 'text-muted' : 'status--review'}`}>
            {system.deploymentHealthy === null ? 'The deployment check could not run.' : system.deploymentHealthy ? 'All deployment checks pass.' : `${system.deploymentGaps.length} deployment check${system.deploymentGaps.length === 1 ? '' : 's'} failing.`}
            {system.deploymentGaps.length > 0 && (
              <ul className="mt-1 list-disc pl-5 text-meta text-muted">
                {system.deploymentGaps.slice(0, 4).map((g) => <li key={g}>{g}</li>)}
              </ul>
            )}
          </dd>
        </div>
        <div>
          <dt className="font-semibold text-ink">Testing mode</dt>
          <dd className="mt-0.5 text-muted">
            {system.testingReady ? 'Ready: an isolated workspace is configured.' : 'Not available here: no verified isolated workspace is configured.'}{' '}
            <Link href="/admin/testing" className="portal-link">
              {system.testingReady ? 'Open Testing' : 'See what is needed'}
            </Link>
          </dd>
        </div>
      </dl>
    </section>
  )
}
