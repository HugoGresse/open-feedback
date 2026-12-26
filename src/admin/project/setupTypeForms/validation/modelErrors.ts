import type { ValidationResult } from '../../../../core/setupType/validation'
import { sprintf } from '../../../../utils/stringUtils'
import { type ValidatedSetupType, validationText } from './validationString.tsx'

const TALK_CHECKS = [
    'idValid',
    'titleValid',
    'startEndTimeValid',
    'trackTitleValid',
    'speakersValid',
    'tagsValid',
] as const
const SPEAKER_CHECKS = ['idValid', 'nameValid', 'photoUrlValid'] as const

/** What does not match the talks & speakers model, one message per problem. */
export const getModelErrors = (
    { talksObjectFound, speakersObjectFound, talk, speaker }: ValidationResult,
    setupType: ValidatedSetupType
): string[] => {
    const text = validationText.model[setupType]

    if (!talksObjectFound || !speakersObjectFound) {
        const missing = [
            !talksObjectFound && 'talks',
            !speakersObjectFound && 'speakers',
        ].filter(Boolean)
        return [sprintf(text.speakersOrTalksObjectFound, missing.join(' and '))]
    }

    return [
        ...TALK_CHECKS.filter((check) => !talk[check]).map(
            (check) => text.talk[check]
        ),
        ...SPEAKER_CHECKS.filter((check) => !speaker[check]).map(
            (check) => text.speaker[check]
        ),
    ]
}
