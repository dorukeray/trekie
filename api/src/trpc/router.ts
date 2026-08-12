import { t } from './procedures.ts'
import { authRouter } from './routers/auth.ts'
import { capturesRouter } from './routers/captures.ts'
import { dependenciesRouter } from './routers/dependencies.ts'
import { focusRouter } from './routers/focus.ts'
import { goalsAreasRouter } from './routers/goals-areas.ts'
import { inboxRouter } from './routers/inbox.ts'
import { knowledgeRouter } from './routers/knowledge.ts'
import { notesRouter } from './routers/notes.ts'
import { plansRouter } from './routers/plans.ts'
import { projectsRouter } from './routers/projects.ts'
import { sharedProjectRouter } from './routers/shared-project.ts'
import { sharedCommitmentsRouter } from './routers/shared-commitments.ts'
import { progressRouter } from './routers/progress.ts'
import { projectReviewRouter } from './routers/project-review.ts'
import { questionsRouter } from './routers/questions.ts'
import { reviewRouter } from './routers/review.ts'
import { weeklyReviewRouter } from './routers/weekly-review.ts'
import { onboardingRouter } from './routers/onboarding.ts'
import { commercialRouter } from './routers/commercial.ts'
import { aiActivityRouter } from './routers/ai-activity.ts'
import { dataManagementRouter } from './routers/data-management.ts'
import { notificationsRouter } from './routers/notifications.ts'
import { agentMcpRouter } from './routers/agent-mcp.ts'
import { continuityRouter } from './routers/continuity.ts'

export const appRouter = t.router({
  auth: authRouter,
  captures: capturesRouter,
  inbox: inboxRouter,
  projects: projectsRouter,
  sharedProject: sharedProjectRouter,
  sharedCommitments: sharedCommitmentsRouter,
  goalsAreas: goalsAreasRouter,
  progress: progressRouter,
  projectReview: projectReviewRouter,
  plans: plansRouter,
  focus: focusRouter,
  questions: questionsRouter,
  review: reviewRouter,
  weeklyReview: weeklyReviewRouter,
  dependencies: dependenciesRouter,
  notes: notesRouter,
  knowledge: knowledgeRouter,
  onboarding: onboardingRouter,
  commercial: commercialRouter,
  aiActivity: aiActivityRouter,
  dataManagement: dataManagementRouter,
  notifications: notificationsRouter,
  agentMcp: agentMcpRouter,
  continuity: continuityRouter,
})

export type AppRouter = typeof appRouter
