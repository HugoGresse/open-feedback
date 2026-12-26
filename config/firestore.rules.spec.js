const {
    assertFails,
    assertSucceeds,
    initializeTestEnvironment,
} = require('@firebase/rules-unit-testing')
const firebase = require('firebase/compat/app')
require('firebase/compat/firestore')
const {
    collection: modularCollection,
    getCountFromServer,
} = require('firebase/firestore')
const path = require('path')
const fs = require('fs')

const projectId = 'openfeedback'

const UID_VIEWER = 'viewerUserId'
const UID_EDITOR = 'editorUserId'
const UID_ADMIN = 'adminUserId'
const UID_ANOTHER_ADMIN = 'anotherAdminUserId'
const UID_OWNER = 'ownerUserId'

let testEnv

const emailOf = (uid) => `${uid.toLowerCase()}@example.com`

function createApp(uid = UID_VIEWER, token = {}) {
    return testEnv
        .authenticatedContext(uid, {
            email_verified: true,
            email: emailOf(uid),
            // Real ID tokens always carry the sign-in provider
            firebase: { sign_in_provider: 'password' },
            ...token,
        })
        .firestore()
}

// Seeded with the rules disabled: the create rule only lets the owner create an
// organization, and most tests need one owned by someone else.
const createOrg = async (
    _app,
    orgId,
    viewerUserIds = [],
    editorUserIds = [],
    adminUserIds = [],
    ownerUserId = null
) => {
    await testEnv.withSecurityRulesDisabled((context) =>
        context.firestore().collection('organizations').doc(orgId).set(
            {
                organizationName: orgId,
                viewerUserIds,
                editorUserIds,
                adminUserIds,
                ownerUserId,
            },
            { merge: true }
        )
    )
}

const createProject = (app, name, owner, organizationId = null) => {
    const project = {
        name,
        owner,
        members: [owner],
    }
    if (organizationId) {
        project.organizationId = organizationId
    }
    return app.collection('projects').add(project)
}

// Seeded with the rules disabled: the create rule only lets the creator own it
const seedProject = async (name, owner, organizationId = null) => {
    let projectRef
    await testEnv.withSecurityRulesDisabled(async (context) => {
        projectRef = await createProject(
            context.firestore(),
            name,
            owner,
            organizationId
        )
    })
    return projectRef
}

const updateProject = (app, projectId, organizationId = null) => {
    const project = {
        updatedAt: Date.now(),
    }
    if (organizationId) {
        project.organizationId = organizationId
    }
    return app.collection('projects').doc(projectId).update(project)
}

const getProject = (app, projectId) => {
    return app.collection('projects').doc(projectId).get()
}

const createSuperAdmin = async (app, userId) => {
    return app.collection('admins/users/admins').doc(userId).set({
        admin: true,
    })
}

const addFullDataToProject = async (app, projectId, userId) => {
    const speakerRef = await app
        .collection('projects')
        .doc(projectId)
        .collection('speakers')
        .add({
            name: `${Date.now}`,
        })
    await app
        .collection('projects')
        .doc(projectId)
        .collection('talks')
        .add({
            name: `talk ${Date.now}`,
            speakers: [speakerRef.id],
        })
    await app
        .collection('projects')
        .doc(projectId)
        .collection('userVotes')
        .add({
            userId: userId,
            projectId,
            talkId: 'talk',
            voteItemId: 'toto',
            status: 'active',
        })
    // Add dumb aggregate data
    await app
        .collection('projects')
        .doc(projectId)
        .collection('sessionVotes')
        .add({
            toto: 1,
        })
}

const addUserToAdmins = async (app, userId) => {
    await app
        .collection('admins')
        .doc('users')
        .collection('admins')
        .doc(userId)
        .set({
            admin: true,
        })
}

const assertProjectAllCollections = async (app, projectId, assertMethod) => {
    const collections = ['talks', 'speakers', 'sessionVotes', 'userVotes']

    for (const collection of collections) {
        const request = app
            .collection('projects')
            .doc(projectId)
            .collection(collection)
            .get()
        await assertMethod(request)
    }
}

