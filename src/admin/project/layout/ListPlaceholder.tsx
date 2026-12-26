import { useEffect, useRef, useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { LoaderMatchParent } from '../../../baseComponents/customComponent/LoaderMatchParent.tsx'
import { OFButton } from '../../baseComponents/button/OFButton.tsx'
import { OFBlankState } from '../../baseComponents/layouts/OFBlankState.tsx'
import type { ListStatus } from '../utils/getListStatus'

export interface ListPlaceholderProps {
    status: ListStatus
    errorTitle: string
    filter: string
    onRetry: () => Promise<void>
    /** Shown when there is nothing to list, filter or not. */
    children: ReactNode
}

/**
 * What a list shows in place of its items. The status region is always there,
 * even empty: screen readers announce what changes in it.
 */
export const ListPlaceholder = ({
    status,
    errorTitle,
    filter,
    onRetry,
    children,
}: ListPlaceholderProps) => {
    const { t } = useTranslation()
    const [isRetrying, setRetrying] = useState(false)
    const hasRetried = useRef(false)
    const regionRef = useRef<HTMLDivElement>(null)
    const retryButtonRef = useRef<HTMLButtonElement>(null)

    // The retry button is disabled, then removed on success: both drop the focus
    useEffect(() => {
        if (isRetrying || !hasRetried.current) return
        hasRetried.current = false
        if (document.activeElement === document.body) {
            const target = retryButtonRef.current ?? regionRef.current
            target?.focus()
        }
    }, [isRetrying])

    const retry = async () => {
        if (isRetrying) return
        hasRetried.current = true
        setRetrying(true)
        try {
            await onRetry()
        } finally {
            setRetrying(false)
        }
    }

    const isError = status === 'error' || (status === 'loading' && isRetrying)

    return (
        <div role="status" ref={regionRef} tabIndex={-1}>
            {status === 'loading' && !isRetrying && (
                <LoaderMatchParent height="200px" />
            )}
            {isError && (
                <OFBlankState
                    title={errorTitle}
                    description={t('blankState.loadErrorHint')}
                >
                    <OFButton
                        ref={retryButtonRef}
                        onClick={retry}
                        loading={isRetrying}
                    >
                        {t('blankState.retry')}
                    </OFButton>
                </OFBlankState>
            )}
            {status === 'noMatch' && (
                <OFBlankState
                    title={t('blankState.noMatch', { filter: filter.trim() })}
                />
            )}
            {status === 'empty' && children}
        </div>
    )
}
