import { useTranslation } from 'react-i18next'
import { Link } from 'wouter'
import { useAppSelector } from '../../../store'
import { OFButton } from '../../baseComponents/button/OFButton.tsx'
import { OFBlankState } from '../../baseComponents/layouts/OFBlankState.tsx'
import { RoutingMap } from '../../RoutingMap'
import { getSelectedProjectIdSelector } from '../core/projectSelectors'
import { getProjectPageUrl } from '../utils/redirectToProject'

export interface ModerationBlankStateProps {
    hasTalks: boolean
}

export const ModerationBlankState = ({
    hasTalks,
}: ModerationBlankStateProps) => {
    const { t } = useTranslation()
    const projectId = useAppSelector(getSelectedProjectIdSelector)

    if (!projectId) return null

    return (
        <OFBlankState
            title={t('moderation.blankTitle')}
            description={t(
                hasTalks
                    ? 'moderation.blankDescription'
                    : 'moderation.blankNoTalks'
            )}
        >
            {hasTalks ? (
                <OFButton href={`/${projectId}`} target="_blank">
                    {t('layout.seeEvent')}
                </OFButton>
            ) : (
                <OFButton
                    component={Link}
                    href={getProjectPageUrl(projectId, RoutingMap.talks)}
                >
                    {t('moderation.blankOpenTalks')}
                </OFButton>
            )}
        </OFBlankState>
    )
}
