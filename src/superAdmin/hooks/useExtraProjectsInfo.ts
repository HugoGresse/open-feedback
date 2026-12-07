import type { ProjectExtraInfo, Project } from '../type.ts'
import { useEffect, useRef, useState } from 'react'
import { collection, doc, getCountFromServer, getDoc } from 'firebase/firestore'
import { fireStoreMainInstance } from '../../firebase.ts'
import { getProjectApi } from '../../core/setupType/projectApi.ts'
import { countSpeakers } from '../utils/countSpeakers.ts'
import { nullOnError } from '../utils/nullOnError.ts'

const getOrganizationName = async (organizationId: string) => {
    return getDoc(
        doc(fireStoreMainInstance, 'organizations', organizationId)
    ).then((docSnapshot) => {
        return docSnapshot.data()?.name || '•'
    })
}

// Counted server side: about 1 read per 1,000 votes instead of 1 per vote.
const getProjectVoteCount = async (projectId: string) => {
    return getCountFromServer(
        collection(fireStoreMainInstance, 'projects', projectId, 'userVotes')
    ).then((snapshot) => snapshot.data().count)
}
const getUser = async (
    userId: string
): Promise<{
    email: string
    name: string
}> => {
    return getDoc(doc(fireStoreMainInstance, 'users', userId)).then(
        (docSnapshot) => {
            return {
                email: docSnapshot.data()?.email || '•',
                name: docSnapshot.data()?.displayName || '•',
            }
        }
    )
}

// 0 for an event without a speaker source, null if the count failed
const getSpeakersCount = async (project: Project) =>
    nullOnError(async () => {
        const api = getProjectApi(project.setupType, project)
        return api ? countSpeakers(api) : 0
    })

export const useExtraProjectsInfo = (loadedProjects: Project[]) => {
    const [organizations, setOrganizations] = useState<{
        [organizationId: string]: string
    }>({})

    const [projects, setProjects] = useState<{
        [projectId: string]: ProjectExtraInfo
    }>({})
    const [users, setUsers] = useState<{
        [userId: string]: {
            email: string
            name: string
        }
    }>({})

    // Ids already loaded or loading: the state seen by the effect is the one
    // of its first render, so it cannot tell what this run already fetched.
    const requested = useRef({
        organizations: new Set<string>(),
        projects: new Set<string>(),
        users: new Set<string>(),
    })

    useEffect(() => {
        let cancelled = false
        const { current } = requested

        // Marks the id as requested; false if it already was.
        const request = (ids: Set<string>, id: string) => {
            if (ids.has(id)) {
                return false
            }
            ids.add(id)
            return true
        }

        const loadProject = async (project: Project) => {
            const organizationId = project.organizationId
            if (
                organizationId &&
                request(current.organizations, organizationId)
            ) {
                const organizationName = await nullOnError(() =>
                    getOrganizationName(organizationId)
                )
                if (organizationName === null) {
                    current.organizations.delete(organizationId)
                } else {
                    setOrganizations((pastState) => ({
                        ...pastState,
                        [organizationId]: organizationName,
                    }))
                }
            }
            if (request(current.projects, project.id)) {
                const voteCount = await nullOnError(() =>
                    getProjectVoteCount(project.id)
                )
                setProjects((pastState) => ({
                    ...pastState,
                    [project.id]: {
                        voteCount,
                        dateCreated: project.createdAt
                            .toDate()
                            .toLocaleDateString(),
                        dateVote: project.voteStartTime
                            ? new Date(
                                  project.voteStartTime
                              ).toLocaleDateString()
                            : '•',
                        speakerCount: undefined,
                        link: `https://openfeedback.io/${project.id}/`,
                    },
                }))

                const speakerCount = await getSpeakersCount(project)
                setProjects((pastState) => ({
                    ...pastState,
                    [project.id]: {
                        ...pastState[project.id],
                        speakerCount,
                    },
                }))
                if (voteCount === null || speakerCount === null) {
                    // Retried the next time the projects are loaded
                    current.projects.delete(project.id)
                }
            }
            if (request(current.users, project.owner)) {
                const user = await nullOnError(() => getUser(project.owner))
                if (user === null) {
                    current.users.delete(project.owner)
                } else {
                    setUsers((pastState) => ({
                        ...pastState,
                        [project.owner]: user,
                    }))
                }
            }
        }

        const runFunction = async () => {
            for (const project of loadedProjects) {
                if (cancelled) {
                    return
                }
                await loadProject(project)
            }
        }

        runFunction()

        return () => {
            cancelled = true
        }
    }, [loadedProjects])

    return {
        projects,
        organizations,
        users,
    }
}
