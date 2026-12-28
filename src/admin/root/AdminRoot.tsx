import { useEffect, useRef, useState } from 'react'
import { useAppDispatch, useAppSelector } from '../../store'
import { RootHeader } from './RootHeader.tsx'
import { Box, Slide } from '@mui/material'
import { HEX_COLORS } from '../../constants/colors'
import { NewProject } from '../project/new/NewProject.tsx'
import { styled } from '@mui/material/styles'
import { isUserValidSelector } from '../auth/authSelectors'
import { RootContentLayout } from './RootContentLayout.tsx'
import { EmailNotVerified } from '../auth/EmailNotVerified.tsx'
import { authProvider } from '../../firebase.ts'
import { getProjects } from '../project/core/actions/getProjects'
import { OrganizationList } from './OrganizationList.tsx'
import { getOrganizations } from '../organization/core/actions/getOrganizations'
import { OrganisationNewDialog } from './OrganizationNewDialog.tsx'

const RootContainer = styled(Box)({
    background: HEX_COLORS.ADMIN_BACKGROUND_LIGHT,
    minHeight: '100vh',
    overflow: 'hidden',
})

const NewProjectContainer = styled('div')({
    position: 'absolute',
    top: 0,
    width: '100%',
    overflow: 'hidden',
})

export const AdminRoot = () => {
    const dispatch = useAppDispatch()
    const isUserValid = useAppSelector(isUserValidSelector)
    // The organization id is kept after closing so the form stays rendered
    // during the Slide exit transition.
    const [newProjectOrgId, setNewProjectOrgId] = useState<string | null>(null)
    const [isNewProjectOpen, setNewProjectOpen] = useState(false)
    // The page behind the new event form cannot be used meanwhile: the focus
    // leaves it, then goes back where it was
    const focusedBeforeNewProject = useRef<Element | null>(null)
    const openNewProject = (organizationId: string) => {
        focusedBeforeNewProject.current = document.activeElement
        setNewProjectOrgId(organizationId)
        setNewProjectOpen(true)
    }
    useEffect(() => {
        const previous = focusedBeforeNewProject.current
        if (!isNewProjectOpen && previous instanceof HTMLElement) {
            focusedBeforeNewProject.current = null
            previous.focus()
        }
    }, [isNewProjectOpen])
    const [isNewOrganizationOpen, setNewOrganizationOpen] = useState(false)

    useEffect(() => {
        authProvider.currentUser?.getIdToken(true).then(() => {
            dispatch(getProjects())
            dispatch(getOrganizations())
        })
    }, [dispatch, isUserValid])

    return (
        <main style={{ position: 'relative' }}>
            <RootContainer
                inert={isNewProjectOpen}
                style={{ height: isNewProjectOpen ? '100vh' : 'auto' }}
            >
                <RootHeader />
                <RootContentLayout isUserValid={isUserValid}>
                    {!isUserValid && (
                        // Not a grid item: Grid v1 drew it 24px left of the
                        // items and without the gap above it
                        <Box component="li" sx={{ margin: '-24px 0 0 -24px' }}>
                            <EmailNotVerified dispatch={dispatch} />
                        </Box>
                    )}

                    {isUserValid && (
                        <OrganizationList
                            onNewEventClick={openNewProject}
                            onNewOrganizationClick={() =>
                                setNewOrganizationOpen(true)
                            }
                        />
                    )}
                </RootContentLayout>
            </RootContainer>
            <NewProjectContainer>
                <Slide
                    direction="left"
                    mountOnEnter={true}
                    unmountOnExit={true}
                    in={isNewProjectOpen}
                    timeout={500}
                >
                    <div>
                        {newProjectOrgId && (
                            <NewProject
                                organizationId={newProjectOrgId}
                                onCancel={() => setNewProjectOpen(false)}
                            />
                        )}
                    </div>
                </Slide>
            </NewProjectContainer>

            <OrganisationNewDialog
                open={isNewOrganizationOpen}
                onClose={() => setNewOrganizationOpen(false)}
            />
        </main>
    )
}
