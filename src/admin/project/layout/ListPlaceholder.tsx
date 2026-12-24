import { useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { LoaderMatchParent } from '../../../baseComponents/customComponent/LoaderMatchParent.tsx'
import { OFButton } from '../../baseComponents/button/OFButton.tsx'
import { OFBlankState } from '../../baseComponents/layouts/OFBlankState.tsx'
import type { ListStatus } from '../utils/getListStatus'

interface LoadErrorProps {
    title: string
    onRetry: () => Promise<unknown>
}

const LoadError = ({ title, onRetry }: LoadErrorProps) => {
    const { t } = useTranslation()
    const [isRetrying, setRetrying] = useState(false)

    const retry = async () => {
        if (isRetrying) return
        setRetrying(true)
        await onRetry()
        setRetrying(false)
    }

    return (
        <OFBlankState title={title} description={t('blankState.loadErrorHint')}>
            <OFButton onClick={retry} loading={isRetrying}>
                {t('blankState.retry')}
            </OFButton>
        </OFBlankState>
    )
}

export interface ListPlaceholderProps {
    status: ListStatus
    errorTitle: string
    filter: string
    onRetry: () => Promise<unknown>
    /** Shown when there is nothing to list, filter or not. */
    children: ReactNode
}

/** What a list shows in place of its items. */
export const ListPlaceholder = ({
    status,
    errorTitle,
    filter,
    onRetry,
    children,
}: ListPlaceholderProps) => {
    const { t } = useTranslation()

    switch (status) {
        case 'loading':
            return <LoaderMatchParent height="200px" />
        case 'error':
            return <LoadError title={errorTitle} onRetry={onRetry} />
        case 'noMatch':
            return (
                <OFBlankState
                    title={t('blankState.noMatch', { filter: filter.trim() })}
                />
            )
        case 'empty':
            return children
        case 'filled':
            return null
    }
}
