import { useState } from 'react'
import { array, bool, object, string } from 'yup'
import { Field, Form, Formik } from 'formik'
import { OFFormControl } from '../../../baseComponents/form/formControl/OFFormControl.tsx'
import { OFAutoComplete } from '../../../baseComponents/form/autoComplete/OFAutoComplete.tsx'
import { useTranslation } from 'react-i18next'
import { TranslatedTypography } from '../../../baseComponents/TranslatedTypography.tsx'
import LangMap from 'langmap'
import Grid from '@mui/material/Grid'
import { CircularProgress } from '@mui/material'
import { FormikAutoSave } from '../../../baseComponents/form/autoSave/FormikAutoSave.tsx'
import { AutoSaveNotice } from '../../../baseComponents/layouts/AutoSaveNotice.tsx'
import Box from '@mui/material/Box'
import { langMapArray } from '../../utils/convertLangMapArray'
import FormControlLabel from '@mui/material/FormControlLabel'
import { OFSwitch } from '../../../baseComponents/form/switch/OFSwitch.tsx'
import { PrivateCommentsSwitch } from './PrivateCommentsSwitch.tsx'
import { DonateToActivateDialog } from '../../../baseComponents/DonateToActivateDialog.tsx'
import type { LanguageMappingWithTag } from '../../utils/convertLangMapArray'

interface SettingsFormValues {
    languages: LanguageMappingWithTag[]
    disableSoloTalkRedirect: boolean
    hideVotesUntilUserVote: boolean
    liveUserVotes: boolean
    displayFullDates: boolean
}

/** What `onSave` receives: languages as tags, the redirect flag un-inverted. */
export interface SettingsFormSaveValues {
    languages: string[]
    disableSoloTalkRedirect: boolean
    hideVotesUntilUserVote: boolean
    liveUserVotes: boolean
    displayFullDates: boolean
}

export interface SettingsFormProps {
    onSave: (values: SettingsFormSaveValues) => Promise<unknown>
    initialLanguages: string[]
    disableSoloTalkRedirect?: boolean
    hideVotesUntilUserVote?: boolean
    displayTitle?: boolean
    liveUserVotes?: boolean
    isOrganizationSettings?: boolean
    displayFullDates?: boolean
    privateComments?: boolean
    /** Without it, the setting is not shown. */
    onPrivateCommentsChange?: (isPrivate: boolean) => Promise<unknown>
}

