import { trpcClient } from '../main.tsx'

export type GoalView = Awaited<ReturnType<typeof trpcClient.goalsAreas.listGoals.query>>[number]
export type AreaView = Awaited<ReturnType<typeof trpcClient.goalsAreas.listAreas.query>>[number]
export type ProjectHierarchyView = Awaited<ReturnType<typeof trpcClient.goalsAreas.listGoals.query>>[number]['projects'][number]
export type GoalStatus = GoalView['status']
export type AreaStatus = AreaView['status']
