import type { ReactNode } from 'react'
import type { DropzoneState } from 'react-dropzone'
import Typography from '@mui/material/Typography'
import { TranslatedTypography } from '../../../TranslatedTypography.tsx'
import { OFButton } from '../../../button/OFButton.tsx'
import { styled } from '@mui/material/styles'
import { HEX_COLORS } from '../../../../../constants/colors'
import { useTranslation } from 'react-i18next'
import { OFFormControlInputFormiked } from '../../../form/formControl/OFFormControlInputFormiked.tsx'

const DropZone = styled('div', {
    shouldForwardProp: (prop) => prop !== 'isDragActive',
})<{ isDragActive: boolean }>(({ isDragActive }) => ({
    border: `2px dashed ${
        isDragActive ? HEX_COLORS.ADMIN_PRIMARY : HEX_COLORS.LIGHT_GRAY
    }`,
    background: 'rgba(0,0,0,0.04)',
    color: HEX_COLORS.GRAY,
    transition: 'all 300ms',
    borderRadius: 6,
    textAlign: 'center',
    padding: 16,
    marginTop: 16,
    marginBottom: 16,
}))

const UploadButton = styled(OFButton)({
    marginTop: 16,
})

const Or = styled('div')({
    borderTop: '1px solid #DDD',
    lineHeight: 0,
    marginTop: 32,
    textAlign: 'center',
    '& span': {
        backgroundColor: 'white',
        color: HEX_COLORS.GRAY,
        padding: 4,
    },
})

const Preview = styled('div')({
    borderRadius: 4,
    border: '4px solid #EEE',
    textAlign: 'center',
    textTransform: 'uppercase',
    marginTop: 16,
    width: 'fit-content',
    '& img': {
        maxWidth: '100%',
        display: 'block',
    },
})

const Checkerboard = styled('div')({
    backgroundImage:
        'linear-gradient(45deg, #BBB 25%, transparent 25%), linear-gradient(-45deg, #BBB 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #BBB 75%), linear-gradient(-45deg, transparent 75%, #BBB 75%)',
    backgroundSize: '20px 20px',
    backgroundPosition: '0 0, 0 10px, 10px -10px, -10px 0px',
})

const SaveButton = styled(OFButton)({
    marginTop: 32,
})

// A file picked by the user, with its object URL used for preview
export interface SidePanelUpload {
    file: File
    preview: string
}

export interface SidePanelUploadFormProps {
    fieldName: string
    fieldValue?: string
    helpText?: ReactNode
    isDragActive: boolean
    onInputClick: () => void
    getInputProps: DropzoneState['getInputProps']
    file: SidePanelUpload | null
    onSaveClick: () => void
    uploading: boolean
}

export const SidePanelUploadForm = ({
    fieldName,
    fieldValue,
    helpText,
    isDragActive,
    onInputClick,
    getInputProps,
    file,
    onSaveClick,
    uploading,
}: SidePanelUploadFormProps) => {
    const { t } = useTranslation()

    const previewImage = (file && file.preview) || fieldValue

    return (
        <>
            <Typography>{helpText}</Typography>

            <DropZone isDragActive={isDragActive} onClick={onInputClick}>
                <input {...getInputProps()} />
                {isDragActive ? (
                    <div>
                        <TranslatedTypography
                            i18nKey={'common.dropzone.image.confirm'}
                        />
                    </div>
                ) : (
                    <TranslatedTypography
                        i18nKey={'common.dropzone.image.indication'}
                    />
                )}

                {!isDragActive && (
                    <UploadButton
                        style={{
                            customBg: '#FFFFFF',
                            customText: HEX_COLORS.GRAY,
                        }}
                    >
                        {t('common.dropzone.image.button')}
                    </UploadButton>
                )}
            </DropZone>

            <Or>
                <span>{t('common.or')}</span>
            </Or>

            <OFFormControlInputFormiked
                name={t('baseComponents.imageUrl')}
                fieldName={fieldName}
                type="text"
                isSubmitting={!!file}
            />

            {previewImage && (
                <Preview>
                    <TranslatedTypography i18nKey="common.preview" />
                    <Checkerboard>
                        <img src={previewImage} alt="" />
                    </Checkerboard>
                </Preview>
            )}

            <SaveButton
                id="uploadImage"
                onClick={onSaveClick}
                disabled={uploading}
                loading={uploading}
            >
                {t('baseComponents.uploadImage')}
            </SaveButton>
        </>
    )
}
