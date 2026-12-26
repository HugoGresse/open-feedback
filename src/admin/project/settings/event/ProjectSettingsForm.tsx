import { useState } from 'react'
import { object, string, boolean } from 'yup'
import { Typography } from '@mui/material'
import { Field, Form, Formik, type FormikErrors } from 'formik'
import { OFFormControl } from '../../../baseComponents/form/formControl/OFFormControl.tsx'
import Grid from '@mui/material/Grid'
import { OFButton } from '../../../baseComponents/button/OFButton.tsx'
import { useAppDispatch } from '../../../../store'
import type { AdminProject } from '../../core/projectActionTypes'
import { ChipColorsEditor } from './ChipColorsEditor.tsx'
import { ChipColorsPreview } from './ChipColorsPreview.tsx'
import { OFFormControlInputFormiked } from '../../../baseComponents/form/formControl/OFFormControlInputFormiked.tsx'
import FormControlLabel, {
    formControlLabelClasses,
} from '@mui/material/FormControlLabel'
import { OFSwitch } from '../../../baseComponents/form/switch/OFSwitch.tsx'
import { useTranslation } from 'react-i18next'
import { TranslatedTypography } from '../../../baseComponents/TranslatedTypography.tsx'
import { DateTime } from 'luxon'
import { SidePanelUploadLayout } from '../../../baseComponents/layouts/sidepanel/upload/SidePanelUploadLayout.tsx'
import { editProject } from '../../core/actions/editProject'
import { RestrictVoteRangeFields } from './RestrictVoteRangeFields.tsx'
import { SaveShortcut } from '../../../baseComponents/form/saveShortcut/SaveShortcut'

interface ProjectSettingsFormValues {
    name: string
    scheduleLink: string
    logoUrl: string
    faviconUrl: string
    chipColors: string[] | undefined
    restrictVoteRange: boolean
    voteStartTime: DateTime
    voteEndTime: DateTime
    hideEventName: boolean
}

interface ProjectSettingsFormProps {
    project: AdminProject
}

