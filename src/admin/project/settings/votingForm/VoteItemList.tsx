import { useMemo, useRef, useState } from 'react'
import AddIcon from '@mui/icons-material/AddCircleOutlineOutlined'
import { getVoteItemName, VoteItem } from './VoteItem.tsx'
import { useAppDispatch, useAppSelector } from '../../../../store'
import {
    getChipColorsSelector,
    getSavedVoteItemsSelector,
    getSortedVoteItemsSelector,
    hasIncompleteScaleSelector,
    shouldConfirmSaveSelector,
    isSavingVotingFormSelector,
} from './votingFormSelectors'
import {
    addVoteItem,
    findSavedVoteItem,
    onVoteItemChange,
    onVoteItemDelete,
    onVoteItemSaveConfirmed,
    onVoteItemsReorder,
    saveVoteItems,
} from './votingFormActions'
import {
    DndContext,
    type DragCancelEvent,
    type DragEndEvent,
    DragOverlay,
    type DragStartEvent,
    PointerSensor,
    useSensor,
    useSensors,
    KeyboardSensor,
    MouseSensor,
} from '@dnd-kit/core'
import { SortableContext, verticalListSortingStrategy } from '@dnd-kit/sortable'
import { isKeyboardEvent } from '@dnd-kit/utilities'
import Button from '@mui/material/Button'
import Grid from '@mui/material/Grid'
import { OFListHeader } from '../../../baseComponents/layouts/OFListHeader'
import { OFListItem } from '../../../baseComponents/layouts/OFListItem.tsx'
import { useTranslation } from 'react-i18next'
import {
    VOTE_TYPE_BOOLEAN,
    VOTE_TYPE_SCALE,
    VOTE_TYPE_SEPARATOR,
} from '../../../../core/contants'
import type { VoteItem as VoteItemModel } from '../../../../core/models'
import { SimpleDialog } from '../../../baseComponents/layouts/SimpleDialog'
import { TranslatedTypography } from '../../../baseComponents/TranslatedTypography'
import { useHotkeys } from 'react-hotkeys-hook'
import { OFButton } from '../../../baseComponents/button/OFButton'
import { rowCollision, rowKeyboardCoordinates } from './rowSorting'
import { createScale } from './scaleSettings'
import { useDefaultScaleLabels } from './useDefaultScaleLabels'
import { useEscapeCancelsDrag } from './useEscapeCancelsDrag'
import { useReorderAnnouncements } from './useReorderAnnouncements'

export interface VoteItemListProps {
    languages: string[]
}

