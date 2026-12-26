import * as admin from 'firebase-admin'
import { onCall } from 'firebase-functions/v2/https'
import { checkReadProjectVotesAllowed } from '../helpers/checkReadProjectVotesAllowed'
import { getFreshVoteSummary } from '../helpers/refreshVoteSummary'
import type { DatedVoteSummary } from '../helpers/voteSummary'
import { REFRESH_TIMEOUT_SECONDS } from '../helpers/voteSummaryStore'

export const refreshVoteSummary = onCall(
    { timeoutSeconds: REFRESH_TIMEOUT_SECONDS, memory: '512MiB' },
    async (request): Promise<DatedVoteSummary> => {
        const project = await checkReadProjectVotesAllowed(request)
        return getFreshVoteSummary(admin.firestore(), project)
    }
)