describe('Firestore rules', () => {
    beforeAll(async () => {
        const rulesPath = path.join(__dirname, 'firestore.rules')
        const rules = fs.readFileSync(rulesPath, 'utf8')
        testEnv = await initializeTestEnvironment({
            projectId,
            firestore: { rules },
        })
    })

    afterAll(async () => {
        await testEnv.cleanup()
    })

    beforeEach(async () => {
        await testEnv.clearFirestore()
    })

    describe('Organization/viewer', () => {
        it('can list organizations with viewer role', async () => {
            const app = createApp()
            await createOrg(app, 'Empty org')
            await createOrg(app, 'FirstOrg', [UID_VIEWER])
            await createOrg(app, 'SecondOrg', [UID_ADMIN])

            const listOrg = app
                .collection('organizations')
                .where('viewerUserIds', 'array-contains', UID_VIEWER)
                .get()
            const results = await assertSucceeds(listOrg)
            expect(results.docs.length).toEqual(1)
        })

        it('can read a single organization', async () => {
            const app = createApp()
            await createOrg(app, 'FirstOrg', [UID_VIEWER])

            const getOrg = app.collection('organizations').doc('FirstOrg').get()
            await assertSucceeds(getOrg)
        })

        it('cannot create a project for an organization with viewer only role', async () => {
            const app = createApp()
            await createOrg(app, 'FirstOrg', [UID_VIEWER])

            const project = createProject(
                app,
                'First project',
                UID_VIEWER,
                'FirstOrg'
            )
            await assertFails(project)
        })

        it('cannot create a project for an organization without any role', async () => {
            const app = createApp()
            await createOrg(app, 'FirstOrg', [])

            const project = createProject(
                app,
                'First project',
                UID_VIEWER,
                'FirstOrg'
            )
            await assertFails(project)
        })

        it('cannot edit a project for an organization without any role', async () => {
            const adminApp = createApp(UID_ADMIN)
            const app = createApp()

            await createOrg(adminApp, 'FirstOrg', [], [UID_ADMIN])
            const projectRef = await createProject(
                adminApp,
                'First project',
                UID_ADMIN,
                'FirstOrg'
            )
            const projectId = projectRef.id

            const project = updateProject(app, projectId)
            await assertFails(project)
        })

        it('cannot edit a project for an organization with viewer role', async () => {
            const adminApp = createApp(UID_ADMIN)
            const app = createApp()

            await createOrg(adminApp, 'FirstOrg', [UID_VIEWER], [UID_ADMIN])
            const projectRef = await createProject(
                adminApp,
                'First project',
                UID_ADMIN,
                'FirstOrg'
            )
            const projectId = projectRef.id

            const project = updateProject(app, projectId)
            await assertFails(project)
        })

        it("can list organization's projects with viewer role", async () => {
            const adminApp = createApp(UID_ADMIN)
            const app = createApp()

            await createOrg(adminApp, 'FirstOrg', [UID_VIEWER], [UID_ADMIN])
            await createProject(
                adminApp,
                'First project',
                UID_ADMIN,
                'FirstOrg'
            )

            const projects = app
                .collection('projects')
                .where('organizationId', '==', 'FirstOrg')
                .get()
            await assertSucceeds(projects)
        })

        it('can get a full project for an organization with viewer role', async () => {
            const adminApp = createApp(UID_ADMIN)
            const app = createApp()

            await createOrg(adminApp, 'FirstOrg', [UID_VIEWER], [UID_ADMIN])
            const projectRef = await createProject(
                adminApp,
                'First project',
                UID_ADMIN,
                'FirstOrg'
            )
            const projectId = projectRef.id
            await addFullDataToProject(adminApp, projectId, UID_ADMIN)

            const project = getProject(app, projectId)
            await assertSucceeds(project)
            await assertProjectAllCollections(app, projectId, assertSucceeds)
        })

        it('cannot delete a project for an organization with viewer role', async () => {
            const adminApp = createApp(UID_ADMIN)
            const app = createApp()

            await createOrg(adminApp, 'FirstOrg', [UID_VIEWER], [UID_ADMIN])
            const projectRef = await createProject(
                adminApp,
                'First project',
                UID_ADMIN,
                'FirstOrg'
            )
            const projectId = projectRef.id

            const project = app.collection('projects').doc(projectId).delete()
            await assertFails(project)
        })

        it('cannot edit the organization or org users with viewer role', async () => {
            const adminApp = createApp(UID_ADMIN)
            const app = createApp(UID_VIEWER)

            await createOrg(adminApp, 'FirstOrg', [UID_VIEWER], [UID_ADMIN])
            const delOrg = app
                .collection('organizations')
                .doc('FirstOrg')
                .delete()
            await assertFails(delOrg)

            const updateOrg = app
                .collection('organizations')
                .doc('FirstOrg')
                .update({
                    name: 'toto',
                })
            await assertFails(updateOrg)
        })

        it('cannot edit the project talks and speakers with viewer role', async () => {
            const adminApp = createApp(UID_ADMIN)
            const app = createApp(UID_VIEWER)

            await createOrg(adminApp, 'FirstOrg', [UID_VIEWER], [UID_ADMIN])
            const projectRef = await createProject(
                adminApp,
                'First project',
                UID_ADMIN,
                'FirstOrg'
            )

            const projectId = projectRef.id

            const addTalk = app
                .collection('projects')
                .doc(projectId)
                .collection('talks')
                .add({
                    name: 'Toto',
                })
            await assertFails(addTalk)
            const addSpeaker = app
                .collection('projects')
                .doc(projectId)
                .collection('speakers')
                .add({
                    name: 'Toto',
                })
            await assertFails(addSpeaker)
        })
    })

    describe('Organization/editor', () => {
        it('can create a project for an organization with editor role', async () => {
            const app = createApp(UID_EDITOR)
            await createOrg(app, 'FirstOrg', [], [UID_EDITOR])

            const project = createProject(
                app,
                'First project',
                UID_EDITOR,
                'FirstOrg'
            )
            await assertSucceeds(project)
        })

        it('can edit a project for an organization with editor role', async () => {
            const editorApp = createApp(UID_EDITOR)

            await createOrg(editorApp, 'FirstOrg', [], [UID_EDITOR])
            const projectRef = await seedProject(
                'First project',
                UID_ADMIN,
                'FirstOrg'
            )
            const projectId = projectRef.id

            const project = updateProject(editorApp, projectId)
            await assertSucceeds(project)
        })

        it('can delete a project he own for an organization with editor role', async () => {
            const editorApp = createApp(UID_EDITOR)

            await createOrg(editorApp, 'FirstOrg', [], [UID_EDITOR, UID_EDITOR])
            const projectRef = await createProject(
                editorApp,
                'First project',
                UID_EDITOR,
                'FirstOrg'
            )
            const projectId = projectRef.id

            const project = editorApp
                .collection('projects')
                .doc(projectId)
                .delete()
            await assertSucceeds(project)
        })

        it('cannot delete a project he does not own for an organization with editor role', async () => {
            const editorApp = createApp(UID_EDITOR)

            await createOrg(editorApp, 'FirstOrg', [], [UID_ADMIN, UID_EDITOR])
            const projectRef = await seedProject(
                'First project',
                UID_ADMIN,
                'FirstOrg'
            )
            const projectId = projectRef.id

            const project = editorApp
                .collection('projects')
                .doc(projectId)
                .delete()
            await assertFails(project)
        })

        it('cannot create a project on another organization with editor role', async () => {
            const adminApp = createApp(UID_ADMIN)
            const editorApp = createApp(UID_EDITOR)

            await createOrg(adminApp, 'FirstOrg', [], [UID_ADMIN])
            await createOrg(editorApp, 'SecondOrg', [], [UID_EDITOR])
            const project = createProject(
                editorApp,
                'Second project',
                UID_EDITOR,
                'FirstOrg'
            )
            await assertFails(project)
            const project2 = createProject(
                adminApp,
                'Third project',
                UID_ADMIN,
                'SecondOrg'
            )
            await assertFails(project2)
        })

        it('cannot edit a project on another organization with editor role', async () => {
            const adminApp = createApp(UID_ADMIN)
            const editorApp = createApp(UID_EDITOR)

            await createOrg(adminApp, 'FirstOrg', [], [UID_ADMIN])
            await createOrg(editorApp, 'SecondOrg', [], [UID_EDITOR])
            const projectRef = await createProject(
                adminApp,
                'First project',
                UID_ADMIN,
                'FirstOrg'
            )
            const projectId = projectRef.id

            const project = updateProject(editorApp, projectId, 'SecondOrg')
            await assertFails(project)
        })

        it('cannot edit the organization or org users with editor role', async () => {
            const adminApp = createApp(UID_ADMIN)
            const editorApp = createApp(UID_EDITOR)

            await createOrg(adminApp, 'FirstOrg', [UID_EDITOR], [UID_EDITOR])
            const delOrg = editorApp
                .collection('organizations')
                .doc('FirstOrg')
                .delete()
            await assertFails(delOrg)

            const updateOrg = editorApp
                .collection('organizations')
                .doc('FirstOrg')
                .update({
                    name: 'toto',
                })
            await assertFails(updateOrg)
        })

        it('can edit the project talks and speakers with editor role', async () => {
            const adminApp = createApp(UID_ADMIN)
            const app = createApp(UID_EDITOR)

            await createOrg(
                adminApp,
                'FirstOrg',
                [UID_EDITOR],
                [UID_EDITOR, UID_ADMIN]
            )
            const projectRef = await createProject(
                adminApp,
                'First project',
                UID_ADMIN,
                'FirstOrg'
            )

            const projectId = projectRef.id

            const addTalk = app
                .collection('projects')
                .doc(projectId)
                .collection('talks')
                .add({
                    name: 'Toto',
                })
            await assertSucceeds(addTalk)
            const addSpeaker = app
                .collection('projects')
                .doc(projectId)
                .collection('speakers')
                .add({
                    name: 'Toto',
                })
            await assertSucceeds(addSpeaker)
        })
    })

    describe('Organization/admin', () => {
        it('can delete any project linked to organization with admin role', async () => {
            const editorApp = createApp(UID_EDITOR)
            const adminApp = createApp(UID_ADMIN)
            await createOrg(
                editorApp,
                'FirstOrg',
                [],
                [UID_EDITOR],
                [UID_ADMIN]
            )
            const project = await createProject(
                editorApp,
                'project',
                UID_EDITOR,
                'FirstOrg'
            )

            const delProject = adminApp
                .collection('projects')
                .doc(project.id)
                .delete()
            await assertSucceeds(delProject)
        })

        it('cannot delete/edit a project from another organization with admin role', async () => {
            const anotherAdminApp = createApp(UID_ANOTHER_ADMIN)
            const adminApp = createApp(UID_ADMIN)
            await createOrg(adminApp, 'FirstOrg', [], [UID_EDITOR], [UID_ADMIN])
            await createOrg(
                anotherAdminApp,
                'SecondOrg',
                [UID_ANOTHER_ADMIN],
                [UID_ANOTHER_ADMIN],
                [UID_ANOTHER_ADMIN]
            )
            const project = await createProject(
                anotherAdminApp,
                'project',
                UID_ANOTHER_ADMIN,
                'SecondOrg'
            )

            const delProject = adminApp
                .collection('projects')
                .doc(project.id)
                .delete()
            await assertFails(delProject)

            const editProject = adminApp
                .collection('projects')
                .doc(project.id)
                .update({
                    name: 'titi',
                })
            await assertFails(editProject)
        })

        it('can edit an organization with admin role', async () => {
            const adminApp = createApp(UID_ADMIN)
            await createOrg(adminApp, 'FirstOrg', [], [], [UID_ADMIN])

            const updateOrg = adminApp
                .collection('organizations')
                .doc('FirstOrg')
                .update({
                    name: 'NewOrgName',
                })
            await assertSucceeds(updateOrg)
        })

        it('cannot set the organization owner with admin role', async () => {
            const adminApp = createApp(UID_ADMIN)
            await createOrg(adminApp, 'FirstOrg', [], [], [UID_ADMIN])

            const setOrgOwner = adminApp
                .collection('organizations')
                .doc('FirstOrg')
                .update({
                    ownerUserId: UID_ADMIN,
                })
            await assertFails(setOrgOwner)
        })

        it('cannot delete an organization with admin role', async () => {
            const adminApp = createApp(UID_ADMIN)
            await createOrg(adminApp, 'FirstOrg', [], [], [UID_ADMIN])

            const deleteOrg = adminApp
                .collection('organizations')
                .doc('FirstOrg')
                .delete()
            await assertFails(deleteOrg)
        })
    })

    describe('Organization/owner', () => {
        it('can change the organization owner with owner role', async () => {
            const ownerUserId = createApp(UID_OWNER)
            await createOrg(
                ownerUserId,
                'FirstOrg',
                [UID_ADMIN],
                [],
                [],
                UID_OWNER
            )

            const setOrgOwner = ownerUserId
                .collection('organizations')
                .doc('FirstOrg')
                .update({
                    ownerUserId: UID_ADMIN,
                })
            await assertSucceeds(setOrgOwner)

            const setBackOrgOwner = ownerUserId
                .collection('organizations')
                .doc('FirstOrg')
                .update({
                    ownerUserId: UID_OWNER,
                })
            await assertFails(setBackOrgOwner)
        })

        it('cannot delete an organization directly with owner role (done by the deleteOrganization function)', async () => {
            const ownerApp = createApp(UID_OWNER)
            await createOrg(ownerApp, 'FirstOrg', [], [], [], UID_OWNER)

            const deleteOrg = ownerApp
                .collection('organizations')
                .doc('FirstOrg')
                .delete()
            await assertFails(deleteOrg)
        })
    })

    describe('Organization/create', () => {
        it('can create an organization as its owner', async () => {
            const app = createApp(UID_OWNER)

            const createOrganization = app
                .collection('organizations')
                .doc('NewOrg')
                .set({
                    name: 'NewOrg',
                    ownerUserId: UID_OWNER,
                    adminUserIds: [UID_OWNER],
                    editorUserIds: [UID_OWNER],
                    viewerUserIds: [UID_OWNER],
                })
            await assertSucceeds(createOrganization)
        })

        it('cannot create an organization owned by someone else', async () => {
            const app = createApp(UID_ADMIN)

            const createOrganization = app
                .collection('organizations')
                .doc('NewOrg')
                .set({
                    name: 'NewOrg',
                    ownerUserId: UID_OWNER,
                    adminUserIds: [UID_ADMIN],
                    editorUserIds: [UID_ADMIN],
                    viewerUserIds: [UID_ADMIN],
                })
            await assertFails(createOrganization)
        })

        it('cannot recreate a deleted organization with a stale merge write', async () => {
            const app = createApp(UID_ADMIN)

            // e.g. a rename from a tab opened before the organization was deleted
            const staleRename = app
                .collection('organizations')
                .doc('DeletedOrg')
                .set({ name: 'Renamed' }, { merge: true })
            await assertFails(staleRename)
        })
    })

    describe('invites', () => {
        it('project owner can create & delete a new invite', async () => {
            const ownerUserId = createApp(UID_OWNER)
            const project = await createProject(
                ownerUserId,
                'First project',
                UID_OWNER
            )

            const invite = ownerUserId.collection('invites').add({
                projectId: project.id,
                destinationUserInfo: emailOf(UID_ADMIN),
                originUserId: UID_OWNER,
            })

            const inviteSnapshot = await assertSucceeds(invite)

            const deleteInvite = ownerUserId
                .collection('invites')
                .doc(inviteSnapshot.id)
                .delete()

            await assertSucceeds(deleteInvite)
        })

        it('destination user can get an invite but not another person', async () => {
            const ownerApp = createApp(UID_OWNER)
            const adminApp = createApp(UID_ADMIN)
            const strangerApp = createApp(UID_VIEWER)
            const project = await createProject(
                ownerApp,
                'First project',
                UID_OWNER
            )

            const invite = await ownerApp.collection('invites').add({
                projectId: project.id,
                destinationUserInfo: emailOf(UID_ADMIN),
                originUserId: UID_OWNER,
            })
            const inviteId = invite.id

            const getInvite = adminApp.collection('invites').doc(inviteId).get()
            await assertSucceeds(getInvite)

            const getInviteStranger = strangerApp
                .collection('invites')
                .doc(inviteId)
                .get()

            await assertFails(getInviteStranger)
        })

        it('a missing (cancelled) invite reads as not existing, not denied', async () => {
            const strangerApp = createApp(UID_VIEWER)

            const getMissing = strangerApp
                .collection('invites')
                .doc('missing-invite')
                .get()

            const snapshot = await assertSucceeds(getMissing)
            expect(snapshot.exists).toBe(false)
        })

        it('project admin can list the project invites, not another random user', async () => {
            const ownerApp = createApp(UID_OWNER)
            const strangerApp = createApp(UID_VIEWER)
            const project = await createProject(
                ownerApp,
                'First project',
                UID_OWNER
            )

            await ownerApp.collection('invites').add({
                projectId: project.id,
                destinationUserInfo: emailOf(UID_ADMIN),
                originUserId: UID_OWNER,
            })
            await ownerApp.collection('invites').add({
                projectId: project.id,
                destinationUserInfo: emailOf(UID_ANOTHER_ADMIN),
                originUserId: UID_OWNER,
            })

            const listInvites = ownerApp
                .collection('invites')
                .where('projectId', '==', project.id)
                .get()
            const invites = await assertSucceeds(listInvites)
            expect(invites.docs.length).toEqual(2)

            const getInvitesStranger = strangerApp
                .collection('invites')
                .where('projectId', '==', project.id)
                .get()

            await assertFails(getInvitesStranger)
        })

        it('organization admin and owner can create & list & delete organization invites', async () => {
            const ownerApp = createApp(UID_OWNER)
            const adminApp = createApp(UID_ADMIN)
            await createOrg(
                ownerApp,
                'FirstOrg',
                [],
                [],
                [UID_ADMIN, UID_OWNER],
                UID_OWNER
            )

            const invite1 = ownerApp.collection('invites').add({
                organizationId: 'FirstOrg',
                destinationUserInfo: emailOf(UID_VIEWER),
                originUserId: UID_OWNER,
                role: 'Viewer',
            })
            const invite2 = adminApp.collection('invites').add({
                organizationId: 'FirstOrg',
                destinationUserInfo: emailOf(UID_ANOTHER_ADMIN),
                originUserId: UID_ADMIN,
                role: 'Admin',
            })

            const invitation1 = await assertSucceeds(invite1)
            const invitation2 = await assertSucceeds(invite2)

            const del1 = ownerApp
                .collection('invites')
                .doc(invitation1.id)
                .delete()
            const del2 = ownerApp
                .collection('invites')
                .doc(invitation2.id)
                .delete()

            await assertSucceeds(del1)
            await assertSucceeds(del2)
        })

        it('organization admin and owner can list organization invites', async () => {
            const ownerApp = createApp(UID_OWNER)
            const adminApp = createApp(UID_ADMIN)
            await createOrg(
                ownerApp,
                'FirstOrg',
                [UID_ADMIN, UID_OWNER],
                [UID_ADMIN, UID_OWNER],
                [UID_ADMIN, UID_OWNER],
                UID_OWNER
            )

            await ownerApp.collection('invites').add({
                organizationId: 'FirstOrg',
                destinationUserInfo: emailOf(UID_VIEWER),
                originUserId: UID_OWNER,
                role: 'Viewer',
            })
            await adminApp.collection('invites').add({
                organizationId: 'FirstOrg',
                destinationUserInfo: emailOf(UID_ANOTHER_ADMIN),
                originUserId: UID_ADMIN,
                role: 'Admin',
            })

            const listAdmin = adminApp
                .collection('invites')
                .where('organizationId', '==', 'FirstOrg')
                .get()

            const listAdminResult = await assertSucceeds(listAdmin)
            expect(listAdminResult.docs.length).toEqual(2)

            const listOwner = ownerApp
                .collection('invites')
                .where('organizationId', '==', 'FirstOrg')
                .get()
            const listOwnerResult = await assertSucceeds(listOwner)
            expect(listOwnerResult.docs.length).toEqual(2)
        })

        it('organization editors cannot create/delete organization invites', async () => {
            const ownerApp = createApp(UID_OWNER)
            const editorApp = createApp(UID_EDITOR)
            await createOrg(
                ownerApp,
                'FirstOrg',
                [UID_VIEWER],
                [UID_EDITOR],
                [UID_OWNER],
                UID_OWNER
            )

            const invite = await ownerApp.collection('invites').add({
                organizationId: 'FirstOrg',
                destinationUserInfo: emailOf(UID_ADMIN),
                originUserId: UID_OWNER,
                role: 'Viewer',
            })

            const createInviteFromEditor = editorApp.collection('invites').add({
                organizationId: 'FirstOrg',
                destinationUserInfo: emailOf(UID_ADMIN),
                originUserId: UID_EDITOR,
                role: 'Viewer',
            })

            await assertFails(createInviteFromEditor)

            const del2 = editorApp.collection('invites').doc(invite.id).delete()
            await assertFails(del2)
        })

        it('organization viewers cannot create/delete organization invites', async () => {
            const ownerApp = createApp(UID_OWNER)
            const viewerApp = createApp(UID_VIEWER)
            await createOrg(
                ownerApp,
                'FirstOrg',
                [UID_VIEWER],
                [UID_EDITOR],
                [UID_OWNER],
                UID_OWNER
            )

            const invite = await ownerApp.collection('invites').add({
                organizationId: 'FirstOrg',
                destinationUserInfo: emailOf(UID_ADMIN),
                originUserId: UID_OWNER,
                role: 'Viewer',
            })

            const createInviteFromViewer = viewerApp.collection('invites').add({
                organizationId: 'FirstOrg',
                destinationUserInfo: emailOf(UID_ADMIN),
                originUserId: UID_VIEWER,
                role: 'Viewer',
            })
            await assertFails(createInviteFromViewer)

            const del1 = viewerApp.collection('invites').doc(invite.id).delete()
            await assertFails(del1)
        })

        it('organization viewers & editors can list organization invites', async () => {
            const ownerApp = createApp(UID_OWNER)
            const viewerApp = createApp(UID_VIEWER)
            const editorApp = createApp(UID_EDITOR)
            await createOrg(
                ownerApp,
                'FirstOrg',
                [UID_VIEWER, UID_EDITOR],
                [UID_EDITOR],
                [UID_OWNER],
                UID_OWNER
            )

            await ownerApp.collection('invites').add({
                organizationId: 'FirstOrg',
                destinationUserInfo: emailOf(UID_ADMIN),
                originUserId: UID_OWNER,
                role: 'Viewer',
            })
            await ownerApp.collection('invites').add({
                organizationId: 'FirstOrg',
                destinationUserInfo: emailOf(UID_OWNER),
                originUserId: UID_OWNER,
                role: 'Viewer',
            })

            const listFromViewer = viewerApp
                .collection('invites')
                .where('organizationId', '==', 'FirstOrg')
                .get()
            const listFromEditor = editorApp
                .collection('invites')
                .where('organizationId', '==', 'FirstOrg')
                .get()

            const invitesListFromViewer = await assertSucceeds(listFromViewer)
            const invitesListFromEditor = await assertSucceeds(listFromEditor)
            expect(invitesListFromViewer.docs.length).toEqual(2)
            expect(invitesListFromEditor.docs.length).toEqual(2)
        })

        it('a user cannot create an invite for an organization he is not admin of', async () => {
            const ownerApp = createApp(UID_OWNER)
            const strangerApp = createApp(UID_ANOTHER_ADMIN)
            await createOrg(
                ownerApp,
                'FirstOrg',
                [],
                [],
                [UID_OWNER],
                UID_OWNER
            )

            const newInvite = strangerApp.collection('invites').add({
                organizationId: 'FirstOrg',
                destinationUserInfo: emailOf(UID_ADMIN),
                originUserId: UID_ANOTHER_ADMIN,
                role: 'Viewer',
            })

            await assertFails(newInvite)
        })

        it('an invite cannot target both a project and an organization', async () => {
            // Owner of the project and admin of the organization: each
            // target alone would be allowed
            const ownerApp = createApp(UID_OWNER)
            await createOrg(
                ownerApp,
                'FirstOrg',
                [],
                [],
                [UID_OWNER],
                UID_OWNER
            )
            const project = await createProject(
                ownerApp,
                'First project',
                UID_OWNER
            )
            const invite = (fields) =>
                ownerApp.collection('invites').add({
                    projectId: project.id,
                    organizationId: 'FirstOrg',
                    destinationUserInfo: emailOf(UID_ADMIN),
                    originUserId: UID_OWNER,
                    ...fields,
                })

            await assertFails(invite({}))
            await assertFails(invite({ role: 'Viewer' }))
        })

        it('an organization admin can only invite as Viewer, Editor or Admin', async () => {
            const adminApp = createApp(UID_ADMIN)
            await createOrg(
                adminApp,
                'FirstOrg',
                [],
                [],
                [UID_ADMIN],
                UID_OWNER
            )
            const invite = (role) =>
                adminApp.collection('invites').add({
                    organizationId: 'FirstOrg',
                    destinationUserInfo: emailOf(UID_VIEWER),
                    originUserId: UID_ADMIN,
                    role,
                })

            await assertSucceeds(invite('Editor'))
            await assertFails(invite('Owner'))
            await assertFails(invite(null))
        })

        it('anonymous or unverified users cannot create invites', async () => {
            const project = await createProject(
                createApp(UID_OWNER),
                'Own',
                UID_OWNER
            )
            const invite = (token) =>
                createApp(UID_OWNER, token)
                    .collection('invites')
                    .add({
                        projectId: project.id,
                        destinationUserInfo: emailOf(UID_ADMIN),
                        originUserId: UID_OWNER,
                    })

            await assertFails(invite({ email_verified: false }))
            await assertFails(
                invite({ firebase: { sign_in_provider: 'anonymous' } })
            )
            await assertSucceeds(
                invite({
                    email_verified: false,
                    email: null,
                    phone_number: '+33600000000',
                    firebase: { sign_in_provider: 'phone' },
                })
            )
        })

        it('only a verified invitee can read the invite', async () => {
            const ownerApp = createApp(UID_OWNER)
            const project = await createProject(ownerApp, 'Own', UID_OWNER)
            const invite = await ownerApp.collection('invites').add({
                projectId: project.id,
                destinationUserInfo: emailOf(UID_ADMIN),
                originUserId: UID_OWNER,
            })
            const read = (token) =>
                createApp(UID_ADMIN, token)
                    .collection('invites')
                    .doc(invite.id)
                    .get()

            await assertSucceeds(read({}))
            await assertFails(read({ email_verified: false }))
        })

        it('an invite must have one valid destination email and the creator as origin', async () => {
            const ownerApp = createApp(UID_OWNER)
            const project = await createProject(
                ownerApp,
                'First project',
                UID_OWNER
            )
            const invite = (fields) =>
                ownerApp.collection('invites').add({
                    projectId: project.id,
                    destinationUserInfo: emailOf(UID_ADMIN),
                    originUserId: UID_OWNER,
                    originUserName: null,
                    status: 'new',
                    createdAt: firebase.firestore.FieldValue.serverTimestamp(),
                    updatedAt: firebase.firestore.FieldValue.serverTimestamp(),
                    ...fields,
                })

            await assertSucceeds(invite({}))
            await assertSucceeds(invite({ projectName: 'x'.repeat(1000) }))
            for (const destinationUserInfo of [
                'a@example.com,b@example.com',
                'admin',
                'Admin@Example.com',
                `a${String.fromCodePoint(0xa0)}b@example.com`,
                `a@example.com${String.fromCodePoint(0x2028)}`,
                null,
            ]) {
                await assertFails(invite({ destinationUserInfo }))
            }
            await assertFails(invite({ originUserId: UID_ADMIN }))
            await assertFails(invite({ status: 'emailSent' }))
            await assertFails(invite({ updatedAt: 'x' }))
            await assertFails(invite({ role: 'Admin' }))
            await assertFails(invite({ projectId: null }))
            await assertFails(invite({ projectName: 'x'.repeat(1001) }))
            await assertFails(invite({ unexpected: true }))
        })
    })

    describe('Projects rules', () => {
        it('can create a project if logged in', async () => {
            const app = createApp()

            const project = createProject(app, 'First project', UID_VIEWER)
            await assertSucceeds(project)
        })

        it('can delete existing votes if owner', async () => {
            const app = createApp(UID_VIEWER)
            const project = await createProject(
                app,
                'First project',
                UID_VIEWER
            )
            const projectId = project.id
            await addFullDataToProject(app, projectId, UID_VIEWER)

            // Check userVotes
            const userVotes = await app
                .collection('projects')
                .doc(projectId)
                .collection('userVotes')
                .get()
            const results = await assertSucceeds(userVotes)
            expect(results.docs.length).toEqual(1)
            for (const doc of results.docs) {
                const deleteUserVote = app
                    .collection('projects')
                    .doc(projectId)
                    .collection('userVotes')
                    .doc(doc.id)
                    .delete()
                await assertSucceeds(deleteUserVote)
            }

            // Check sessionVotes
            const sessionVotes = await app
                .collection('projects')
                .doc(projectId)
                .collection('sessionVotes')
                .get()
            const results2 = await assertSucceeds(sessionVotes)
            expect(results2.docs.length).toEqual(1)
            for (const doc of results2.docs) {
                const deleteVote = app
                    .collection('projects')
                    .doc(projectId)
                    .collection('sessionVotes')
                    .doc(doc.id)
                    .delete()
                await assertSucceeds(deleteVote)
            }
        })

        it('cannot delete existing votes if anonymous but can if member', async () => {
            const adminApp = createApp(UID_ADMIN)
            const viewerApp = createApp(UID_VIEWER)
            const anotherApp = createApp(UID_ANOTHER_ADMIN)
            const project = await createProject(
                adminApp,
                'First project',
                UID_ADMIN
            )
            const projectId = project.id
            await addFullDataToProject(adminApp, projectId, UID_ADMIN)

            // As the functions do when an invite is accepted
            await testEnv.withSecurityRulesDisabled((context) =>
                context
                    .firestore()
                    .collection('projects')
                    .doc(projectId)
                    .update({ members: [UID_ADMIN, UID_VIEWER] })
            )

            // Check userVotes
            const userVotes = await viewerApp
                .collection('projects')
                .doc(projectId)
                .collection('userVotes')
                .get()
            const results = await assertSucceeds(userVotes)
            expect(results.docs.length).toEqual(1)
            for (const doc of results.docs) {
                const deleteUserVote = viewerApp
                    .collection('projects')
                    .doc(projectId)
                    .collection('userVotes')
                    .doc(doc.id)
                    .delete()
                await assertSucceeds(deleteUserVote)
                const deleteUserVote2 = anotherApp
                    .collection('projects')
                    .doc(projectId)
                    .collection('userVotes')
                    .doc(doc.id)
                    .delete()
                await assertFails(deleteUserVote2)
            }

            // Check sessionVotes
            const sessionVotes = await viewerApp
                .collection('projects')
                .doc(projectId)
                .collection('sessionVotes')
                .get()
            const results2 = await assertSucceeds(sessionVotes)
            expect(results2.docs.length).toEqual(1)
            for (const doc of results2.docs) {
                const deleteVote = viewerApp
                    .collection('projects')
                    .doc(projectId)
                    .collection('sessionVotes')
                    .doc(doc.id)
                    .delete()
                await assertSucceeds(deleteVote)
                const deleteVote2 = anotherApp
                    .collection('projects')
                    .doc(projectId)
                    .collection('sessionVotes')
                    .doc(doc.id)
                    .delete()
                await assertFails(deleteVote2)
            }
        })
    })

    describe('Vote summary', () => {
        const summaryOf = (app, projectId) =>
            app.doc(`projects/${projectId}/private/voteSummary`)

        it('is only readable by the event members and the organization viewers', async () => {
            await createOrg(null, 'orgOfSummary', [UID_VIEWER])
            const eventId = 'eventWithSummary'
            await testEnv.withSecurityRulesDisabled(async (context) => {
                const db = context.firestore()
                await db.doc(`projects/${eventId}`).set({
                    owner: UID_OWNER,
                    members: [UID_OWNER],
                    organizationId: 'orgOfSummary',
                })
                await summaryOf(db, eventId).set({ summary: '{}' })
            })

            await assertSucceeds(summaryOf(createApp(UID_OWNER), eventId).get())
            await assertSucceeds(
                summaryOf(createApp(UID_VIEWER), eventId).get()
            )
            await assertFails(
                summaryOf(createApp(UID_ANOTHER_ADMIN), eventId).get()
            )
            await assertFails(
                summaryOf(
                    testEnv.unauthenticatedContext().firestore(),
                    eventId
                ).get()
            )
            await assertFails(
                summaryOf(createApp(UID_VIEWER), eventId).delete()
            )
            // Resetting the votes
            await assertSucceeds(
                summaryOf(createApp(UID_OWNER), eventId).delete()
            )
        })
    })

    describe('Super admins rules', () => {
        it('cannot list or read projects if not super admin', async () => {
            const app = createApp()

            await seedProject('First project', UID_VIEWER)
            await seedProject('Second project with another user', UID_ADMIN)

            const listOrg = app.collection('projects').get()

            await assertFails(listOrg)
        })
        it('cannot get or create a super admin', async () => {
            const app = createApp(UID_ADMIN)

            await seedProject('First project', UID_VIEWER)
            await seedProject('Second project with another user', UID_EDITOR)

            const superAdminCreationRequest = createSuperAdmin(app, UID_ADMIN)
            await assertFails(superAdminCreationRequest)

            const readSuperAdmin = app
                .collection('admins/users/admins')
                .doc(UID_ADMIN)
                .get()

            await assertFails(readSuperAdmin)
        })

        describe('counts (aggregation queries)', () => {
            const PROJECT_ID = 'countedProject'
            const UID_SUPER_ADMIN = 'superAdminUserId'

            // The super-admin app counts with getCountFromServer, which needs
            // the same list permission as loading the documents.
            const countOf = (app, subCollection) =>
                getCountFromServer(
                    modularCollection(
                        // collection() accepts the compat instance
                        app,
                        'projects',
                        PROJECT_ID,
                        subCollection
                    )
                ).then((snapshot) => snapshot.data().count)

            beforeEach(async () => {
                await testEnv.withSecurityRulesDisabled(async (context) => {
                    const db = context.firestore()
                    await addUserToAdmins(db, UID_SUPER_ADMIN)
                    const project = db.collection('projects').doc(PROJECT_ID)
                    await project.set({
                        name: 'Counted project',
                        owner: UID_OWNER,
                        members: [UID_OWNER],
                    })
                    for (const userId of [UID_VIEWER, UID_EDITOR, UID_ADMIN]) {
                        await project.collection('userVotes').add({
                            userId,
                            projectId: PROJECT_ID,
                            voteItemId: 'toto',
                            status: 'active',
                        })
                    }
                    await project.collection('userVotes').add({
                        userId: UID_VIEWER,
                        projectId: PROJECT_ID,
                        voteItemId: 'toto',
                        status: 'deleted',
                    })
                    await project.collection('speakers').add({ name: 'A' })
                    await project.collection('speakers').add({ name: 'B' })
                })
            })

            it('lets a super admin count the votes and speakers of any project', async () => {
                const app = createApp(UID_SUPER_ADMIN)

                // Same numbers as loading every document (deleted votes included)
                expect(await assertSucceeds(countOf(app, 'userVotes'))).toBe(4)
                const votes = await assertSucceeds(
                    app
                        .collection('projects')
                        .doc(PROJECT_ID)
                        .collection('userVotes')
                        .get()
                )
                expect(votes.size).toBe(4)
                // Speakers are public: this checks the count, not the rule
                expect(await assertSucceeds(countOf(app, 'speakers'))).toBe(2)
            })

            it('lets the project owner count its votes', async () => {
                const app = createApp(UID_OWNER)

                expect(await assertSucceeds(countOf(app, 'userVotes'))).toBe(4)
            })

            it('does not let another user count the votes', async () => {
                const app = createApp(UID_ANOTHER_ADMIN)

                await assertFails(countOf(app, 'userVotes'))
            })
        })
    })
})