export const VoteItemList = ({ languages }: VoteItemListProps) => {
    const { t } = useTranslation()
    const dispatch = useAppDispatch()
    const voteItems = useAppSelector(getSortedVoteItemsSelector)
    const savedVoteItems = useAppSelector(getSavedVoteItemsSelector)
    const isSaving = useAppSelector(isSavingVotingFormSelector)
    const hasIncompleteScale = useAppSelector(hasIncompleteScaleSelector)
    // Nothing to confirm yet when the save is refused
    const shouldConfirmSave =
        useAppSelector(shouldConfirmSaveSelector) && !hasIncompleteScale
    const chipColors = useAppSelector(getChipColorsSelector)
    const getDefaultLabels = useDefaultScaleLabels()
    const nameInputs = useRef(new Map<string, HTMLInputElement>())
    const [isTypeChangeDialogOpen, setTypeChangedDialog] =
        useState<boolean>(false)
    const [activeId, setActiveId] = useState<string | null>(null)

    const sensors = useSensors(
        useSensor(PointerSensor),
        useSensor(MouseSensor),
        useSensor(KeyboardSensor, {
            coordinateGetter: rowKeyboardCoordinates,
            // A key pressed during a smooth scroll is lost, and the scroll is
            // long past a scale
            scrollBehavior: 'auto',
        })
    )
    useHotkeys(
        'ctrl+s, meta+s',
        (event) => {
            event.preventDefault()
            save()
        },
        // save() reads shouldConfirmSave: re-bind the callback when it changes.
        [shouldConfirmSave]
    )

    const save = (bypassConfirm?: boolean): void => {
        if (shouldConfirmSave && !bypassConfirm) {
            setTypeChangedDialog(true)
            return
        }
        dispatch(saveVoteItems())
    }

    useEscapeCancelsDrag(activeId !== null)
    const accessibility = useReorderAnnouncements(
        useMemo(
            () =>
                voteItems.map((item) => ({
                    id: item.id,
                    name: getVoteItemName(item, t),
                })),
            [voteItems, t]
        )
    )

    const handleDragStart = (event: DragStartEvent) => {
        setActiveId(event.active.id as string)
    }

    const finishDrag = ({ activatorEvent }: DragEndEvent | DragCancelEvent) => {
        setActiveId(null)

        // Pressing the mouse moved the focus to the handle. Left there, the next
        // Enter or Space would pick the item up again, with the keyboard.
        const focused = document.activeElement
        if (
            !isKeyboardEvent(activatorEvent) &&
            focused instanceof HTMLElement &&
            focused.contains(activatorEvent.target as Node)
        ) {
            focused.blur()
        }
    }

    const handleDragEnd = (event: DragEndEvent) => {
        const { active, over } = event

        if (active.id !== over?.id && over) {
            dispatch(
                onVoteItemsReorder(active.id as string, over?.id as string)
            )
        }

        finishDrag(event)
    }

    const getSavedScale = (item: VoteItemModel) =>
        findSavedVoteItem(savedVoteItems, item)?.scale

    const activeVoteItem = useMemo(() => {
        if (!activeId) {
            return undefined
        }
        return voteItems.find((item) => item.id === activeId)
    }, [voteItems, activeId])

    return (
        <>
            <OFListHeader
                title={t('settingsVotingForm.title')}
                disableFilter={true}
                buttonProcessing={isSaving}
                buttonClick={save}
                buttonText={t('common.save')}
            />

            {/* Around the list: it adds elements that a list cannot hold, to
                announce the moves to screen readers */}
            <DndContext
                accessibility={accessibility}
                sensors={sensors}
                collisionDetection={rowCollision}
                onDragStart={handleDragStart}
                onDragEnd={handleDragEnd}
                onDragCancel={finishDrag}
            >
                {/* Grid v1 spacing={1} only pulled the list up/left by 8px and
                widened it by 8px: the rows are not grid items, so they never
                got the spacing padding. Kept as is to render the same. */}
                <Grid
                    container
                    component="ul"
                    sx={{
                        marginTop: -1,
                        marginLeft: -1,
                        width: 'calc(100% + 8px)',
                    }}
                >
                    <SortableContext
                        items={voteItems.map((item) => item.id)}
                        strategy={verticalListSortingStrategy}
                    >
                        {voteItems.map((item, index) => (
                            <VoteItem
                                // An edit that changes the id keeps the row,
                                // and so the focus
                                key={item.oldId ?? item.id}
                                id={item.id}
                                item={item}
                                savedScale={getSavedScale(item)}
                                languages={languages}
                                chipColors={chipColors}
                                autoFocus={!item.name}
                                onChange={(newValue: string) =>
                                    dispatch(
                                        onVoteItemChange({
                                            ...item,
                                            name: newValue,
                                        })
                                    )
                                }
                                onLanguagesChange={(
                                    langTag: string,
                                    value: string
                                ) => {
                                    dispatch(
                                        onVoteItemChange({
                                            ...item,
                                            languages: {
                                                ...item.languages,
                                                [langTag]: value,
                                            },
                                        })
                                    )
                                }}
                                onTypeChange={(type) =>
                                    dispatch(
                                        onVoteItemChange({
                                            ...item,
                                            type,
                                            ...(type === VOTE_TYPE_SCALE && {
                                                scale:
                                                    getSavedScale(item) ??
                                                    createScale(
                                                        getDefaultLabels,
                                                        languages
                                                    ),
                                            }),
                                        })
                                    )
                                }
                                onScaleChange={(scale) =>
                                    dispatch(
                                        onVoteItemChange({ ...item, scale })
                                    )
                                }
                                onDelete={() =>
                                    dispatch(onVoteItemDelete(item))
                                }
                                inputRef={(input: HTMLInputElement | null) => {
                                    if (input) {
                                        nameInputs.current.set(item.id, input)
                                    } else {
                                        nameInputs.current.delete(item.id)
                                    }
                                }}
                                onEnterPressed={() => {
                                    // The name of a separator is disabled
                                    const nextItem = voteItems
                                        .slice(index + 1)
                                        .find(
                                            ({ type }) =>
                                                type !== VOTE_TYPE_SEPARATOR
                                        )
                                    if (nextItem) {
                                        nameInputs.current
                                            .get(nextItem.id)
                                            ?.focus()
                                    } else {
                                        // Takes the focus when it is mounted
                                        dispatch(
                                            addVoteItem(
                                                undefined,
                                                VOTE_TYPE_BOOLEAN
                                            )
                                        )
                                    }
                                }}
                            />
                        ))}
                    </SortableContext>

                    <OFListItem
                        style={{
                            paddingLeft: 20,
                            paddingRight: 20,
                            justifyContent: 'space-between',
                        }}
                    >
                        <Button
                            onClick={() =>
                                dispatch(
                                    addVoteItem(undefined, VOTE_TYPE_BOOLEAN)
                                )
                            }
                        >
                            <AddIcon style={{ marginRight: 6 }} />
                            {t('settingsVotingForm.new')}
                        </Button>
                        <OFButton onClick={() => save()} disabled={isSaving}>
                            {t('common.save')}
                        </OFButton>
                    </OFListItem>
                </Grid>
                <DragOverlay wrapperElement="ul">
                    {/* No autoFocus: this copy must not take the focus */}
                    {activeVoteItem && activeId ? (
                        <VoteItem
                            id={activeId}
                            item={activeVoteItem}
                            languages={languages}
                            chipColors={chipColors}
                            onChange={() => {}}
                            onLanguagesChange={() => {}}
                            onTypeChange={() => {}}
                            onScaleChange={() => {}}
                            onDelete={() => {}}
                            onEnterPressed={() => {}}
                            noBorderBottom={true}
                        />
                    ) : null}
                </DragOverlay>
            </DndContext>

            <SimpleDialog
                onClose={() => setTypeChangedDialog(false)}
                onConfirm={() => {
                    setTypeChangedDialog(false)
                    dispatch(onVoteItemSaveConfirmed())
                    save(true)
                }}
                title={t('settingsVotingForm.typeChangeDialogTitle')}
                cancelText={t('common.cancel')}
                confirmText={t('settingsVotingForm.typeChangeDialogConfirm')}
                open={isTypeChangeDialogOpen}
            >
                <TranslatedTypography i18nKey="settingsVotingForm.typeChangeDialogDesc" />
            </SimpleDialog>
        </>
    )
}
