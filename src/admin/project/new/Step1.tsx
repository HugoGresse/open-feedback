import { useState, type MouseEvent } from 'react'
import { NewProjectLayout } from './NewProjectLayout.tsx'
import { object, string } from 'yup'
import { Form, Formik } from 'formik'
import { OFFormControlInputFormiked } from '../../baseComponents/form/formControl/OFFormControlInputFormiked.tsx'
import { OFButton } from '../../baseComponents/button/OFButton.tsx'
import Box from '@mui/material/Box'
import { useTranslation } from 'react-i18next'
import Chip, { chipClasses } from '@mui/material/Chip'
import EditIcon from '@mui/icons-material/Edit'
import ErrorIcon from '@mui/icons-material/Error'
import { ProjectIdChange } from './Step1.projectIdChange.tsx'
import { doesProjectIdExistOrIsAllowed } from '../core/projectUtils'

export interface Step1Values {
    name: string
    id: string
}

export interface Step1Props {
    onCancel: () => void
    onSubmit: (projectName: string, projectId: string) => void
    initialValues: Step1Values
}

export const Step1 = ({ onCancel, onSubmit, initialValues }: Step1Props) => {
    const { t } = useTranslation()
    const [projectIdEditOpen, setProjectIdOpen] = useState(false)
    const [projectIdAnchor, setAnchorEl] = useState<HTMLElement | null>(null)
    const [idValueBeforeOpeningIdChange, setPrecedentIdValue] = useState(
        initialValues.id
    )

    const handleProjectIdClick = (event: MouseEvent<HTMLElement>) => {
        setProjectIdOpen(!projectIdEditOpen)
        setAnchorEl(projectIdAnchor ? null : event.currentTarget)
    }

    return (
        <NewProjectLayout
            stepTitle={t('newEvent.step1.title')}
            title={t('newEvent.step1.name')}
            onCancel={onCancel}
        >
            <Formik<Step1Values>
                validationSchema={object().shape({
                    name: string().required(t('newEvent.step1.nameRequired')),
                    id: string()
                        .lowercase()
                        .trim()
                        .min(3, t('newEvent.step1.eventIdTooShort'))
                        .matches(
                            /^[a-z0-9-]+$/,
                            t('newEvent.step1.eventIdNotValid')
                        )
                        .required(t('newEvent.step1.eventIdRequired'))
                        .test(
                            'alreadyExist',
                            t('newEvent.step1.eventIdExist'),
                            (value) => {
                                if (value) {
                                    return doesProjectIdExistOrIsAllowed(
                                        value
                                    ).then((exist) => !exist)
                                }
                                return Promise.resolve(false)
                            }
                        ),
                })}
                initialValues={initialValues}
                onSubmit={(values) =>
                    onSubmit(values.name.trim(), values.id.trim())
                }
            >
                {({ isSubmitting, values, setFieldValue, errors }) => (
                    <Form method="POST">
                        <OFFormControlInputFormiked
                            name={t('newEvent.step1.fieldName')}
                            fieldName="name"
                            type="text"
                            isSubmitting={isSubmitting}
                            autoFocus={true}
                        />

                        <Box
                            sx={{
                                position: 'relative',
                                marginTop: errors.name ? 1 : 3,
                            }}
                        >
                            <Chip
                                avatar={<EditIcon />}
                                label={values.id}
                                aria-label={`${t('newEvent.step1.eventIdName')}: ${values.id}`}
                                aria-haspopup="dialog"
                                onClick={(event) => handleProjectIdClick(event)}
                                variant="outlined"
                                disabled={values.name.length === 0}
                                // MUI v6+ draws the avatar in black, v5 in grey[700]
                                sx={{
                                    [`& .${chipClasses.avatar}`]: {
                                        color: 'grey.700',
                                    },
                                }}
                            />

                            {errors.id && (
                                <ErrorIcon
                                    titleAccess={errors.id}
                                    color="error"
                                    style={{
                                        top: 7,
                                        position: 'relative',
                                    }}
                                />
                            )}

                            <ProjectIdChange
                                anchorElement={projectIdAnchor}
                                disableSave={isSubmitting || Boolean(errors.id)}
                                onCancel={() => {
                                    setFieldValue(
                                        'id',
                                        idValueBeforeOpeningIdChange
                                    )
                                    setAnchorEl(null)
                                }}
                                onSave={() => {
                                    setPrecedentIdValue(values.id)
                                    setAnchorEl(null)
                                }}
                            />
                        </Box>

                        <Box sx={{ textAlign: 'right' }}>
                            <OFButton
                                disabled={isSubmitting}
                                type="submit"
                                style={{ type: 'big', marginTop: 64 }}
                            >
                                {t('newEvent.step1.submit')}
                            </OFButton>
                        </Box>
                    </Form>
                )}
            </Formik>
        </NewProjectLayout>
    )
}
