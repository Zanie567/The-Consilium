import { withTestingAudit } from '@/lib/testingAudit'
import { NextRequest, NextResponse } from 'next/server'
import { getVerifiedSessionUser } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import { sendEmail, userBannedEmail } from '@/lib/email'
import { ADMIN_ONLY } from '@/lib/rbac'
import { refreshingPublicPages } from '@/lib/refreshPublicPages'

interface Ctx { params: Promise<{ userId: string }> }

async function POSTHandler(req: NextRequest, { params }: Ctx) {
  const admin = await getVerifiedSessionUser(ADMIN_ONLY)
  if (!admin) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  }

  const { userId } = await params
  const adminId = admin.id

  if (userId === adminId) {
    return NextResponse.json({ error: 'Cannot ban yourself' }, { status: 400 })
  }

  const { reason } = await req.json()
  if (!reason?.trim()) return NextResponse.json({ error: 'Reason is required' }, { status: 400 })

  const target = await prisma.user.findUnique({
    where: { id: userId },
    select: { id: true, name: true, email: true, role: true },
  })
  if (!target) return NextResponse.json({ error: 'User not found' }, { status: 404 })

  if (target.role === 'ADMIN') {
    return NextResponse.json({ error: 'Cannot ban admin accounts' }, { status: 400 })
  }

  const adminName = admin.name ?? admin.email ?? adminId

  await prisma.user.update({
    where: { id: userId },
    data: {
      isBanned: true,
      bannedAt: new Date(),
      bannedReason: reason.trim(),
      bannedBy: adminId,
    },
  })

  // Invalidate all active sessions by deleting DB sessions (covers non-JWT session fallback)
  await prisma.session.deleteMany({ where: { userId } }).catch(() => {})

  await prisma.auditLog.create({
    data: {
      action: 'USER_BANNED',
      targetId: userId,
      targetType: 'user',
      performedBy: adminId,
      metadata: { reason: reason.trim(), adminName, targetName: target.name, targetEmail: target.email },
    },
  }).catch(() => {})

  const emailContent = userBannedEmail(target.name, reason.trim())
  sendEmail({ to: target.email, ...emailContent }).catch(() => {})

  return NextResponse.json({ ok: true })
}

export const POST = withTestingAudit(refreshingPublicPages(POSTHandler))
