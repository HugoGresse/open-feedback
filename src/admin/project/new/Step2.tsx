import { NewProjectLayout } from './NewProjectLayout.tsx'
import { object, string } from 'yup'
import { Field, Form, Formik } from 'formik'
import { OFButton } from '../../baseComponents/button/OFButton.tsx'
import { RadioButtonGroup } from '../../baseComponents/form/radioButton/RadioButtonGroup.tsx'
import { OFRadioButton } from '../../baseComponents/form/radioButton/OFRadioButton.tsx'
import {
    PROJECT_TYPE_HOVERBOARDV2,
    PROJECT_TYPE_JSONIMPORT,
    PROJECT_TYPE_JSONURL,
    PROJECT_TYPE_OPENFEEDBACK,
} from '../../../core/setupType/projectApi'
import Box from '@mui/material/Box'
import { useTranslation } from 'react-i18next'
import { TranslatedTypography } from '../../baseComponents/TranslatedTypography.tsx'
import { OFFormControl } from '../../baseComponents/form/formControl/OFFormControl.tsx'
import FormControlLabel from '@mui/material/FormControlLabel'
import { OFSwitch } from '../../baseComponents/form/switch/OFSwitch.tsx'
import type { WizardSetupType } from '../../../core/models'

export interface Step2Values {
    projectType: WizardSetupType
    useOrganizationSettings: boolean
}

export interface Step2Props {
    onCancel: () => void
    onBack: () => void
    onSubmit: (
        projectType: WizardSetupType,
        useOrganizationSettings: boolean
    ) => Promise<unknown> | void
    initialValues: Step2Values
    displayOrganizationSettings: boolean
}

export const Step2 = ({
    onCancel,
    onBack,
    onSubmit,
    initialValues,
    displayOrganizationSettings,
}: Step2Props) => {
    const { t } = useTranslation()

    const isLastStep = (projectType: WizardSetupType) =>
        projectType === PROJECT_TYPE_OPENFEEDBACK

    return (
        <Formik<Step2Values>
            validationSchema={object().shape({
                projectType: string().required(
                    t('newEvent.step2.projectTypeRequired')
                ),
            })}
            initialValues={initialValues}
            onSubmit={(values) =>
                onSubmit(values.projectType, values.useOrganizationSettings)
            }
        >
            {({ isSubmitting, values }) => (
                <NewProjectLayout
                    stepTitle={t(
                        isLastStep(values.projectType)
                            ? 'newEvent.step2.stepTitleDone'
                            : 'newEvent.step2.stepTitle'
                    )}
                    title={t('newEvent.step2.title')}
                    onCancel={onCancel}
                >
                    <Form method="POST">
                        <RadioButtonGroup
                            fieldName="projectType"
                            label={t('newEvent.step2.title')}
                        >
                            <Field
                                component={OFRadioButton}
                                name="projectType"
                                id={PROJECT_TYPE_OPENFEEDBACK}
                                label={
                                    <div>
                                        <TranslatedTypography
                                            i18nKey="newEvent.step2.projectTypeOpenfeedback"
                                            component="p"
                                            variant="h6"
                                        >
                                            title
                                        </TranslatedTypography>
                                        <TranslatedTypography
                                            i18nKey="newEvent.step2.projectTypeOpenfeedbackDetail"
                                            component="p"
                                            variant="subtitle1"
                                        >
                                            detail
                                        </TranslatedTypography>
                                    </div>
                                }
                            />
                            <Field
                                component={OFRadioButton}
                                name="projectType"
                                id={PROJECT_TYPE_HOVERBOARDV2}
                                label={
                                    <div>
                                        <TranslatedTypography
                                            i18nKey="newEvent.step2.projectTypeHoverboard"
                                            component="p"
                                            variant="h6"
                                        >
                                            title
                                        </TranslatedTypography>
                                        <TranslatedTypography
                                            i18nKey="newEvent.step2.projectTypeHoverboardDetail"
                                            component="p"
                                            variant="subtitle1"
                                        >
                                            detail
                                        </TranslatedTypography>
                                    </div>
                                }
                            />

                            <Field
                                component={OFRadioButton}
                                name="projectType"
                                id={PROJECT_TYPE_JSONURL}
                                label={
                                    <div>
                                        <TranslatedTypography
                                            i18nKey="newEvent.step2.projectTypeJsonurl"
                                            component="p"
                                            variant="h6"
                                        >
                                            title
                                        </TranslatedTypography>
                                        <TranslatedTypography
                                            i18nKey="newEvent.step2.projectTypeJsonurlDetail"
                                            component="p"
                                            variant="subtitle1"
                                        >
                                            detail
                                        </TranslatedTypography>
                                    </div>
                                }
                            />

                            <Field
                                component={OFRadioButton}
                                name="projectType"
                                id={PROJECT_TYPE_JSONIMPORT}
                                label={
                                    <div>
                                        <TranslatedTypography
                                            i18nKey="newEvent.step2.projectTypeJsonimport"
                                            component="p"
                                            variant="h6"
                                        >
                                            title
                                        </TranslatedTypography>
                                        <TranslatedTypography
                                            i18nKey="newEvent.step2.projectTypeJsonimportDetail"
                                            component="p"
                                            variant="subtitle1"
                                        >
                                            detail
                                        </TranslatedTypography>
                                    </div>
                                }
                            />
                        </RadioButtonGroup>

                        {displayOrganizationSettings && (
                            <OFFormControl fieldName="useOrganizationSettings">
                                <FormControlLabel
                                    label={t(
                                        'newEvent.step2.useOrganizationData'
                                    )}
                                    control={
                                        <Field
                                            name="useOrganizationSettings"
                                            component={OFSwitch}
                                        />
                                    }
                                />
                            </OFFormControl>
                        )}

                        <Box
                            sx={{
                                justifyContent: 'space-between',
                                display: 'flex',
                            }}
                        >
                            <OFButton
                                disabled={isSubmitting}
                                onClick={() => onBack()}
                                style={{
                                    type: 'big',
                                    design: 'text',
                                    marginTop: 64,
                                }}
                            >
                                {t('newEvent.step2.back')}
                            </OFButton>

                            <OFButton
                                disabled={isSubmitting}
                                type="submit"
                                style={{ type: 'big', marginTop: 64 }}
                            >
                                {isLastStep(values.projectType)
                                    ? t('newEvent.step2.create')
                                    : t('newEvent.step2.continue')}
                            </OFButton>
                        </Box>
                    </Form>
                </NewProjectLayout>
            )}
        </Formik>
    )
}