export const SettingsForm = ({
    onSave,
    initialLanguages,
    disableSoloTalkRedirect,
    hideVotesUntilUserVote = false,
    displayTitle = true,
    liveUserVotes = false,
    isOrganizationSettings = false,
    displayFullDates = false,
    privateComments = false,
    onPrivateCommentsChange,
}: SettingsFormProps) => {
    const { t } = useTranslation()
    const [donationDialogOpen, setDonationDialogOpen] = useState(false)

    return (
        <>
            <Formik<SettingsFormValues>
                // Saved by FormikAutoSave, there is no submit.
                onSubmit={() => {}}
                validationSchema={object().shape({
                    languages: array().of(string()),
                    disableSoloTalkRedirect: bool(),
                    hideVotesUntilUserVote: bool(),
                    liveUserVotes: bool(),
                    displayFullDates: bool(),
                })}
                initialValues={{
                    languages: initialLanguages.map((tag) => ({
                        ...LangMap[tag],
                        tag,
                    })),
                    disableSoloTalkRedirect: !disableSoloTalkRedirect,
                    hideVotesUntilUserVote: hideVotesUntilUserVote,
                    liveUserVotes: liveUserVotes,
                    displayFullDates: displayFullDates,
                }}
            >
                {({ values }) => (
                    <Form method="POST">
                        {displayTitle && (
                            <TranslatedTypography
                                i18nKey="settingsSetup.settings"
                                variant="h5"
                                component="h2"
                            />
                        )}
                        <Grid container spacing={4}>
                            <Grid size={{ xs: 12, sm: 6 }}>
                                <OFFormControl
                                    name={t('settingsSetup.languages')}
                                    fieldName="languages"
                                    type="text"
                                >
                                    <Field
                                        name="languages"
                                        value={values.languages}
                                        dataArray={langMapArray}
                                        keysToDisplay={[
                                            'nativeName',
                                            'englishName',
                                            'tag',
                                        ]}
                                        multiple={true}
                                        component={OFAutoComplete}
                                    />
                                </OFFormControl>
                                <OFFormControl fieldName="displayFullDates">
                                    <FormControlLabel
                                        label={t(
                                            'settingsSetup.displayFullDates'
                                        )}
                                        labelPlacement="start"
                                        control={
                                            <Field
                                                name="displayFullDates"
                                                component={OFSwitch}
                                            />
                                        }
                                    />
                                </OFFormControl>
                            </Grid>
                            <Grid size={{ xs: 12, sm: 6 }}>
                                <OFFormControl fieldName="disableSoloTalkRedirect">
                                    <FormControlLabel
                                        label={t(
                                            'settingsSetup.disableSoloTalkRedirect'
                                        )}
                                        labelPlacement="start"
                                        control={
                                            <Field
                                                name="disableSoloTalkRedirect"
                                                component={OFSwitch}
                                            />
                                        }
                                    />
                                </OFFormControl>
                                <OFFormControl fieldName="hideVotesUntilUserVote">
                                    <FormControlLabel
                                        label={t(
                                            'settingsSetup.hideVotesUntilUserVote'
                                        )}
                                        labelPlacement="start"
                                        control={
                                            <Field
                                                name="hideVotesUntilUserVote"
                                                component={OFSwitch}
                                            />
                                        }
                                    />
                                </OFFormControl>
                                {onPrivateCommentsChange && (
                                    <PrivateCommentsSwitch
                                        isPrivate={privateComments}
                                        onChange={onPrivateCommentsChange}
                                    />
                                )}
                                {!isOrganizationSettings && (
                                    <OFFormControl fieldName="liveUserVotes">
                                        <FormControlLabel
                                            label={t(
                                                'settingsSetup.liveUserVotes'
                                            )}
                                            labelPlacement="start"
                                            control={
                                                <Field
                                                    name="liveUserVotes"
                                                    component={OFSwitch}
                                                    onClick={() => {
                                                        if (
                                                            !values.liveUserVotes
                                                        ) {
                                                            setDonationDialogOpen(
                                                                true
                                                            )
                                                        }
                                                    }}
                                                />
                                            }
                                        />
                                    </OFFormControl>
                                )}
                            </Grid>
                        </Grid>

                        <FormikAutoSave
                            onSave={(values: SettingsFormValues) => {
                                const languages = values.languages.map(
                                    (value) => value.tag
                                )
                                return onSave({
                                    ...values,
                                    languages,
                                    disableSoloTalkRedirect:
                                        !values.disableSoloTalkRedirect,
                                    hideVotesUntilUserVote:
                                        values.hideVotesUntilUserVote,
                                    liveUserVotes: values.liveUserVotes,
                                })
                            }}
                            render={({
                                isSaving,
                                lastSavedDate,
                                saveError,
                            }) => (
                                <div>
                                    {isSaving ? (
                                        <Box sx={{ textAlign: 'right' }}>
                                            {' '}
                                            <CircularProgress />{' '}
                                        </Box>
                                    ) : saveError ? (
                                        `Error: ${saveError}`
                                    ) : lastSavedDate ? (
                                        <AutoSaveNotice
                                            saveDate={lastSavedDate}
                                        />
                                    ) : (
                                        ''
                                    )}
                                </div>
                            )}
                        />
                    </Form>
                )}
            </Formik>
            {donationDialogOpen && (
                <DonateToActivateDialog
                    isDialogOpen={donationDialogOpen}
                    onClose={() => setDonationDialogOpen(false)}
                />
            )}
        </>
    )
}
