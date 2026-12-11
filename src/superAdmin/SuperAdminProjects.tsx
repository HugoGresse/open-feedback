import { type DateRange, useProjects } from './hooks/useProjects.ts'
import { FirestoreQueryLoaderAndErrorDisplay } from './FirestoreQueryLoaderAndErrorDisplay.tsx'
import { getInitialDateRanges } from './utils/getYearsFilters.ts'
import { Box, Button } from '@mui/material'
import { useState } from 'react'
import {
    DataGrid,
    type GridColDef,
    type GridLocaleText,
} from '@mui/x-data-grid'
import { useExtraProjectsInfo } from './hooks/useExtraProjectsInfo.ts'
import type { Project, ProjectExtraInfo } from './type.ts'
import { formatCount } from './utils/formatCount.ts'

/**
 * Show last projects created with:
 * - user email
 * - organization name
 * - project name
 * - speaker count
 * - vote count
 * - vote date
 *
 * @constructor
 */
// The row count as MUI X v8 wrote it: v9 adds thousands separators
const localeText: Partial<GridLocaleText> = {
    paginationDisplayedRows: ({ from, to, count }) =>
        `${from}–${to} of ${count !== -1 ? count : `more than ${to}`}`,
}

export const SuperAdminProjects = () => {
    const [dateRanges] = useState<DateRange[]>(getInitialDateRanges())
    const [selectedDateRange, setSelectedDateRange] = useState<DateRange>(
        dateRanges[0]
    )
    const projects = useProjects(selectedDateRange)
    const extraInfos = useExtraProjectsInfo(projects.data || [])

    const columns: GridColDef<Project & ProjectExtraInfo>[] = [
        {
            field: 'name',
            headerName: 'Name',
            width: 200,
        },
        {
            field: 'orgName',
            headerName: 'Organization',
            width: 150,
        },
        {
            field: 'dateCreated',
            headerName: 'Date created',
            width: 150,
        },
        {
            field: 'dateVote',
            headerName: 'Date vote',
            width: 150,
        },
        {
            field: 'voteCount',
            headerName: 'Votes',
            type: 'number',
            valueFormatter: formatCount,
            width: 110,
        },
        {
            field: 'speakerCount',
            headerName: 'Speaker count',
            type: 'number',
            valueFormatter: formatCount,
            width: 160,
        },
        {
            field: 'email',
            headerName: 'Email',
            width: 160,
        },
        {
            field: 'link',
            headerName: 'Link',
            width: 160,
        },
    ]

    const rows = (projects.data || []).map((project: Project) => {
        return {
            id: project.id,
            name: project.name,
            owner: project.owner,
            createdAt: project.createdAt,
            setupType: project.setupType,
            orgName: extraInfos.organizations[project.organizationId || 0],
            dateCreated: extraInfos.projects[project.id]?.dateCreated,
            dateVote: extraInfos.projects[project.id]?.dateVote,
            voteCount: extraInfos.projects[project.id]?.voteCount,
            speakerCount: extraInfos.projects[project.id]?.speakerCount,
            email: extraInfos.users[project.owner]?.email,
            link: extraInfos.projects[project.id]?.link,
        }
    })

    return (
        <Box
            sx={{
                flex: 1,
                display: 'flex',
                flexDirection: 'column',
                paddingLeft: 5,
                paddingRight: 5,
                boxSizing: 'content-box',
            }}
        >
            <FirestoreQueryLoaderAndErrorDisplay hookResult={projects} />

            <Box>
                {dateRanges.map((range) => (
                    <Button
                        key={range.name}
                        onClick={() => setSelectedDateRange(range)}
                        variant={
                            selectedDateRange?.name === range.name
                                ? 'contained'
                                : 'outlined'
                        }
                    >
                        {range.name}
                    </Button>
                ))}
            </Box>

            <Box sx={{ height: '90vh', width: '90vw' }}>
                <DataGrid
                    rows={rows}
                    columns={columns}
                    initialState={{
                        pagination: {
                            paginationModel: {
                                pageSize: 100,
                            },
                        },
                    }}
                    pageSizeOptions={[100]}
                    localeText={localeText}
                    disableRowSelectionOnClick
                />
            </Box>
        </Box>
    )
}
