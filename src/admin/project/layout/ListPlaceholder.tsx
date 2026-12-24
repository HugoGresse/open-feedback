import { useState, type ReactNode } from 'react'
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

    const retry = async () => {
        if (isRetrying) return
        setRetrying(true)
        try {
            await onRetry()
        } finally {
            setRetrying(false)
        }
    }

    const isError = status === 'error' || (status === 'loading' && isRetrying)

    return (
        <div role="status">
            {status === 'loading' && !isRetrying && (
                <LoaderMatchParent height="200px" />
            )}
            {isError && (
                <OFBlankState
                    title={errorTitle}
                    description={t('blankState.loadErrorHint')}
                >
                    <OFButton onClick={retry} loading={isRetrying}>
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
