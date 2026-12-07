import type { Project as ProjectDocument, Timestamp } from '../core/models'

export type Project = Pick<
    ProjectDocument,
    'id' | 'name' | 'owner' | 'setupType' | 'organizationId' | 'config'
> & {
    createdAt: Timestamp
    voteStartTime?: string
}

export type ProjectExtraInfo = {
    dateCreated: string
    dateVote: string
    /** null if the count failed */
    voteCount: number | null
    /** undefined while counting, null if the count failed */
    speakerCount?: number | null
    link: string
}
