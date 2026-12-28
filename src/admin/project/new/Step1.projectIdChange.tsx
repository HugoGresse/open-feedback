import { useId } from 'react'
import Popover from '@mui/material/Popover'
import CardContent from '@mui/material/CardContent'
import { TranslatedTypography } from '../../baseComponents/TranslatedTypography.tsx'
import { OFFormControlInputFormiked } from '../../baseComponents/form/formControl/OFFormControlInputFormiked.tsx'
import Box from '@mui/material/Box'
import { OFButton } from '../../baseComponents/button/OFButton.tsx'
import { useTranslation } from 'react-i18next'
import { HEX_COLORS } from '../../../constants/colors'

export interface ProjectIdChangeProps {
    anchorElement: HTMLElement | null
    disableSave: boolean
    onSave: () => void
    onCancel: () => void
}

export const ProjectIdChange = ({
    anchorElement,
    disableSave,
    onSave,
    onCancel,
}: ProjectIdChangeProps) => {
    const { t } = useTranslation()
    const titleId = useId()

    return (
        <Popover
            anchorEl={anchorElement}
            open={Boolean(anchorElement)}
            onClose={onCancel}
            anchorOrigin={{ vertical: 'bottom', horizontal: 'left' }}
            slotProps={{
                paper: {
                    role: 'dialog',
                    'aria-modal': true,
                    'aria-labelledby': titleId,
                    sx: { paddingY: 1 },
                },
            }}
        >
            <CardContent sx={{ maxWidth: 400 }}>
                <TranslatedTypography
                    id={titleId}
                    variant="h6"
                    component="h3"
                    i18nKey="newEvent.step1.eventIdName"
                >
                    Event ID
                </TranslatedTypography>
                <TranslatedTypography i18nKey="newEvent.step1.eventIdDescription">
                    desc
                </TranslatedTypography>

                <OFFormControlInputFormiked
                    name={t('newEvent.step1.eventIdName')}
                    fieldName="id"
                    type="text"
                    autoFocus={true}
                    displayErrorMessageDirectly={true}
                />

                <Box
                    sx={{
                        marginTop: 3,
                        display: 'flex',
                        justifyContent: 'flex-end',
                    }}
                >
                    <OFButton
                        onClick={onCancel}
                        style={{ design: 'text', marginRight: 20 }}
                    >
                        {t('common.cancel')}
                    </OFButton>
                    <OFButton
                        disabled={disableSave}
                        onClick={onSave}
                        style={{ customBg: HEX_COLORS.DANGER }}
                    >
                        {t('common.save')}
                    </OFButton>
                </Box>
            </CardContent>
        </Popover>
    )
}
