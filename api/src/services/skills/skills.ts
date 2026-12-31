import { UserInputError } from '@cedarjs/graphql-server'

import {
  collectInstalledSkills,
  updateSkillDirectory,
} from 'src/lib/installedSkills'
import {
  collectInstalledMcpServers,
  deleteLocalMcpServer as deleteMcpServer,
  saveLocalMcpServer as saveMcpServer,
  syncLocalMcpServer as syncMcpServer,
  testLocalMcpServer as testMcpServer,
  toggleLocalMcpServer as toggleMcpServer,
  type SaveLocalMcpServerInput,
} from 'src/lib/localMcpServers'
import { collectInstalledPlugins } from 'src/lib/localPlugins'

const listSkills = () => collectInstalledSkills()

export const installedSkills = () => listSkills()

export const installedPlugins = () => collectInstalledPlugins()

export const installedMcpServers = () => collectInstalledMcpServers()

export const saveLocalMcpServer = ({
  input,
}: {
  input: SaveLocalMcpServerInput
}) => saveMcpServer(input)

export const toggleLocalMcpServer = ({
  id,
  enabled,
}: {
  id: string
  enabled: boolean
}) => toggleMcpServer({ id, enabled })

export const deleteLocalMcpServer = ({ id }: { id: string }) =>
  deleteMcpServer({ id })

export const syncLocalMcpServer = ({
  id,
  targetAgent,
  targetName,
}: {
  id: string
  targetAgent: string
  targetName?: string | null
}) => syncMcpServer({ id, targetAgent, targetName })

export const testLocalMcpServer = ({ id }: { id: string }) =>
  testMcpServer({ id })

export const updateInstalledSkill = async ({ id }: { id: string }) => {
  const current = listSkills().find((skill) => skill.id === id)
  if (!current) throw new UserInputError('技能不存在')
  const message = await updateSkillDirectory(current)
  const refreshed = listSkills().find((skill) => skill.id === id) || current
  return { skill: refreshed, message }
}
