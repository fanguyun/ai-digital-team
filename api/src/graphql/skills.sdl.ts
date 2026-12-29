export const schema = gql`
  type InstalledSkill {
    id: ID!
    name: String!
    description: String!
    source: String!
    tags: [String!]!
    path: String!
    updatedAt: DateTime!
    updatable: Boolean!
    body: String!
    codexEnabled: Boolean!
    dshEnabled: Boolean!
    agyEnabled: Boolean!
  }

  type InstalledPlugin {
    id: ID!
    name: String!
    displayName: String!
    agent: String!
    enabled: Boolean!
    version: String!
    source: String!
    description: String!
    tags: [String!]!
    path: String!
    capabilities: [String!]!
    skillNames: [String!]!
    readme: String!
    updatedAt: DateTime!
  }

  type UpdateInstalledSkillResult {
    skill: InstalledSkill!
    message: String!
  }

  type Query {
    installedSkills: [InstalledSkill!]! @requireAuth
    installedPlugins: [InstalledPlugin!]! @requireAuth
  }

  type Mutation {
    updateInstalledSkill(id: ID!): UpdateInstalledSkillResult! @requireAuth
  }
`
