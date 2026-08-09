import { t } from '../procedures.ts'
import { sharedProjectInvitationProcedures } from '../shared-project-invitation.ts'
import { sharedProjectMembershipProcedures } from '../shared-project-membership.ts'
import { sharedProjectQueryProcedures } from '../shared-project-queries.ts'

export const sharedProjectRouter = t.router({
  ...sharedProjectQueryProcedures,
  ...sharedProjectInvitationProcedures,
  ...sharedProjectMembershipProcedures,
})
