import {
    useEffect,
    useState,
    type CSSProperties,
    type KeyboardEvent,
    type ChangeEvent,
} from 'react'
import { OFInput } from '../../../baseComponents/form/input/OFInput.tsx'
import DeleteIcon from '@mui/icons-material/Delete'
import DragIndicatorIcon from '@mui/icons-material/DragIndicator'
import IconButton from '@mui/material/IconButton'
import Grid from '@mui/material/Grid'
import { OFListItem } from '../../../baseComponents/layouts/OFListItem.tsx'
import Select, { type SelectChangeEvent } from '@mui/material/Select'
import MenuItem from '@mui/material/MenuItem'
import { useTranslation } from 'react-i18next'
import {
    VOTE_TYPE_BOOLEAN,
    VOTE_TYPE_SEPARATOR,
    VOTE_TYPE_TEXT,
    VOTE_TYPE_TITLE,
} from '../../../../core/contants'
import langMap from 'langmap'
import { InputLangAdornment } from './InputLangAdornment.tsx'
import { useSortable } from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import type { TFunction } from 'i18next'
import type {
    VoteItem as VoteItemModel,
    VoteItemType,
} from '../../../../core/models'

interface VoteType {
    type: VoteItemType
    name: string
}

interface VoteItemProps {
    id: string
    item: VoteItemModel
    languages: string[]
    onChange: (_newValue: string) => void
    onLanguagesChange: (_langTag: string, _value: string) => void
    onDelete: () => void
    onEnterPressed: () => void
    onTypeChange: (_type: VoteItemType) => void
    onFocus: () => void
    focusId?: string
    noBorderBottom?: boolean
}

const getTypes = (t: TFunction): VoteType[] => [
    {
        type: VOTE_TYPE_BOOLEAN,
        name: t('settingsVotingForm.typeBoolean'),
    },
    {
        type: VOTE_TYPE_TEXT,
        name: t('settingsVotingForm.typeText'),
    },
    {
        type: VOTE_TYPE_TITLE,
        name: t('settingsVotingForm.typeTitle'),
    },
    {
        type: VOTE_TYPE_SEPARATOR,
        name: t('settingsVotingForm.typeSeparator'),
    },
]

