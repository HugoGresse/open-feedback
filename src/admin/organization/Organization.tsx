import { type ReactNode, useEffect } from 'react'
import { LoaderMatchParent } from '../../baseComponents/customComponent/LoaderMatchParent.tsx'
import { Layout404 } from '../baseComponents/Layout404.tsx'
import {
    getSelectedOrganizationIdSelector,
    getSelectedOrganizationSelector,
    isOrganizationsLoadedSelector,
} from './core/organizationSelectors'
import {
    selectOrganization,
    unselectOrganization,
} from './core/actions/selectUnselectActions'
import { useAppDispatch, useAppSelector } from '../../store'

export interface OrganizationProps {
    organizationId: string
    children?: ReactNode
}

export const Organization = ({
    organizationId,
    children,
}: OrganizationProps) => {
    const dispatch = useAppDispatch()
    useEffect(() => {
        dispatch(selectOrganization(organizationId))
        return () => {
            dispatch(unselectOrganization())
        }
    }, [dispatch, organizationId])

    const selectedOrganizationId = useAppSelector(
        getSelectedOrganizationIdSelector
    )
    const selectedOrganization = useAppSelector(getSelectedOrganizationSelector)
    const irOrganizationsLoaded = useAppSelector(isOrganizationsLoadedSelector)

    if (selectedOrganization) return children
    // Not a 404 while not selected yet, or unselected once deleted (until the
    // modal closes)
    if (selectedOrganizationId && irOrganizationsLoaded) return <Layout404 />
    return <LoaderMatchParent />
}
