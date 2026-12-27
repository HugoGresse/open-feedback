import { useMemo } from 'react'
import { useTranslation } from 'react-i18next'
import type {
    Announcements,
    DndContextProps,
    UniqueIdentifier,
} from '@dnd-kit/core'

export interface ReorderedItem {
    id: string
    name?: string
}

/**
 * What screen readers say while an item is moved. By default dnd-kit says it in
 * English, with the ids of the items.
 */
export const useReorderAnnouncements = (
    items: ReorderedItem[]
): DndContextProps['accessibility'] => {
    const { t } = useTranslation()

    return useMemo(() => {
        const getPosition = (id: UniqueIdentifier) =>
            items.findIndex((item) => item.id === id) + 1
        const announce = (
            key: string,
            id: UniqueIdentifier,
            position: number
        ) =>
            t(`settingsVotingForm.reorder.${key}`, {
                name: items.find((item) => item.id === id)?.name,
                position,
                total: items.length,
            })
        let lastPosition = 0

        const announcements: Announcements = {
            onDragStart: ({ active }) => {
                lastPosition = getPosition(active.id)
                return announce('start', active.id, lastPosition)
            },
            onDragOver: ({ active, over }) => {
                // Also called at the start, over the item itself: it would
                // replace the announcement of the start
                if (!over || getPosition(over.id) === lastPosition) {
                    return
                }
                lastPosition = getPosition(over.id)
                return announce('move', active.id, lastPosition)
            },
            onDragEnd: ({ active, over }) =>
                announce('end', active.id, getPosition((over ?? active).id)),
            onDragCancel: ({ active }) =>
                announce('cancel', active.id, getPosition(active.id)),
        }

        return {
            announcements,
            screenReaderInstructions: {
                draggable: t('settingsVotingForm.reorder.instructions'),
            },
        }
    }, [items, t])
}
