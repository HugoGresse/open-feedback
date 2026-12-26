import { type ReactNode, type RefObject, useEffect, useState } from 'react'
import { useAppSelector } from '../../../store'
import { PROJECT_TYPE_OPENFEEDBACK } from '../../../core/setupType/projectApi'
import { getSelectedProjectSelector } from '../core/projectSelectors'
import { ImportEventDataDialog } from './ImportEventDataDialog.tsx'

export interface EventDataImport {
    /** Undefined when the talks and speakers are not stored in OpenFeedback. */
    openImport?: () => void
    importDialog: ReactNode
}

/**
 * The import of a JSON file into the selected event. `importDialog` must be
 * rendered by a component that stays mounted while the lists are refreshed.
 *
 * @param fallbackFocusRef gets the focus on close when the button that opened
 * the dialog is gone.
 */
export const useEventDataImport = (
    fallbackFocusRef?: RefObject<HTMLElement | null>
): EventDataImport => {
    const project = useAppSelector(getSelectedProjectSelector)
    const [isOpen, setOpen] = useState(false)

    useEffect(() => {
        if (!isOpen) return
        return () => {
            // After the dialog has given the focus back
            setTimeout(() => {
                if (document.activeElement === document.body) {
                    fallbackFocusRef?.current?.focus()
                }
            })
        }
    }, [isOpen, fallbackFocusRef])

    if (project?.setupType !== PROJECT_TYPE_OPENFEEDBACK) {
        return { importDialog: null }
    }

    return {
        openImport: () => setOpen(true),
        importDialog: isOpen && (
            <ImportEventDataDialog
                projectId={project.id}
                onClose={() => setOpen(false)}
            />
        ),
    }
}