export const ProjectSettingsForm = ({ project }: ProjectSettingsFormProps) => {
    const dispatch = useAppDispatch()
    const { t } = useTranslation()
    const [errorOnSubmit, setErrorSubmit] = useState(false)

    // DateTime.fromISO of a missing date is an invalid (but truthy) DateTime.
    const initialValues: ProjectSettingsFormValues = {
        name: project.name,
        scheduleLink: project.scheduleLink || '',
        logoUrl: project.logoSmall || '',
        faviconUrl: project.favicon || '',
        chipColors: project.chipColors,
        restrictVoteRange: !!project.voteStartTime,
        voteStartTime:
            DateTime.fromISO(project.voteStartTime ?? '') || DateTime.local(),
        voteEndTime:
            DateTime.fromISO(project.voteEndTime ?? '') || DateTime.local(),
        hideEventName: project.hideEventName || false,
    }

    return (
        <Formik
            validationSchema={object().shape({
                name: string().required(t('settingsEvent.fieldNameRequired')),
                scheduleLink: string().url(
                    t('settingsEvent.fieldScheduleNotValid')
                ),
                logoUrl: string().required(
                    t('settingsEvent.fieldLogoUrlRequired')
                ),
                faviconUrl: string().required(
                    t('settingsEvent.fieldFaviconUrlRequired')
                ),
                restrictVoteRange: boolean(),
                voteStartTime: string(),
                voteEndTime: string(),
                hideEventName: boolean().required(),
            })}
            initialValues={initialValues}
            onSubmit={(values) =>
                dispatch(
                    editProject({
                        chipColors: values.chipColors,
                        favicon: values.faviconUrl,
                        logoSmall: values.logoUrl,
                        name: values.name,
                        scheduleLink: values.scheduleLink,
                        restrictVoteRange: values.restrictVoteRange,
                        // Round-trip through the DateTime string (ISO), as
                        // fromISO() stringified it before typing.
                        voteStartTime: DateTime.fromISO(
                            String(values.voteStartTime)
                        ).toISO(),
                        voteEndTime: DateTime.fromISO(
                            String(values.voteEndTime)
                        ).toISO(),
                        hideEventName: values.hideEventName,
                    })
                )
            }
        >
            {({ isSubmitting, values, errors }) => (
                <Form method="POST">
                    <Grid container spacing={2}>
                        <Grid size={{ xs: 12, sm: 6 }}>
                            <Typography variant="h5" component="h2">
                                {t('settingsEvent.eventTitle')}
                            </Typography>
                            <OFFormControlInputFormiked
                                name={t('settingsEvent.fieldName')}
                                fieldName="name"
                                type="text"
                                isSubmitting={isSubmitting}
                            />
                            <OFFormControl
                                fieldName="hideEventName"
                                noTopMargin
                            >
                                <FormControlLabel
                                    label={t('settingsEvent.hideEventName')}
                                    sx={(theme) => ({
                                        [`& .${formControlLabelClasses.label}`]:
                                            {
                                                fontSize: `${theme.typography.fontSize * 0.9}px`,
                                            },
                                    })}
                                    control={
                                        <Field
                                            name="hideEventName"
                                            component={OFSwitch}
                                        />
                                    }
                                />
                            </OFFormControl>

                            <OFFormControlInputFormiked
                                name={t('settingsEvent.fieldSchedule')}
                                fieldName="scheduleLink"
                                type="text"
                                isSubmitting={isSubmitting}
                            />

                            <OFFormControl fieldName="restrictVoteRange">
                                <FormControlLabel
                                    label={t('settingsEvent.fieldVoteRange')}
                                    control={
                                        <Field
                                            name="restrictVoteRange"
                                            component={OFSwitch}
                                        />
                                    }
                                />
                            </OFFormControl>

                            <RestrictVoteRangeFields
                                isOpen={!!values.restrictVoteRange}
                            />
                        </Grid>
                        <Grid size={{ xs: 12, sm: 6 }}>
                            <Typography variant="h5" component="h2">
                                {t('settingsEvent.themeTitle')}
                            </Typography>

                            <Grid container spacing={2}>
                                <Grid size={6}>
                                    <SidePanelUploadLayout
                                        name={t('settingsEvent.fieldLogoUrl')}
                                        fieldName="logoUrl"
                                        isSubmitting={isSubmitting}
                                        title={t('settingsEvent.fieldLogoUrl')}
                                        helpText={t('baseComponents.imageHelp')}
                                    />
                                </Grid>
                                <Grid size={6}>
                                    <SidePanelUploadLayout
                                        name={t(
                                            'settingsEvent.fieldFaviconUrl'
                                        )}
                                        fieldName="faviconUrl"
                                        isSubmitting={isSubmitting}
                                        title={t(
                                            'settingsEvent.fieldFaviconUrl'
                                        )}
                                        helpText={t('baseComponents.imageHelp')}
                                        finalImageWidthHeight={200}
                                    />
                                </Grid>
                            </Grid>

                            <OFFormControl
                                name={t('settingsEvent.fieldChipColors')}
                                fieldName="chipColors"
                            >
                                <Field
                                    name="chipColors"
                                    component={ChipColorsEditor}
                                />
                            </OFFormControl>
                            <ChipColorsPreview chipColors={values.chipColors} />
                        </Grid>

                        <Grid size={12} sx={{ textAlign: 'right' }}>
                            <OFButton
                                disabled={isSubmitting}
                                type="submit"
                                onClick={() => {
                                    if (errorArrayContainError(errors)) {
                                        setErrorSubmit(true)
                                    } else {
                                        setErrorSubmit(false)
                                    }
                                }}
                            >
                                {t('settingsEvent.save')}
                            </OFButton>

                            {errorOnSubmit &&
                                errorArrayContainError(errors) && (
                                    <TranslatedTypography i18nKey="settingsEvent.error">
                                        errorMsg{' '}
                                    </TranslatedTypography>
                                )}
                        </Grid>
                    </Grid>

                    <SaveShortcut />
                </Form>
            )}
        </Formik>
    )
}

const errorArrayContainError = (
    errorArray: FormikErrors<ProjectSettingsFormValues>
) => Object.values(errorArray).filter((el) => !!el).length > 0
