import { escape as escapeHtml, truncate } from 'lodash'
import type { EmailData } from '../email/send'
import { fillTemplate, toHeaderText } from '../email/fillTemplate'
import callToAction from '../email/templates/callToAction'
import translation from '../i18n/langs.json'
import type { Project } from '../types/Project'
import type { ReportedComment } from './getReportedComment'

const COMMENT_MAX_LENGTH = 5000
const TITLE_MAX_LENGTH = 300

// /{projectId}/{day}/{talkId}, "0" for a talk without a day
const getTalkPath = (projectId: string, comment: ReportedComment) => {
    const day = /^\d{4}-\d{2}-\d{2}/.exec(comment.talkStartTime ?? '')?.[0]
    return [projectId, day ?? '0', comment.talkId]
        .map(encodeURIComponent)
        .join('/')
}

export const generateCommentReportEmail = (
    project: Project,
    comment: ReportedComment,
    appUrl: string
): Omit<EmailData, 'to'> => {
    const template = translation.en.email.commentReport
    const values = {
        projectName: truncate(project.name, { length: TITLE_MAX_LENGTH }),
        talkTitle: truncate(comment.talkTitle, { length: TITLE_MAX_LENGTH }),
        talkUrl: `${appUrl}/${getTalkPath(project.id, comment)}`,
        comment: truncate(comment.text, { length: COMMENT_MAX_LENGTH }),
    }

    return {
        subject: fillTemplate(template.subject, values, toHeaderText),
        html: callToAction({
            header: fillTemplate(template.header, values),
            body: fillTemplate(template.body, values),
            buttonText: template.buttonText,
            buttonLink: escapeHtml(
                `${appUrl}/admin/event/${encodeURIComponent(project.id)}/moderation/`
            ),
        }),
        hideRecipientsInLogs: true,
    }
}
