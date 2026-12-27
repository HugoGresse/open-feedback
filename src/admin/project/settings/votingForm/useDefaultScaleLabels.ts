import { useCallback } from 'react'
import { useTranslation } from 'react-i18next'
import type { GetDefaultLabels } from './scaleSettings'

export const useDefaultScaleLabels = (): GetDefaultLabels => {
    const { i18n } = useTranslation()
    return useCallback(
        (best, stepCount, language) => {
            // i18next writes in English what is not translated
            const isTranslated =
                language === undefined ||
                i18n.hasResourceBundle(language.split('-')[0], 'translations')
            if (!isTranslated) {
                return undefined
            }
            const t = i18n.getFixedT(language ?? i18n.language)
            return Array.from({ length: stepCount }, (_, index) =>
                t(`defaultScale.${best}.${stepCount}.${index + 1}`)
            )
        },
        [i18n]
    )
}
