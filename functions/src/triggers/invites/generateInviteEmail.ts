import { escape as escapeHtml } from 'lodash'
import translation from '../../i18n/langs.json'
import type { EmailData } from '../../email/send'
import { fillTemplate, toHeaderText } from '../../email/fillTemplate'
import callToAction from '../../email/templates/callToAction'
import type { AppEnv } from '../../types/AppEnv'
import { InvitationType } from '../../types/InvitationType'
import type { EmailInvite } from '../../types/EmailInvite'

const AVAILABLE_LANG = ['en', 'fr']
type Lang = 'en' | 'fr'

export const generateInviteEmail = (
    emailInvite: EmailInvite,
    lang: Lang,
    appEnv: AppEnv,
    inviteId: string
): EmailData => {
    const selectedLang: Lang = AVAILABLE_LANG.includes(lang) ? lang : 'en'
    const { email } = translation[selectedLang]
    const baseData = email.invites[emailInvite.type]
    const values = templateValues(emailInvite, email.unknownInviter)

    const subject = fillTemplate(baseData.subject, values, toHeaderText)
    const header = fillTemplate(baseData.header, values)
    const body = fillTemplate(baseData.body, values)
    const buttonText = fillTemplate(baseData.buttonText, values)
    // The invite id is the Firestore doc id, which the client may choose
    const buttonLink = escapeHtml(
        `${appEnv.url}/admin/?inviteId=${encodeURIComponent(inviteId)}`
    )

    return {
        to: [emailInvite.destinationUserInfo],
        subject,
        html: callToAction({
            header,
            body,
            actionName: 'Accept invitation',
            buttonText,
            buttonLink,
        }),
    }
}

const templateValues = (
    data: EmailInvite,
    unknownInviter: string
): Record<string, string> => ({
    // Users signed in by phone have no display name
    originUserName: data.originUserName || unknownInviter,
    destinationUserInfo: data.destinationUserInfo,
    ...(data.type === InvitationType.ProjectInvitationType
        ? { projectName: data.projectName }
        : { organizationName: data.organizationName }),
})
