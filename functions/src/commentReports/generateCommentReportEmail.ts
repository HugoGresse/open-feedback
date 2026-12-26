import { escape as escapeHtml } from 'lodash'
import type { EmailData } from '../email/send'
import { fillTemplate, toHeaderText } from '../email/fillTemplate'
import callToAction from '../email/templates/callToAction'
import translation from '../i18n/langs.json'
import type { Project } from '../types/Project'
import type { ReportedComment } from './getReportedComment'
import type { ReportedTalk } from './getReportedTalk'

const COMMENT_MAX_LENGTH = 5000
const TITLE_MAX_LENGTH = 300
const SPEAKERS_MAX_LENGTH = 500

// Not the one of lodash: it counts joined characters as one, however many
const truncate = (value: string | undefined, maxLength: number) => {
    // The security rules don't check the name of an event
    const text = typeof value === 'string' ? value : ''
    return text.length > maxLength ? `${text.slice(0, maxLength)}…` : text
}

// /{projectId}/{day}/{talkId}, "0" for a talk without a day
const getTalkPath = (
    projectId: string,
    talkId: string,
    { startTime }: ReportedTalk
) => {
    const day = /^\d{4}-\d{2}-\d{2}/.exec(startTime ?? '')?.[0]
    return [projectId, day ?? '0', talkId].map(encodeURIComponent).join('/')
}

export const generateCommentReportEmail = (
    project: Project,
    comment: ReportedComment,
    talk: ReportedTalk,
    appUrl: string
): Omit<EmailData, 'to'> => {
    const template = translation.en.email.commentReport
    const speakers = talk.speakerNames.join(', ')
    const values = {
        projectName: truncate(project.name, TITLE_MAX_LENGTH),
        talkTitle: truncate(talk.title ?? comment.talkId, TITLE_MAX_LENGTH),
        talkSpeakers: speakers
            ? `${template.speakersPrefix}${truncate(speakers, SPEAKERS_MAX_LENGTH)}`
            : '',
        talkUrl: `${appUrl}/${getTalkPath(project.id, comment.talkId, talk)}`,
        comment: truncate(comment.text, COMMENT_MAX_LENGTH),
    }

    return {
        subject: fillTemplate(template.subject, values, toHeaderText),
        html: callToAction({
            header: fillTemplate(template.header, values),
            body: fillTemplate(template.body, values),
            actionName: template.buttonText,
            buttonText: template.buttonText,
            buttonLink: escapeHtml(
                `${appUrl}/admin/event/${encodeURIComponent(project.id)}/moderation/`
            ),
        }),
        hideRecipientsInLogs: true,
    }
}
