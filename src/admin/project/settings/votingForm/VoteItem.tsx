import {
    useRef,
    type ChangeEvent,
    type CSSProperties,
    type KeyboardEvent,
    type Ref,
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
    VOTE_TYPE_SCALE,
    VOTE_TYPE_SEPARATOR,
    VOTE_TYPE_TEXT,
    VOTE_TYPE_TITLE,
} from '../../../../core/contants'
import langMap from 'langmap'
import { flushSync } from 'react-dom'
import { InputLangAdornment } from './InputLangAdornment.tsx'
import { ScaleEditor } from './ScaleEditor.tsx'
import { useSortable } from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import type { TFunction } from 'i18next'
import type { ScaleSettings } from '../../../../../functions/src/helpers/scaleVotes'
import { prepareFocusAfterRemoval } from '../../../utils/focusAfterRemoval'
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
    /** The scale of the item as it was saved, if it was one. */
    savedScale?: ScaleSettings
    languages: string[]
    /** Hex colors without `#`, for the preview of a scale. */
    chipColors?: string[]
    onChange: (_newValue: string) => void
    onLanguagesChange: (_langTag: string, _value: string) => void
    onDelete: () => void
    onEnterPressed: () => void
    onTypeChange: (_type: VoteItemType) => void
    onScaleChange: (_scale: ScaleSettings) => void
    /** The input of the item's name, not the ones of its translations. */
    inputRef?: Ref<HTMLInputElement>
    /** Gives the focus to the item's name when the item is mounted. */
    autoFocus?: boolean
    noBorderBottom?: boolean
}

const getTypes = (t: TFunction): VoteType[] => [
    {
        type: VOTE_TYPE_BOOLEAN,
        name: t('settingsVotingForm.typeBoolean'),
    },
    {
        type: VOTE_TYPE_SCALE,
        name: t('settingsVotingForm.typeScale'),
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

/** The name of its type for an item without a name, such as a separator. */
export const getVoteItemName = (
    { name, type }: Pick<VoteItemModel, 'name' | 'type'>,
    t: TFunction
) => name || getTypes(t).find((voteType) => voteType.type === type)?.name

export const VoteItem = ({
    id,
    item,
    savedScale,
    languages,
    chipColors,
    onChange,
    onLanguagesChange,
    onDelete,
    onEnterPressed,
    onTypeChange,
    onScaleChange,
    inputRef,
    autoFocus,
    noBorderBottom,
}: VoteItemProps) => {
    const { t } = useTranslation()
    const types = getTypes(t)
    const langInputs = useRef<(HTMLInputElement | null)[]>([])
    const firstLabelInput = useRef<HTMLInputElement>(null)

    const {
        attributes,
        listeners,
        setNodeRef,
        transform,
        transition,
        isDragging,
    } = useSortable({
        id,
        attributes: {
            roleDescription: t('settingsVotingForm.reorder.roleDescription'),
        },
    })

    const itemName = getVoteItemName(item, t)
    const isSeparator = item.type === VOTE_TYPE_SEPARATOR

    const style: CSSProperties = {
        transform: CSS.Transform.toString(transform),
        transition,
        opacity: isDragging ? 0.5 : 1,
    }

    // Enter goes through the languages of the item, the labels of a scale, then
    // leaves it. The focus moves here, never while rendering: a drag renders
    // every row, and an input taking the focus back would scroll the list under
    // the dragged item.
    const handleEnter = (
        event: KeyboardEvent<HTMLInputElement>,
        nextLangIndex: number
    ) => {
        if (event.key !== 'Enter') {
            return
        }
        event.preventDefault()
        if (nextLangIndex < languages.length) {
            langInputs.current[nextLangIndex]?.focus()
        } else if (firstLabelInput.current) {
            firstLabelInput.current.focus()
        } else {
            onEnterPressed()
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
                    // null for a separator: React would keep the previous text
                    value={item.name ?? ''}
                    inputRef={inputRef}
                    inputProps={{
                        'aria-label': t('settingsVotingForm.itemName'),
                    }}
                    disabled={isSeparator}
                    error={!!item.scale && !item.name?.trim()}
                    autoFocus={autoFocus}
                    onChange={handleInputChange}
                    onKeyPress={(event: KeyboardEvent<HTMLInputElement>) =>
                        handleEnter(event, 0)
                    }
                />
                {!isSeparator &&
                    languages.map((langTag, index) => (
                        <OFInput
                            key={langTag}
                            inputProps={{
                                'aria-label': `${t('settingsVotingForm.itemName')} - ${langMap[langTag].nativeName} (${langTag})`,
                            }}
                            value={item.languages?.[langTag] || ''}
                            inputRef={(input: HTMLInputElement | null) => {
                                langInputs.current[index] = input
                            }}
                            sx={{ marginTop: '8px' }}
                            disabled={isSeparator}
                            onChange={(event: ChangeEvent<HTMLInputElement>) =>
                                handleLangInputChange(langTag, event)
                            }
                            onKeyPress={(
                                event: KeyboardEvent<HTMLInputElement>
                            ) => handleEnter(event, index + 1)}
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
                    SelectDisplayProps={{
                        'aria-label': `${t('settingsVotingForm.itemType')} - ${itemName}`,
                    }}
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
                    aria-label={t('settingsVotingForm.reorderItem', {
                        name: itemName,
                    })}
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

                <IconButton
                    aria-label={t('common.deleteItem', { name: itemName })}
                    onClick={(event) => {
                        const moveFocus = prepareFocusAfterRemoval(
                            event.currentTarget
                        )
                        flushSync(onDelete)
                        moveFocus()
                    }}
                    size="large"
                >
                    <DeleteIcon />
                </IconButton>
            </Grid>
            {item.scale && (
                <ScaleEditor
                    id={id}
                    name={item.name}
                    scale={item.scale}
                    savedScale={savedScale}
                    languages={languages}
                    chipColors={chipColors}
                    firstLabelRef={firstLabelInput}
                    onChange={onScaleChange}
                    onEnterPressed={onEnterPressed}
                />
            )}
        </OFListItem>
    )
}

VoteItem.displayName = 'VoteItem'
