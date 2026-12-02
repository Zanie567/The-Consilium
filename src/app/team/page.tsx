import type { Metadata } from 'next'
import { TeamMemberCard } from '@/components/team/TeamMemberCard'
import { buildTeamMasthead } from '@/lib/teamHierarchy'
import { canonicalAlternates } from '@/lib/seo'
import { loadPublicTeam } from '@/lib/publicTeam'

export const dynamic = 'force-dynamic'

export const metadata: Metadata = {
  title: 'Our Team',
  description: 'Meet the team behind The Consilium, the publication of the University of Edinburgh Economics Society.',
  alternates: canonicalAlternates('/team'),
}


export default async function TeamPage() {
  const members = await loadPublicTeam()
  // Trusted public placement/title decides prominence; account permissions do not.
  const sections = buildTeamMasthead(members)

  return (
    <div className="bg-[var(--bg)]">
      {/* Header */}
      <header className="page-wrap page-head">
        <h1 className="page-title">Our Team</h1>
        <p className="standfirst mt-3 max-w-[40rem]">The students and society members who produce The Consilium</p>
      </header>

      <div className="page-wrap py-10 sm:py-14">
        {sections.length > 0 ? (
          sections.map((section, sectionIndex) => (
            <section
              key={section.id}
              aria-labelledby={`team-${section.id}`}
              className={sectionIndex > 0 ? 'mt-14 sm:mt-20' : ''}
            >
              {section.labelVisible ? (
                <h2 id={`team-${section.id}`} className="section-heading mb-6">
                  {section.label}
                </h2>
              ) : (
                <h2 id={`team-${section.id}`} className="sr-only">
                  {section.label}
                </h2>
              )}

              {section.rows.length === 0 && (
                <p className="py-4 text-ui text-muted">
                  {section.label} profiles will be published shortly.
                </p>
              )}
              {section.rows.map((row, rowIndex) => (
                // Rows stay centred: a lone deputy sits under the chief (pinned by upgrade-final-integration).
                <div key={row.tier} className={`flex flex-wrap justify-center gap-x-8 gap-y-6 ${
                    rowIndex > 0 ? 'mt-6 sm:mt-8' : ''
                  }`}>
                  {row.members.map((member) => (
                    <div key={member.id} className="w-full sm:w-auto">
                      <TeamMemberCard member={member} variant={row.variant} />
                    </div>
                  ))}
                </div>
              ))}
            </section>
          ))
        ) : (
          <div className="py-24 text-center">
            <p className="section-heading text-muted mb-3">
              Team information coming soon
            </p>
            <p className="text-[var(--fg-faint)] text-sm">
              Our team profiles will be published shortly.
            </p>
          </div>
        )}
      </div>
    </div>
  )
}