export const VoteItem = ({
    id,
    item,
    languages,
    onChange,
    onLanguagesChange,
    onDelete,
    onEnterPressed,
    onTypeChange,
    onFocus,
    focusId,
    noBorderBottom,
}: VoteItemProps) => {
    const { t } = useTranslation()
    const types = getTypes(t)
    const [focusedLangIndex, setFocusLangIndex] = useState<number>(-1)

    const {
        attributes,
        listeners,
        setNodeRef,
        transform,
        transition,
        isDragging,
    } = useSortable({ id })

    useEffect(() => {
        if (focusId !== item.id && focusedLangIndex >= 0) {
            setFocusLangIndex(-1)
        }
    }, [focusId, focusedLangIndex, item.id])

    const isSeparator = item.type === VOTE_TYPE_SEPARATOR

    const style: CSSProperties = {
        transform: CSS.Transform.toString(transform),
        transition,
        opacity: isDragging ? 0.5 : 1,
    }

    const handleInputKeyPress = (event: KeyboardEvent<HTMLInputElement>) => {
        if (event.key === 'Enter') {
            if (languages.length > 0) {
                setFocusLangIndex(0)
            } else {
                onEnterPressed()
            }
            event.preventDefault()
        }
    }

    const handleLangInputKeyPress = (
        event: KeyboardEvent<HTMLInputElement>
    ) => {
        if (event.key === 'Enter') {
            if (focusedLangIndex >= languages.length - 1) {
                setFocusLangIndex(-1)
                onEnterPressed()
            } else if (languages.length > 0) {
                setFocusLangIndex(focusedLangIndex + 1)
            } else {
                setFocusLangIndex(-1)
                onEnterPressed()
            }
            event.preventDefault()
        }
    }

    const handleInputChange = (event: ChangeEvent<HTMLInputElement>) => {
        onChange(event.target.value)
    }

    const handleLangInputChange = (
        langTag: string,
        event: ChangeEvent<HTMLInputElement>
    ) => {
        onLanguagesChange(langTag, event.target.value)
    }

    const handleTypeChange = (event: SelectChangeEvent<VoteItemType>) => {
        // The value is one of the MenuItem values below.
        const voteType = types.find((type) => type.type === event.target.value)
        if (voteType) {
            onTypeChange(voteType.type)
        }
    }

    const handleInputFocus = () => {
        onFocus()
        if (focusedLangIndex >= 0) {
            setFocusLangIndex(-1)
        }
    }

    const handleLangInputFocus = (index: number) => {
        onFocus()
        setFocusLangIndex(index)
    }

    const shouldFocusInput = (input: HTMLInputElement | null): boolean => {
        return Boolean(input && focusId === item.id && focusedLangIndex === -1)
    }

    const shouldFocusLangInput = (
        input: HTMLInputElement | null,
        index: number
    ): boolean => {
        return Boolean(
            input && focusId === item.id && focusedLangIndex === index
        )
    }

    return (
        <OFListItem
            ref={setNodeRef}
            style={{
                paddingLeft: 20,
                paddingRight: 20,
                ...style,
            }}
            noBorderBottom={noBorderBottom}
            data-testid="VoteItem"
            sx={{ transition: 'transform 200ms ease' }}
        >
            <Grid size={{ xs: 12, sm: 6 }} sx={{ paddingRight: '12px' }}>
                <OFInput
                    value={item.name}
                    inputRef={(input: HTMLInputElement | null) => {
                        if (shouldFocusInput(input)) input?.focus()
                    }}
                    disabled={isSeparator}
                    autoFocus={!item.name}
                    onChange={handleInputChange}
                    onFocus={handleInputFocus}
                    onKeyPress={handleInputKeyPress}
                />
                {!isSeparator &&
                    languages.map((langTag, index) => (
                        <OFInput
                            key={langTag}
                            value={item.languages?.[langTag] || ''}
                            inputRef={(input: HTMLInputElement | null) => {
                                if (shouldFocusLangInput(input, index))
                                    input?.focus()
                            }}
                            sx={{ marginTop: '8px' }}
                            disabled={isSeparator}
                            onChange={(event: ChangeEvent<HTMLInputElement>) =>
                                handleLangInputChange(langTag, event)
                            }
                            onFocus={() => handleLangInputFocus(index)}
                            onKeyPress={(
                                event: KeyboardEvent<HTMLInputElement>
                            ) => handleLangInputKeyPress(event)}
                            startAdornment={
                                <InputLangAdornment
                                    tooltipContent={`${
                                        langMap[langTag].nativeName
                                    } (${langTag}) - ${t(
                                        'settingsVotingForm.editLang'
                                    )}`}
                                >
                                    {' '}
                                    {langMap[langTag].nativeName}{' '}
                                </InputLangAdornment>
                            }
                        />
                    ))}
            </Grid>
            <Grid size={{ xs: 12, sm: 2 }}>
                <Select<VoteItemType>
                    id="vote-item-type"
                    value={item.type}
                    onChange={handleTypeChange}
                    input={<OFInput />}
                >
                    {types.map((type) => (
                        <MenuItem key={type.type} value={type.type}>
                            {type.name}
                        </MenuItem>
                    ))}
                </Select>
            </Grid>
            <Grid size={{ xs: 12, sm: 4 }} sx={{ textAlign: 'right' }}>
                <IconButton
                    aria-label="drag to reorder"
                    size="large"
                    sx={{
                        cursor: 'grab',
                        '&:active': {
                            cursor: 'grabbing',
                        },
                    }}
                    {...attributes}
                    {...listeners}
                >
                    <DragIndicatorIcon />
                </IconButton>

                <IconButton aria-label="delete" onClick={onDelete} size="large">
                    <DeleteIcon />
                </IconButton>
            </Grid>
        </OFListItem>
    )
}

VoteItem.displayName = 'VoteItem'
