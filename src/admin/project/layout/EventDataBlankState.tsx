import { useTranslation } from 'react-i18next'
import { Link } from 'wouter'
import { projectApi } from '../../../core/setupType/projectApi'
import { useAppSelector } from '../../../store'
import { OFButton } from '../../baseComponents/button/OFButton.tsx'
import { OFBlankState } from '../../baseComponents/layouts/OFBlankState.tsx'
import { RoutingMap } from '../../RoutingMap'
import { getSelectedProjectSelector } from '../core/projectSelectors'
import { getProjectPageUrl } from '../utils/redirectToProject'

export interface EventDataBlankStateProps {
    title: string
    description: string
    createText: string
    onCreate: () => void
    /** Offers to import a JSON file too. */
    onImport?: () => void
}

/**
 * An event without talks or speakers: offers to create one, or tells where
 * the data comes from when it cannot be edited here.
 */
export const EventDataBlankState = ({
    title,
    description,
    createText,
    onCreate,
    onImport,
}: EventDataBlankStateProps) => {
    const { t } = useTranslation()
    const project = useAppSelector(getSelectedProjectSelector)

    if (project && projectApi.isReadOnly()) {
        return (
            <OFBlankState
                title={title}
                description={t(`blankState.readOnly.${project.setupType}`)}
            >
                <OFButton
                    component={Link}
                    href={getProjectPageUrl(
                        project.id,
                        RoutingMap.settingSetup
                    )}
                >
                    {t('blankState.openSetup')}
                </OFButton>
            </OFBlankState>
        )
    }

    return (
        <OFBlankState title={title} description={description}>
            <OFButton onClick={onCreate}>{createText}</OFButton>
            {onImport && (
                <OFButton
                    style={{ design: 'text', marginLeft: 8 }}
                    onClick={onImport}
                >
                    {t('settingsSetup.eventImport.title')}
                </OFButton>
            )}
        </OFBlankState>
    )
}
