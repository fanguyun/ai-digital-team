import { Prisma } from "src/lib/db"
import { MergePrismaWithSdlTypes, MakeRelationsOptional } from '@cedarjs/api'
import { TaskRun as PrismaTaskRun, RagKnowledgeConfig as PrismaRagKnowledgeConfig, User as PrismaUser, AuthSession as PrismaAuthSession, TaskEvent as PrismaTaskEvent, RemoteApp as PrismaRemoteApp, RoleEvaluation as PrismaRoleEvaluation, WorkspaceProject as PrismaWorkspaceProject, Task as PrismaTask, TaskArtifact as PrismaTaskArtifact, TaskImage as PrismaTaskImage, KnowledgePublication as PrismaKnowledgePublication, TaskTemplate as PrismaTaskTemplate, TaskWorkflow as PrismaTaskWorkflow, WorkflowStep as PrismaWorkflowStep, WorkflowAttempt as PrismaWorkflowAttempt, WorkflowTemplate as PrismaWorkflowTemplate, OpsPreset as PrismaOpsPreset, RunbookRun as PrismaRunbookRun, CalendarTodo as PrismaCalendarTodo, CalendarEventBinding as PrismaCalendarEventBinding, Scenario as PrismaScenario, ScenarioMessage as PrismaScenarioMessage } from 'src/lib/db'
import { GraphQLResolveInfo, GraphQLScalarType, GraphQLScalarTypeConfig } from 'graphql';
import { CedarGraphQLContext } from '@cedarjs/graphql-server/dist/types';
export type Maybe<T> = T | null;
export type InputMaybe<T> = Maybe<T>;
export type Exact<T extends { [key: string]: unknown }> = { [K in keyof T]: T[K] };
export type MakeOptional<T, K extends keyof T> = Omit<T, K> & { [SubKey in K]?: Maybe<T[SubKey]> };
export type MakeMaybe<T, K extends keyof T> = Omit<T, K> & { [SubKey in K]: Maybe<T[SubKey]> };
export type MakeEmpty<T extends { [key: string]: unknown }, K extends keyof T> = { [_ in K]?: never };
export type Incremental<T> = T | { [P in keyof T]?: P extends ' $fragmentName' | '__typename' ? T[P] : never };
export type ResolverFn<TResult, TParent, TContext, TArgs> = (
      args?: TArgs,
      obj?: { root: TParent; context: TContext; info: GraphQLResolveInfo }
    ) => TResult | Promise<TResult>
export type Omit<T, K extends keyof T> = Pick<T, Exclude<keyof T, K>>;
export type RequireFields<T, K extends keyof T> = Omit<T, K> & { [P in K]-?: NonNullable<T[P]> };
export type OptArgsResolverFn<TResult, TParent = {}, TContext = {}, TArgs = {}> = (
      args?: TArgs,
      obj?: { root: TParent; context: TContext; info: GraphQLResolveInfo }
    ) => TResult | Promise<TResult>

    export type RequiredResolverFn<TResult, TParent = {}, TContext = {}, TArgs = {}> = (
      args: TArgs,
      obj: { root: TParent; context: TContext; info: GraphQLResolveInfo }
    ) => TResult | Promise<TResult>
/** All built-in and custom scalars, mapped to their actual values */
export type Scalars = {
  ID: { input: string; output: string; }
  String: { input: string; output: string; }
  Boolean: { input: boolean; output: boolean; }
  Int: { input: number; output: number; }
  Float: { input: number; output: number; }
  BigInt: { input: number; output: number; }
  Byte: { input: Uint8Array; output: Uint8Array; }
  Date: { input: Date | string; output: Date | string; }
  DateTime: { input: Date | string; output: Date | string; }
  File: { input: File; output: File; }
  JSON: { input: Prisma.JsonValue; output: Prisma.JsonValue; }
  JSONObject: { input: Prisma.JsonObject; output: Prisma.JsonObject; }
  Time: { input: Date | string; output: Date | string; }
};

export type ActiveTaskRun = {
  __typename?: 'ActiveTaskRun';
  currentStage: TaskRunStage;
  id: Scalars['ID']['output'];
  primaryAgent: Scalars['String']['output'];
  status: TaskRunStatus;
  taskId?: Maybe<Scalars['ID']['output']>;
  title: Scalars['String']['output'];
  updatedAt: Scalars['DateTime']['output'];
};

export type AddTaskArtifactInput = {
  kind?: InputMaybe<Scalars['String']['input']>;
  label?: InputMaybe<Scalars['String']['input']>;
  path: Scalars['String']['input'];
};

export type AgentCapabilityHealth = {
  __typename?: 'AgentCapabilityHealth';
  agentInstalled: Scalars['Boolean']['output'];
  assessment: Scalars['String']['output'];
  missingOptionalSkills: Array<Scalars['String']['output']>;
  missingRequiredSkills: Array<Scalars['String']['output']>;
  missingRequiredTools: Array<Scalars['String']['output']>;
  name: Scalars['String']['output'];
  optionalSkills: Array<CapabilitySkillCheck>;
  platformSupported: Scalars['Boolean']['output'];
  requiredSkills: Array<CapabilitySkillCheck>;
  requiredTools: Array<CapabilityToolCheck>;
  slug: Scalars['String']['output'];
  status: Scalars['String']['output'];
  suggestions: Array<Scalars['String']['output']>;
  unboundRequiredSkills: Array<Scalars['String']['output']>;
};

export type AgentRuntimeMetric = {
  __typename?: 'AgentRuntimeMetric';
  agent: Scalars['String']['output'];
  cachedTokenCoverage: RuntimeMetricCoverage;
  cachedTokens: Scalars['Float']['output'];
  firstTaskAt?: Maybe<Scalars['DateTime']['output']>;
  inputTokenCoverage: RuntimeMetricCoverage;
  inputTokens: Scalars['Float']['output'];
  lastTaskAt?: Maybe<Scalars['DateTime']['output']>;
  latestModelId?: Maybe<Scalars['String']['output']>;
  outputTokenCoverage: RuntimeMetricCoverage;
  outputTokens: Scalars['Float']['output'];
  queuedCount: Scalars['Int']['output'];
  runningCount: Scalars['Int']['output'];
  totalTokenCoverage: RuntimeMetricCoverage;
  totalTokens: Scalars['Float']['output'];
  trackedWorkCount: Scalars['Int']['output'];
  waitingCount: Scalars['Int']['output'];
  workCount: Scalars['Int']['output'];
};

export type AppendTaskEventInput = {
  agent: Scalars['String']['input'];
  cachedTokens?: InputMaybe<Scalars['Int']['input']>;
  eventType: Scalars['String']['input'];
  evidence?: InputMaybe<Scalars['JSON']['input']>;
  idempotencyKey: Scalars['String']['input'];
  inputTokens?: InputMaybe<Scalars['Int']['input']>;
  modelId?: InputMaybe<Scalars['String']['input']>;
  outputTokens?: InputMaybe<Scalars['Int']['input']>;
  skills?: InputMaybe<Array<Scalars['String']['input']>>;
  stage: TaskRunStage;
  status?: InputMaybe<TaskRunStatus>;
  summary: Scalars['String']['input'];
};

export type AppendTaskEventResult = {
  __typename?: 'AppendTaskEventResult';
  duplicate: Scalars['Boolean']['output'];
  event: TaskEvent;
  taskRun: TaskRun;
};

export type AutomationItem = {
  __typename?: 'AutomationItem';
  agentSlug: Scalars['String']['output'];
  alertKind?: Maybe<Scalars['String']['output']>;
  alertMessage?: Maybe<Scalars['String']['output']>;
  configPath?: Maybe<Scalars['String']['output']>;
  cwdPath?: Maybe<Scalars['String']['output']>;
  description: Scalars['String']['output'];
  editable: Scalars['Boolean']['output'];
  enabled: Scalars['Boolean']['output'];
  expectedLastRunAt?: Maybe<Scalars['DateTime']['output']>;
  fallbackTool?: Maybe<Scalars['String']['output']>;
  id: Scalars['ID']['output'];
  lastRunAt?: Maybe<Scalars['DateTime']['output']>;
  lastRunId?: Maybe<Scalars['ID']['output']>;
  lastRunStatus?: Maybe<Scalars['String']['output']>;
  lastTaskId?: Maybe<Scalars['ID']['output']>;
  name: Scalars['String']['output'];
  projectId?: Maybe<Scalars['ID']['output']>;
  projectName?: Maybe<Scalars['String']['output']>;
  prompt: Scalars['String']['output'];
  readOnly: Scalars['Boolean']['output'];
  scenarioId?: Maybe<Scalars['ID']['output']>;
  scenarioKey?: Maybe<Scalars['String']['output']>;
  schedule: AutomationSchedule;
  skills: Array<Scalars['String']['output']>;
  source: Scalars['String']['output'];
  status: Scalars['String']['output'];
  targetThreadId?: Maybe<Scalars['String']['output']>;
  threadKey?: Maybe<Scalars['String']['output']>;
  tool: Scalars['String']['output'];
  updatedAt?: Maybe<Scalars['DateTime']['output']>;
};

export type AutomationOutputItem = {
  __typename?: 'AutomationOutputItem';
  content: Scalars['String']['output'];
  createdAt: Scalars['DateTime']['output'];
  id: Scalars['ID']['output'];
  origin: Scalars['String']['output'];
  preview: Scalars['String']['output'];
  runId?: Maybe<Scalars['ID']['output']>;
  status: Scalars['String']['output'];
  taskId?: Maybe<Scalars['ID']['output']>;
  threadKey?: Maybe<Scalars['String']['output']>;
  title: Scalars['String']['output'];
  tool: Scalars['String']['output'];
};

export type AutomationSchedule = {
  __typename?: 'AutomationSchedule';
  hour?: Maybe<Scalars['Int']['output']>;
  intervalHours?: Maybe<Scalars['Int']['output']>;
  kind: Scalars['String']['output'];
  minute?: Maybe<Scalars['Int']['output']>;
  rawExpression: Scalars['String']['output'];
  summary: Scalars['String']['output'];
  timezone?: Maybe<Scalars['String']['output']>;
  weekday?: Maybe<Scalars['Int']['output']>;
  weekdays: Array<Scalars['Int']['output']>;
};

export type CalendarBindingSummary = {
  __typename?: 'CalendarBindingSummary';
  agentSlug: Scalars['String']['output'];
  bindingMode: Scalars['String']['output'];
  eventId: Scalars['String']['output'];
  id: Scalars['ID']['output'];
  linkedTaskId?: Maybe<Scalars['String']['output']>;
  linkedTaskStatus?: Maybe<Scalars['String']['output']>;
  linkedTaskTitle?: Maybe<Scalars['String']['output']>;
  prompt: Scalars['String']['output'];
  tool: Scalars['String']['output'];
};

export type CalendarBridgeStatus = {
  __typename?: 'CalendarBridgeStatus';
  available: Scalars['Boolean']['output'];
  error?: Maybe<Scalars['String']['output']>;
  permission: Scalars['String']['output'];
};

export type CalendarDelegationResult = {
  __typename?: 'CalendarDelegationResult';
  agentSlug: Scalars['String']['output'];
  taskId: Scalars['ID']['output'];
  taskTitle: Scalars['String']['output'];
  tool: Scalars['String']['output'];
};

export type CalendarTodoItem = {
  __typename?: 'CalendarTodoItem';
  autoDispatchScenarioKey?: Maybe<Scalars['String']['output']>;
  calendarEventId?: Maybe<Scalars['String']['output']>;
  calendarId?: Maybe<Scalars['String']['output']>;
  calendarTitle?: Maybe<Scalars['String']['output']>;
  category: Scalars['String']['output'];
  createdAt: Scalars['DateTime']['output'];
  dueAt?: Maybe<Scalars['DateTime']['output']>;
  estimatedMinutes: Scalars['Int']['output'];
  id: Scalars['ID']['output'];
  linkedTaskId?: Maybe<Scalars['String']['output']>;
  linkedTaskStatus?: Maybe<Scalars['String']['output']>;
  linkedTaskTitle?: Maybe<Scalars['String']['output']>;
  notes: Scalars['String']['output'];
  priority: Scalars['String']['output'];
  projectId?: Maybe<Scalars['String']['output']>;
  projectName?: Maybe<Scalars['String']['output']>;
  scheduledEndAt?: Maybe<Scalars['DateTime']['output']>;
  scheduledStartAt?: Maybe<Scalars['DateTime']['output']>;
  status: Scalars['String']['output'];
  title: Scalars['String']['output'];
  updatedAt: Scalars['DateTime']['output'];
};

export type CalendarWorkspacePayload = {
  __typename?: 'CalendarWorkspacePayload';
  calendars: Array<LocalCalendar>;
  events: Array<LocalCalendarEvent>;
  freeSlots: Array<FreeTimeSlot>;
  status: CalendarBridgeStatus;
  todos: Array<CalendarTodoItem>;
};

export type CapabilityApplyResult = {
  __typename?: 'CapabilityApplyResult';
  agentSlug: Scalars['String']['output'];
  applied: Array<CapabilityFixResult>;
};

export type CapabilityCliCheck = {
  __typename?: 'CapabilityCliCheck';
  id: Scalars['ID']['output'];
  message: Scalars['String']['output'];
  name: Scalars['String']['output'];
  path: Scalars['String']['output'];
  status: Scalars['String']['output'];
};

export type CapabilityFixItem = {
  __typename?: 'CapabilityFixItem';
  blockedReason?: Maybe<Scalars['String']['output']>;
  canApply: Scalars['Boolean']['output'];
  kind: Scalars['String']['output'];
  linkPath?: Maybe<Scalars['String']['output']>;
  name: Scalars['String']['output'];
  severity: Scalars['String']['output'];
  source?: Maybe<Scalars['String']['output']>;
  steps: Array<CapabilityFixStep>;
  title: Scalars['String']['output'];
};

export type CapabilityFixPlan = {
  __typename?: 'CapabilityFixPlan';
  agentName: Scalars['String']['output'];
  agentSlug: Scalars['String']['output'];
  items: Array<CapabilityFixItem>;
};

export type CapabilityFixResult = {
  __typename?: 'CapabilityFixResult';
  changed: Scalars['Boolean']['output'];
  linkPath: Scalars['String']['output'];
  message: Scalars['String']['output'];
  ok: Scalars['Boolean']['output'];
  skill: Scalars['String']['output'];
  source?: Maybe<Scalars['String']['output']>;
};

export type CapabilityFixStep = {
  __typename?: 'CapabilityFixStep';
  detail?: Maybe<Scalars['String']['output']>;
  title: Scalars['String']['output'];
};

export type CapabilityHealth = {
  __typename?: 'CapabilityHealth';
  cli: Array<CapabilityCliCheck>;
  generatedAt: Scalars['DateTime']['output'];
  reports: Array<CapabilityPlatformReport>;
};

export type CapabilityPlatformReport = {
  __typename?: 'CapabilityPlatformReport';
  agents: Array<AgentCapabilityHealth>;
  generatedAt: Scalars['DateTime']['output'];
  platform: Scalars['String']['output'];
  summary: CapabilitySummary;
};

export type CapabilitySkillCheck = {
  __typename?: 'CapabilitySkillCheck';
  available: Scalars['Boolean']['output'];
  bound: Scalars['Boolean']['output'];
  name: Scalars['String']['output'];
  path?: Maybe<Scalars['String']['output']>;
};

export type CapabilitySummary = {
  __typename?: 'CapabilitySummary';
  complete: Scalars['Int']['output'];
  notInstalled: Scalars['Int']['output'];
  partial: Scalars['Int']['output'];
  total: Scalars['Int']['output'];
  unbound: Scalars['Int']['output'];
};

export type CapabilityToolCheck = {
  __typename?: 'CapabilityToolCheck';
  available: Scalars['Boolean']['output'];
  name: Scalars['String']['output'];
  path?: Maybe<Scalars['String']['output']>;
};

/**
 * The Cedar Root Schema
 *
 * Defines details about Cedar such as the current user and version information.
 */
export type Cedar = {
  __typename?: 'Cedar';
  /** The current user. */
  currentUser?: Maybe<Scalars['JSON']['output']>;
  /** The version of Prisma. */
  prismaVersion?: Maybe<Scalars['String']['output']>;
  /** The version of CedarJS. */
  version?: Maybe<Scalars['String']['output']>;
};

export type CleanupLegacySyncedMessagesResult = {
  __typename?: 'CleanupLegacySyncedMessagesResult';
  backupPath?: Maybe<Scalars['String']['output']>;
  deletedCount: Scalars['Int']['output'];
  message: Scalars['String']['output'];
};

export type CreateCalendarEventInput = {
  allDay?: InputMaybe<Scalars['Boolean']['input']>;
  calendarId?: InputMaybe<Scalars['String']['input']>;
  endAt: Scalars['DateTime']['input'];
  location?: InputMaybe<Scalars['String']['input']>;
  notes?: InputMaybe<Scalars['String']['input']>;
  startAt: Scalars['DateTime']['input'];
  title: Scalars['String']['input'];
  todoId?: InputMaybe<Scalars['ID']['input']>;
};

export type CreateCalendarTodoInput = {
  autoDispatchScenarioKey?: InputMaybe<Scalars['String']['input']>;
  category?: InputMaybe<Scalars['String']['input']>;
  dueAt?: InputMaybe<Scalars['DateTime']['input']>;
  estimatedMinutes?: InputMaybe<Scalars['Int']['input']>;
  notes?: InputMaybe<Scalars['String']['input']>;
  priority?: InputMaybe<Scalars['String']['input']>;
  projectId?: InputMaybe<Scalars['String']['input']>;
  title: Scalars['String']['input'];
};

export type CreateRemoteAppInput = {
  icon?: InputMaybe<Scalars['String']['input']>;
  name: Scalars['String']['input'];
  url: Scalars['String']['input'];
};

export type CreateTaskInput = {
  acceptance?: InputMaybe<Scalars['String']['input']>;
  agentSlug: Scalars['String']['input'];
  baseBranch?: InputMaybe<Scalars['String']['input']>;
  brief: Scalars['String']['input'];
  dueAt?: InputMaybe<Scalars['DateTime']['input']>;
  isolationMode?: InputMaybe<Scalars['String']['input']>;
  mode?: InputMaybe<Scalars['String']['input']>;
  priority?: InputMaybe<Scalars['String']['input']>;
  projectId?: InputMaybe<Scalars['ID']['input']>;
  readOnly?: InputMaybe<Scalars['Boolean']['input']>;
  requiresConfirmation?: InputMaybe<Scalars['Boolean']['input']>;
  title: Scalars['String']['input'];
  useKnowledge?: InputMaybe<Scalars['Boolean']['input']>;
};

export type CreateTaskRunInput = {
  cachedTokens?: InputMaybe<Scalars['Int']['input']>;
  evidence?: InputMaybe<Scalars['JSON']['input']>;
  externalReference?: InputMaybe<Scalars['String']['input']>;
  idempotencyKey: Scalars['String']['input'];
  inputTokens?: InputMaybe<Scalars['Int']['input']>;
  modelId?: InputMaybe<Scalars['String']['input']>;
  outputTokens?: InputMaybe<Scalars['Int']['input']>;
  platform: Scalars['String']['input'];
  primaryAgent: Scalars['String']['input'];
  skills?: InputMaybe<Array<Scalars['String']['input']>>;
  stage?: InputMaybe<TaskRunStage>;
  status?: InputMaybe<TaskRunStatus>;
  summary?: InputMaybe<Scalars['String']['input']>;
  title: Scalars['String']['input'];
};

export type CreateTaskTemplateInput = {
  acceptance?: InputMaybe<Scalars['String']['input']>;
  agentSlug: Scalars['String']['input'];
  brief: Scalars['String']['input'];
  name: Scalars['String']['input'];
  priority?: InputMaybe<Scalars['String']['input']>;
  readOnly?: InputMaybe<Scalars['Boolean']['input']>;
  title: Scalars['String']['input'];
};

export type CreateWorkflowTaskInput = {
  audience?: InputMaybe<Scalars['String']['input']>;
  materials?: InputMaybe<Scalars['String']['input']>;
  projectId?: InputMaybe<Scalars['ID']['input']>;
  questions: Scalars['String']['input'];
  scope: Scalars['String']['input'];
  templateKey: Scalars['String']['input'];
  title: Scalars['String']['input'];
};

export type CreateWorkspaceProjectInput = {
  defaultBranch?: InputMaybe<Scalars['String']['input']>;
  name: Scalars['String']['input'];
  repoPath: Scalars['String']['input'];
  symlinkPaths?: InputMaybe<Array<Scalars['String']['input']>>;
};

export type DelegateCalendarItemInput = {
  agentSlug?: InputMaybe<Scalars['String']['input']>;
  calendarId?: InputMaybe<Scalars['String']['input']>;
  calendarTitle?: InputMaybe<Scalars['String']['input']>;
  eventEndAt?: InputMaybe<Scalars['DateTime']['input']>;
  eventId?: InputMaybe<Scalars['String']['input']>;
  eventLocation?: InputMaybe<Scalars['String']['input']>;
  eventNotes?: InputMaybe<Scalars['String']['input']>;
  eventStartAt?: InputMaybe<Scalars['DateTime']['input']>;
  eventTitle?: InputMaybe<Scalars['String']['input']>;
  projectId?: InputMaybe<Scalars['String']['input']>;
  prompt?: InputMaybe<Scalars['String']['input']>;
  readOnly?: InputMaybe<Scalars['Boolean']['input']>;
  todoId?: InputMaybe<Scalars['ID']['input']>;
  tool: Scalars['String']['input'];
};

export type DeleteLocalMcpServerResult = {
  __typename?: 'DeleteLocalMcpServerResult';
  id: Scalars['ID']['output'];
  message: Scalars['String']['output'];
};

export type DeliveryDirectoryStat = {
  __typename?: 'DeliveryDirectoryStat';
  added: Scalars['Int']['output'];
  directory: Scalars['String']['output'];
  files: Scalars['Int']['output'];
  removed: Scalars['Int']['output'];
};

export type DeliveryProjectStat = {
  __typename?: 'DeliveryProjectStat';
  added: Scalars['Int']['output'];
  byDirectory: Array<DeliveryDirectoryStat>;
  coveredRuns: Scalars['Int']['output'];
  files: Scalars['Int']['output'];
  projectKey?: Maybe<Scalars['String']['output']>;
  projectName: Scalars['String']['output'];
  removed: Scalars['Int']['output'];
  totalRuns: Scalars['Int']['output'];
  uncategorized: DeliveryStat;
};

export type DeliveryStat = {
  __typename?: 'DeliveryStat';
  added: Scalars['Int']['output'];
  files: Scalars['Int']['output'];
  removed: Scalars['Int']['output'];
};

export type DispatchRoleEvaluationInput = {
  agentSlug: Scalars['String']['input'];
  tool: Scalars['String']['input'];
};

export type FreeTimeSlot = {
  __typename?: 'FreeTimeSlot';
  durationMinutes: Scalars['Int']['output'];
  endAt: Scalars['String']['output'];
  startAt: Scalars['String']['output'];
};

export type GitRepoProbe = {
  __typename?: 'GitRepoProbe';
  branches: Array<Scalars['String']['output']>;
  changedCount: Scalars['Int']['output'];
  currentBranch: Scalars['String']['output'];
  defaultBranch: Scalars['String']['output'];
  dirty: Scalars['Boolean']['output'];
  error?: Maybe<Scalars['String']['output']>;
  resolvedPath: Scalars['String']['output'];
  valid: Scalars['Boolean']['output'];
};

export type InstalledMcpKeyValue = {
  __typename?: 'InstalledMcpKeyValue';
  key: Scalars['String']['output'];
  maskedPreview: Scalars['String']['output'];
  secret: Scalars['Boolean']['output'];
  value: Scalars['String']['output'];
};

export type InstalledMcpServer = {
  __typename?: 'InstalledMcpServer';
  agent: Scalars['String']['output'];
  args: Array<Scalars['String']['output']>;
  command: Scalars['String']['output'];
  configPath: Scalars['String']['output'];
  cwd: Scalars['String']['output'];
  editable: Scalars['Boolean']['output'];
  enabled: Scalars['Boolean']['output'];
  entryId: Scalars['String']['output'];
  env: Array<InstalledMcpKeyValue>;
  headers: Array<InstalledMcpKeyValue>;
  id: Scalars['ID']['output'];
  name: Scalars['String']['output'];
  source: Scalars['String']['output'];
  timeoutMs?: Maybe<Scalars['Int']['output']>;
  transport: Scalars['String']['output'];
  updatedAt: Scalars['DateTime']['output'];
  url: Scalars['String']['output'];
};

export type InstalledPlugin = {
  __typename?: 'InstalledPlugin';
  agent: Scalars['String']['output'];
  capabilities: Array<Scalars['String']['output']>;
  description: Scalars['String']['output'];
  displayName: Scalars['String']['output'];
  enabled: Scalars['Boolean']['output'];
  id: Scalars['ID']['output'];
  name: Scalars['String']['output'];
  path: Scalars['String']['output'];
  readme: Scalars['String']['output'];
  skillNames: Array<Scalars['String']['output']>;
  source: Scalars['String']['output'];
  tags: Array<Scalars['String']['output']>;
  updatedAt: Scalars['DateTime']['output'];
  version: Scalars['String']['output'];
};

export type InstalledSkill = {
  __typename?: 'InstalledSkill';
  agyEnabled: Scalars['Boolean']['output'];
  body: Scalars['String']['output'];
  codexEnabled: Scalars['Boolean']['output'];
  description: Scalars['String']['output'];
  dshEnabled: Scalars['Boolean']['output'];
  id: Scalars['ID']['output'];
  name: Scalars['String']['output'];
  path: Scalars['String']['output'];
  source: Scalars['String']['output'];
  tags: Array<Scalars['String']['output']>;
  updatable: Scalars['Boolean']['output'];
  updatedAt: Scalars['DateTime']['output'];
};

export type KnowledgePublication = {
  __typename?: 'KnowledgePublication';
  artifactId?: Maybe<Scalars['ID']['output']>;
  confirmedAt?: Maybe<Scalars['DateTime']['output']>;
  contentHash: Scalars['String']['output'];
  createdAt: Scalars['DateTime']['output'];
  documentId?: Maybe<Scalars['String']['output']>;
  documentPath: Scalars['String']['output'];
  documentUrl?: Maybe<Scalars['String']['output']>;
  error?: Maybe<Scalars['String']['output']>;
  id: Scalars['ID']['output'];
  markdown: Scalars['String']['output'];
  notebookId: Scalars['String']['output'];
  status: Scalars['String']['output'];
  taskId?: Maybe<Scalars['ID']['output']>;
  title: Scalars['String']['output'];
  verifiedAt?: Maybe<Scalars['DateTime']['output']>;
};

export type KnowledgePublicationTargets = {
  __typename?: 'KnowledgePublicationTargets';
  available: Scalars['Boolean']['output'];
  notebooks: Array<SiYuanNotebook>;
  pathPrefixes: Array<Scalars['String']['output']>;
  reason?: Maybe<Scalars['String']['output']>;
};

export type KubeContextProbe = {
  __typename?: 'KubeContextProbe';
  available: Scalars['Boolean']['output'];
  contexts: Array<Scalars['String']['output']>;
  error?: Maybe<Scalars['String']['output']>;
};

export type LocalAgentProject = {
  __typename?: 'LocalAgentProject';
  id: Scalars['ID']['output'];
  key: Scalars['String']['output'];
  name: Scalars['String']['output'];
  platforms: Array<Scalars['String']['output']>;
  rootPath?: Maybe<Scalars['String']['output']>;
};

export type LocalCalendar = {
  __typename?: 'LocalCalendar';
  colorHex: Scalars['String']['output'];
  id: Scalars['String']['output'];
  isDefault: Scalars['Boolean']['output'];
  source: Scalars['String']['output'];
  title: Scalars['String']['output'];
  writable: Scalars['Boolean']['output'];
};

export type LocalCalendarEvent = {
  __typename?: 'LocalCalendarEvent';
  allDay: Scalars['Boolean']['output'];
  binding?: Maybe<CalendarBindingSummary>;
  calendarColorHex: Scalars['String']['output'];
  calendarId: Scalars['String']['output'];
  calendarTitle: Scalars['String']['output'];
  endAt: Scalars['String']['output'];
  externalId: Scalars['String']['output'];
  id: Scalars['String']['output'];
  location: Scalars['String']['output'];
  notes: Scalars['String']['output'];
  startAt: Scalars['String']['output'];
  title: Scalars['String']['output'];
  writable: Scalars['Boolean']['output'];
};

export type LocalDataMaintenanceInfo = {
  __typename?: 'LocalDataMaintenanceInfo';
  backupCount: Scalars['Int']['output'];
  dbPath?: Maybe<Scalars['String']['output']>;
  dbSizeBytes: Scalars['Int']['output'];
  legacySyncedJunkCount: Scalars['Int']['output'];
  ticker: TaskTickerHealth;
  totalScenarioMessages: Scalars['Int']['output'];
};

export type LocalKnowledgeNote = {
  __typename?: 'LocalKnowledgeNote';
  content: Scalars['String']['output'];
  createdAt: Scalars['String']['output'];
  excerpt: Scalars['String']['output'];
  id: Scalars['ID']['output'];
  path: Scalars['String']['output'];
  projectKey: Scalars['String']['output'];
  sourceRef: Scalars['String']['output'];
  sourceType: Scalars['String']['output'];
  tags: Array<Scalars['String']['output']>;
  title: Scalars['String']['output'];
};

export type McpKeyValueInput = {
  keepExistingSecret?: InputMaybe<Scalars['Boolean']['input']>;
  key: Scalars['String']['input'];
  value?: InputMaybe<Scalars['String']['input']>;
};

export type Mutation = {
  __typename?: 'Mutation';
  addTaskArtifact: Task;
  advanceHumanStep: Task;
  appendTaskEvent: AppendTaskEventResult;
  archiveTask: Task;
  archiveTasks: Array<Task>;
  cancelK8sImageDeploy: RunbookRun;
  cancelTask: Task;
  capabilityApplyFixes: CapabilityApplyResult;
  capabilityFixPlan: CapabilityFixPlan;
  cleanupLegacySyncedMessages: CleanupLegacySyncedMessagesResult;
  cleanupTaskWorktree: Task;
  clearRagKnowledgeSource: RagKnowledgeSource;
  clearScenarioThread: Scalars['Boolean']['output'];
  commitWorkbenchChanges: WorkbenchCommitResult;
  completeWorkflow: Task;
  confirmK8sImageDeploy: RunbookRun;
  confirmTaskContinuation: Task;
  continueRunSession: Task;
  createCalendarEvent: LocalCalendarEvent;
  createCalendarTodo: CalendarTodoItem;
  createRemoteApp: RemoteApp;
  createTask: Task;
  createTaskRun: TaskRun;
  createTaskTemplate: TaskTemplate;
  createWorkflowTask: Task;
  createWorkspaceProject: WorkspaceProject;
  delegateCalendarItem: CalendarDelegationResult;
  deleteAutomation: Scalars['Boolean']['output'];
  deleteCalendarEvent: Scalars['Boolean']['output'];
  deleteCalendarTodo: Scalars['Boolean']['output'];
  deleteLocalKnowledgeNote: Scalars['Boolean']['output'];
  deleteLocalMcpServer: DeleteLocalMcpServerResult;
  deleteOpsPreset: Scalars['Boolean']['output'];
  deleteRemoteApp: RemoteApp;
  deleteScenario: Scalars['Boolean']['output'];
  deleteTask: Scalars['Boolean']['output'];
  deleteTaskTemplate: TaskTemplate;
  deleteTasks: Scalars['Int']['output'];
  deleteWorkflowTemplate: Scalars['Boolean']['output'];
  deleteWorkspaceProject: WorkspaceProject;
  dispatchRoleEvaluation: RoleEvaluationDispatch;
  dispatchRunbookAgentAnalysis: RunbookAgentAnalysisResult;
  /** note：本轮修改要求，独立保存并随排队续接 */
  dispatchTask: Task;
  dispatchTasks: Array<Task>;
  draftWorkflowTemplate: WorkflowTemplate;
  executeTaskPlan: Task;
  openCalendarPrivacySettings: Scalars['Boolean']['output'];
  prepareK8sImageDeploy: RunbookRun;
  prepareKnowledgePublication: KnowledgePublication;
  publishKnowledgePublication: KnowledgePublication;
  /** 手动刷新运行状态：重新读取会话快照，必要时按已结束收尾 */
  refreshRun: TaskRun;
  /** 手动刷新任务状态：进程已退出/日志不动时按日志收尾并推进任务 */
  refreshTask: Task;
  removeTaskArtifact: Task;
  requestCalendarAccess: CalendarBridgeStatus;
  retryTaskEnvironment: Task;
  retryWorkflowStep: Task;
  reviewTask: Task;
  reviseTaskPlan: Task;
  runAutomationNow: RunAutomationResult;
  runK8sHealthReport: RunbookRun;
  runK8sLogAnalysis: RunbookRun;
  runWorkbenchCommand: WorkbenchCommandResult;
  saveAutomation: AutomationItem;
  saveLocalKnowledgeNote: LocalKnowledgeNote;
  saveLocalMcpServer: SaveLocalMcpServerResult;
  saveOpsPreset: OpsPreset;
  saveRagKnowledgeSource: RagKnowledgeSource;
  saveScenario: Scenario;
  saveWorkflowTemplate: WorkflowTemplate;
  sendRoleEvaluationMessage: RoleEvaluation;
  sendScenarioMessage: ScenarioThread;
  stageWorkbenchFiles: WorkbenchGitStatus;
  startWorkflow: Task;
  syncLocalMcpServer: SaveLocalMcpServerResult;
  testLocalMcpServer: TestLocalMcpServerResult;
  /** ad-hoc 令牌仅用于尚未保存的新令牌；地址固定取已保存配置 */
  testRagKnowledgeSource: RagKnowledgeTest;
  toggleAutomation: AutomationItem;
  toggleLocalMcpServer: SaveLocalMcpServerResult;
  unarchiveTask: Task;
  updateCalendarEvent: LocalCalendarEvent;
  updateCalendarTodo: CalendarTodoItem;
  updateInstalledSkill: UpdateInstalledSkillResult;
  updateRemoteApp: RemoteApp;
  updateTask: Task;
  updateTaskTemplate: TaskTemplate;
  updateWorkspaceProject: WorkspaceProject;
  uploadTaskImage: TaskImage;
  verifyK8sDeployment: RunbookRun;
};


export type MutationaddTaskArtifactArgs = {
  input: AddTaskArtifactInput;
  taskId: Scalars['ID']['input'];
};


export type MutationadvanceHumanStepArgs = {
  note?: InputMaybe<Scalars['String']['input']>;
  taskId: Scalars['ID']['input'];
  version: Scalars['Int']['input'];
};


export type MutationappendTaskEventArgs = {
  input: AppendTaskEventInput;
  taskRunId: Scalars['ID']['input'];
};


export type MutationarchiveTaskArgs = {
  id: Scalars['ID']['input'];
};


export type MutationarchiveTasksArgs = {
  ids: Array<Scalars['ID']['input']>;
};


export type MutationcancelK8sImageDeployArgs = {
  id: Scalars['ID']['input'];
};


export type MutationcancelTaskArgs = {
  id: Scalars['ID']['input'];
  version?: InputMaybe<Scalars['Int']['input']>;
};


export type MutationcapabilityApplyFixesArgs = {
  agentSlug: Scalars['String']['input'];
};


export type MutationcapabilityFixPlanArgs = {
  agentSlug: Scalars['String']['input'];
};


export type MutationcleanupTaskWorktreeArgs = {
  force?: InputMaybe<Scalars['Boolean']['input']>;
  id: Scalars['ID']['input'];
};


export type MutationclearScenarioThreadArgs = {
  threadKey: Scalars['String']['input'];
};


export type MutationcommitWorkbenchChangesArgs = {
  message: Scalars['String']['input'];
  projectId?: InputMaybe<Scalars['ID']['input']>;
  projectKey?: InputMaybe<Scalars['String']['input']>;
};


export type MutationcompleteWorkflowArgs = {
  note?: InputMaybe<Scalars['String']['input']>;
  taskId: Scalars['ID']['input'];
  version: Scalars['Int']['input'];
};


export type MutationconfirmK8sImageDeployArgs = {
  expectedTargetImage: Scalars['String']['input'];
  id: Scalars['ID']['input'];
};


export type MutationconfirmTaskContinuationArgs = {
  id: Scalars['ID']['input'];
  note?: InputMaybe<Scalars['String']['input']>;
  runId: Scalars['ID']['input'];
};


export type MutationcontinueRunSessionArgs = {
  prompt: Scalars['String']['input'];
  readOnly?: InputMaybe<Scalars['Boolean']['input']>;
  runId: Scalars['ID']['input'];
};


export type MutationcreateCalendarEventArgs = {
  input: CreateCalendarEventInput;
};


export type MutationcreateCalendarTodoArgs = {
  input: CreateCalendarTodoInput;
};


export type MutationcreateRemoteAppArgs = {
  input: CreateRemoteAppInput;
};


export type MutationcreateTaskArgs = {
  input: CreateTaskInput;
};


export type MutationcreateTaskRunArgs = {
  input: CreateTaskRunInput;
};


export type MutationcreateTaskTemplateArgs = {
  input: CreateTaskTemplateInput;
};


export type MutationcreateWorkflowTaskArgs = {
  input: CreateWorkflowTaskInput;
};


export type MutationcreateWorkspaceProjectArgs = {
  input: CreateWorkspaceProjectInput;
};


export type MutationdelegateCalendarItemArgs = {
  input: DelegateCalendarItemInput;
};


export type MutationdeleteAutomationArgs = {
  id: Scalars['ID']['input'];
};


export type MutationdeleteCalendarEventArgs = {
  id: Scalars['String']['input'];
};


export type MutationdeleteCalendarTodoArgs = {
  id: Scalars['ID']['input'];
};


export type MutationdeleteLocalKnowledgeNoteArgs = {
  path: Scalars['String']['input'];
};


export type MutationdeleteLocalMcpServerArgs = {
  id: Scalars['ID']['input'];
};


export type MutationdeleteOpsPresetArgs = {
  key: Scalars['String']['input'];
};


export type MutationdeleteRemoteAppArgs = {
  id: Scalars['ID']['input'];
};


export type MutationdeleteScenarioArgs = {
  id: Scalars['ID']['input'];
};


export type MutationdeleteTaskArgs = {
  cleanupWorktree?: InputMaybe<Scalars['Boolean']['input']>;
  id: Scalars['ID']['input'];
};


export type MutationdeleteTaskTemplateArgs = {
  id: Scalars['ID']['input'];
};


export type MutationdeleteTasksArgs = {
  cleanupWorktree?: InputMaybe<Scalars['Boolean']['input']>;
  ids: Array<Scalars['ID']['input']>;
};


export type MutationdeleteWorkflowTemplateArgs = {
  key: Scalars['String']['input'];
};


export type MutationdeleteWorkspaceProjectArgs = {
  id: Scalars['ID']['input'];
};


export type MutationdispatchRoleEvaluationArgs = {
  input: DispatchRoleEvaluationInput;
};


export type MutationdispatchRunbookAgentAnalysisArgs = {
  extraPrompt?: InputMaybe<Scalars['String']['input']>;
  id: Scalars['ID']['input'];
  tool: Scalars['String']['input'];
};


export type MutationdispatchTaskArgs = {
  id: Scalars['ID']['input'];
  note?: InputMaybe<Scalars['String']['input']>;
  tool?: InputMaybe<Scalars['String']['input']>;
};


export type MutationdispatchTasksArgs = {
  ids: Array<Scalars['ID']['input']>;
  tool?: InputMaybe<Scalars['String']['input']>;
};


export type MutationdraftWorkflowTemplateArgs = {
  prompt: Scalars['String']['input'];
};


export type MutationexecuteTaskPlanArgs = {
  id: Scalars['ID']['input'];
  planPath: Scalars['String']['input'];
  tool?: InputMaybe<Scalars['String']['input']>;
};


export type MutationprepareK8sImageDeployArgs = {
  input: PrepareK8sDeployInput;
};


export type MutationprepareKnowledgePublicationArgs = {
  input: PrepareKnowledgePublicationInput;
};


export type MutationpublishKnowledgePublicationArgs = {
  contentHash: Scalars['String']['input'];
  id: Scalars['ID']['input'];
};


export type MutationrefreshRunArgs = {
  runId: Scalars['ID']['input'];
};


export type MutationrefreshTaskArgs = {
  id: Scalars['ID']['input'];
};


export type MutationremoveTaskArtifactArgs = {
  id: Scalars['ID']['input'];
};


export type MutationretryTaskEnvironmentArgs = {
  id: Scalars['ID']['input'];
};


export type MutationretryWorkflowStepArgs = {
  note?: InputMaybe<Scalars['String']['input']>;
  sourceMode?: InputMaybe<Scalars['String']['input']>;
  target?: InputMaybe<Scalars['String']['input']>;
  taskId: Scalars['ID']['input'];
  version: Scalars['Int']['input'];
};


export type MutationreviewTaskArgs = {
  decision: Scalars['String']['input'];
  id: Scalars['ID']['input'];
  mergeStrategy?: InputMaybe<Scalars['String']['input']>;
  note?: InputMaybe<Scalars['String']['input']>;
};


export type MutationreviseTaskPlanArgs = {
  id: Scalars['ID']['input'];
  note: Scalars['String']['input'];
  tool?: InputMaybe<Scalars['String']['input']>;
};


export type MutationrunAutomationNowArgs = {
  id: Scalars['ID']['input'];
  tool?: InputMaybe<Scalars['String']['input']>;
};


export type MutationrunK8sHealthReportArgs = {
  input: RunK8sReadonlyInput;
};


export type MutationrunK8sLogAnalysisArgs = {
  input: RunK8sReadonlyInput;
};


export type MutationrunWorkbenchCommandArgs = {
  command: Scalars['String']['input'];
  confirmed?: InputMaybe<Scalars['Boolean']['input']>;
  projectId?: InputMaybe<Scalars['ID']['input']>;
  projectKey?: InputMaybe<Scalars['String']['input']>;
};


export type MutationsaveAutomationArgs = {
  input: SaveAutomationInput;
};


export type MutationsaveLocalKnowledgeNoteArgs = {
  input: SaveLocalKnowledgeNoteInput;
};


export type MutationsaveLocalMcpServerArgs = {
  input: SaveLocalMcpServerInput;
};


export type MutationsaveOpsPresetArgs = {
  input: SaveOpsPresetInput;
};


export type MutationsaveRagKnowledgeSourceArgs = {
  input: RagKnowledgeSourceInput;
};


export type MutationsaveScenarioArgs = {
  input: SaveScenarioInput;
};


export type MutationsaveWorkflowTemplateArgs = {
  input: SaveWorkflowTemplateInput;
};


export type MutationsendRoleEvaluationMessageArgs = {
  id: Scalars['ID']['input'];
  message: Scalars['String']['input'];
};


export type MutationsendScenarioMessageArgs = {
  input: SendScenarioMessageInput;
};


export type MutationstageWorkbenchFilesArgs = {
  filePaths?: InputMaybe<Array<Scalars['String']['input']>>;
  projectId?: InputMaybe<Scalars['ID']['input']>;
  projectKey?: InputMaybe<Scalars['String']['input']>;
  unstage?: InputMaybe<Scalars['Boolean']['input']>;
};


export type MutationstartWorkflowArgs = {
  taskId: Scalars['ID']['input'];
  tool?: InputMaybe<Scalars['String']['input']>;
  version: Scalars['Int']['input'];
};


export type MutationsyncLocalMcpServerArgs = {
  id: Scalars['ID']['input'];
  targetAgent: Scalars['String']['input'];
  targetName?: InputMaybe<Scalars['String']['input']>;
};


export type MutationtestLocalMcpServerArgs = {
  id: Scalars['ID']['input'];
};


export type MutationtestRagKnowledgeSourceArgs = {
  token?: InputMaybe<Scalars['String']['input']>;
};


export type MutationtoggleAutomationArgs = {
  enabled: Scalars['Boolean']['input'];
  id: Scalars['ID']['input'];
};


export type MutationtoggleLocalMcpServerArgs = {
  enabled: Scalars['Boolean']['input'];
  id: Scalars['ID']['input'];
};


export type MutationunarchiveTaskArgs = {
  id: Scalars['ID']['input'];
};


export type MutationupdateCalendarEventArgs = {
  input: UpdateCalendarEventInput;
};


export type MutationupdateCalendarTodoArgs = {
  input: UpdateCalendarTodoInput;
};


export type MutationupdateInstalledSkillArgs = {
  id: Scalars['ID']['input'];
};


export type MutationupdateRemoteAppArgs = {
  id: Scalars['ID']['input'];
  input: UpdateRemoteAppInput;
};


export type MutationupdateTaskArgs = {
  id: Scalars['ID']['input'];
  input: UpdateTaskInput;
};


export type MutationupdateTaskTemplateArgs = {
  id: Scalars['ID']['input'];
  input: UpdateTaskTemplateInput;
};


export type MutationupdateWorkspaceProjectArgs = {
  id: Scalars['ID']['input'];
  input: UpdateWorkspaceProjectInput;
};


export type MutationuploadTaskImageArgs = {
  input: UploadTaskImageInput;
};


export type MutationverifyK8sDeploymentArgs = {
  id: Scalars['ID']['input'];
};

export type OpsPreset = {
  __typename?: 'OpsPreset';
  createdAt: Scalars['DateTime']['output'];
  env: Scalars['String']['output'];
  id: Scalars['ID']['output'];
  key: Scalars['String']['output'];
  kubeContext: Scalars['String']['output'];
  name: Scalars['String']['output'];
  namespaces: Array<OpsPresetNamespace>;
  updatedAt: Scalars['DateTime']['output'];
};

export type OpsPresetApp = {
  __typename?: 'OpsPresetApp';
  container: Scalars['String']['output'];
  name: Scalars['String']['output'];
  workload: Scalars['String']['output'];
};

export type OpsPresetAppInput = {
  container?: InputMaybe<Scalars['String']['input']>;
  name: Scalars['String']['input'];
  workload?: InputMaybe<Scalars['String']['input']>;
};

export type OpsPresetNamespace = {
  __typename?: 'OpsPresetNamespace';
  apps: Array<OpsPresetApp>;
  name: Scalars['String']['output'];
};

export type OpsPresetNamespaceInput = {
  apps: Array<OpsPresetAppInput>;
  name: Scalars['String']['input'];
};

export type PrepareK8sDeployInput = {
  appName: Scalars['String']['input'];
  namespace: Scalars['String']['input'];
  presetKey: Scalars['String']['input'];
  targetImage: Scalars['String']['input'];
};

export type PrepareKnowledgePublicationInput = {
  artifactId?: InputMaybe<Scalars['ID']['input']>;
  directory: Scalars['String']['input'];
  markdown?: InputMaybe<Scalars['String']['input']>;
  notebookId: Scalars['String']['input'];
  taskId?: InputMaybe<Scalars['ID']['input']>;
  title: Scalars['String']['input'];
};

/** About the Cedar queries. */
export type Query = {
  __typename?: 'Query';
  allWorkflowTemplates: Array<WorkflowTemplate>;
  automationOutputs: Array<AutomationOutputItem>;
  automations: Array<AutomationItem>;
  calendarWorkspace: CalendarWorkspacePayload;
  capabilityHealth: CapabilityHealth;
  /** Fetches the Cedar root schema. */
  cedar?: Maybe<Cedar>;
  checkCalendarConflicts: Array<LocalCalendarEvent>;
  installedMcpServers: Array<InstalledMcpServer>;
  installedPlugins: Array<InstalledPlugin>;
  installedSkills: Array<InstalledSkill>;
  knowledgePublicationTargets: KnowledgePublicationTargets;
  knowledgePublications: Array<KnowledgePublication>;
  localAgentProjects: Array<LocalAgentProject>;
  localDataMaintenance: LocalDataMaintenanceInfo;
  localKnowledgeNotes: Array<LocalKnowledgeNote>;
  opsPresets: Array<OpsPreset>;
  probeGitRepository: GitRepoProbe;
  probeKubeContexts: KubeContextProbe;
  projectContentSearch: Array<WorkbenchSearchHit>;
  projectDirectoryEntries: Array<WorkbenchDirectoryEntry>;
  projectFileContent: WorkbenchFileContent;
  projectGitDiff: WorkbenchGitDiff;
  projectGitStatus: WorkbenchGitStatus;
  ragKnowledgeSource: RagKnowledgeSource;
  /**
   * Fetches the Cedar root schema.
   * @deprecated Use 'cedar' instead.
   */
  redwood?: Maybe<Redwood>;
  remoteApp?: Maybe<RemoteApp>;
  remoteApps: Array<RemoteApp>;
  roleEvaluationMessages: Array<RoleEvaluationMessage>;
  roleEvaluationReport: Scalars['String']['output'];
  roleEvaluationTools: Array<RoleEvaluationTool>;
  roleEvaluations: Array<RoleEvaluation>;
  runbookReportContent: Scalars['String']['output'];
  runbookRuns: Array<RunbookRun>;
  runtimeHealth: RuntimeHealth;
  scenarioScheduledDigests: Array<ScenarioScheduledDigest>;
  scenarioThread: ScenarioThread;
  scenarioWorkspace: ScenarioWorkspaceData;
  siyuanNotebooks: SiYuanNotebookList;
  task?: Maybe<Task>;
  taskArtifactContent: Scalars['String']['output'];
  taskImageDataUrl: Scalars['String']['output'];
  taskPlanContent: Scalars['String']['output'];
  taskPrecheck: TaskPrecheck;
  taskPulse: TaskPulse;
  taskRun?: Maybe<TaskRun>;
  taskRunEvidenceContent: Scalars['String']['output'];
  taskRunKnowledge: TaskKnowledge;
  taskRunLog: Scalars['String']['output'];
  taskRunMessages: Array<TaskRunMessage>;
  taskRunTrace: TaskRunTrace;
  taskRuns: TaskRunConnection;
  taskTemplates: Array<TaskTemplate>;
  taskWorktreeDiff?: Maybe<TaskWorktreeDiff>;
  /** 按创建时间筛选：from/to 为 ISO 时间 */
  tasks: Array<Task>;
  teamRuntimeOverview: TeamRuntimeOverview;
  teamWeeklyReport: TeamWeeklyReport;
  workflowTemplates: Array<WorkflowTemplate>;
  workspaceProjects: Array<WorkspaceProject>;
  workspaceSearch: WorkspaceSearchResult;
  workspaceStatus: WorkspaceStatus;
};


/** About the Cedar queries. */
export type QueryautomationOutputsArgs = {
  id: Scalars['ID']['input'];
  limit?: InputMaybe<Scalars['Int']['input']>;
};


/** About the Cedar queries. */
export type QuerycalendarWorkspaceArgs = {
  calendarId?: InputMaybe<Scalars['String']['input']>;
  from: Scalars['DateTime']['input'];
  to: Scalars['DateTime']['input'];
};


/** About the Cedar queries. */
export type QuerycheckCalendarConflictsArgs = {
  endAt: Scalars['DateTime']['input'];
  excludeEventId?: InputMaybe<Scalars['String']['input']>;
  startAt: Scalars['DateTime']['input'];
};


/** About the Cedar queries. */
export type QueryknowledgePublicationTargetsArgs = {
  taskId?: InputMaybe<Scalars['ID']['input']>;
};


/** About the Cedar queries. */
export type QueryknowledgePublicationsArgs = {
  taskId?: InputMaybe<Scalars['ID']['input']>;
};


/** About the Cedar queries. */
export type QuerylocalKnowledgeNotesArgs = {
  limit?: InputMaybe<Scalars['Int']['input']>;
  projectKey?: InputMaybe<Scalars['String']['input']>;
  query?: InputMaybe<Scalars['String']['input']>;
};


/** About the Cedar queries. */
export type QueryprobeGitRepositoryArgs = {
  repoPath: Scalars['String']['input'];
};


/** About the Cedar queries. */
export type QueryprojectContentSearchArgs = {
  limit?: InputMaybe<Scalars['Int']['input']>;
  projectId?: InputMaybe<Scalars['ID']['input']>;
  projectKey?: InputMaybe<Scalars['String']['input']>;
  query: Scalars['String']['input'];
};


/** About the Cedar queries. */
export type QueryprojectDirectoryEntriesArgs = {
  dirPath?: InputMaybe<Scalars['String']['input']>;
  projectId?: InputMaybe<Scalars['ID']['input']>;
  projectKey?: InputMaybe<Scalars['String']['input']>;
  query?: InputMaybe<Scalars['String']['input']>;
};


/** About the Cedar queries. */
export type QueryprojectFileContentArgs = {
  filePath: Scalars['String']['input'];
  projectId?: InputMaybe<Scalars['ID']['input']>;
  projectKey?: InputMaybe<Scalars['String']['input']>;
};


/** About the Cedar queries. */
export type QueryprojectGitDiffArgs = {
  commitHash?: InputMaybe<Scalars['String']['input']>;
  filePath?: InputMaybe<Scalars['String']['input']>;
  projectId?: InputMaybe<Scalars['ID']['input']>;
  projectKey?: InputMaybe<Scalars['String']['input']>;
  staged?: InputMaybe<Scalars['Boolean']['input']>;
};


/** About the Cedar queries. */
export type QueryprojectGitStatusArgs = {
  projectId?: InputMaybe<Scalars['ID']['input']>;
  projectKey?: InputMaybe<Scalars['String']['input']>;
};


/** About the Cedar queries. */
export type QueryremoteAppArgs = {
  id: Scalars['ID']['input'];
};


/** About the Cedar queries. */
export type QueryroleEvaluationMessagesArgs = {
  id: Scalars['ID']['input'];
};


/** About the Cedar queries. */
export type QueryroleEvaluationReportArgs = {
  id: Scalars['ID']['input'];
};


/** About the Cedar queries. */
export type QueryroleEvaluationsArgs = {
  agentSlug?: InputMaybe<Scalars['String']['input']>;
};


/** About the Cedar queries. */
export type QueryrunbookReportContentArgs = {
  id: Scalars['ID']['input'];
};


/** About the Cedar queries. */
export type QueryrunbookRunsArgs = {
  limit?: InputMaybe<Scalars['Int']['input']>;
  presetKey?: InputMaybe<Scalars['String']['input']>;
  scenarioKey?: InputMaybe<Scalars['String']['input']>;
};


/** About the Cedar queries. */
export type QueryscenarioScheduledDigestsArgs = {
  limit?: InputMaybe<Scalars['Int']['input']>;
};


/** About the Cedar queries. */
export type QueryscenarioThreadArgs = {
  limit?: InputMaybe<Scalars['Int']['input']>;
  threadKey: Scalars['String']['input'];
};


/** About the Cedar queries. */
export type QuerytaskArgs = {
  id: Scalars['ID']['input'];
};


/** About the Cedar queries. */
export type QuerytaskArtifactContentArgs = {
  id: Scalars['ID']['input'];
};


/** About the Cedar queries. */
export type QuerytaskImageDataUrlArgs = {
  id: Scalars['ID']['input'];
};


/** About the Cedar queries. */
export type QuerytaskPlanContentArgs = {
  planPath?: InputMaybe<Scalars['String']['input']>;
  taskId: Scalars['ID']['input'];
};


/** About the Cedar queries. */
export type QuerytaskPrecheckArgs = {
  id: Scalars['ID']['input'];
};


/** About the Cedar queries. */
export type QuerytaskRunArgs = {
  id: Scalars['ID']['input'];
};


/** About the Cedar queries. */
export type QuerytaskRunEvidenceContentArgs = {
  path: Scalars['String']['input'];
  runId: Scalars['ID']['input'];
};


/** About the Cedar queries. */
export type QuerytaskRunKnowledgeArgs = {
  runId: Scalars['ID']['input'];
  taskId: Scalars['ID']['input'];
};


/** About the Cedar queries. */
export type QuerytaskRunLogArgs = {
  runId: Scalars['ID']['input'];
};


/** About the Cedar queries. */
export type QuerytaskRunMessagesArgs = {
  runId: Scalars['ID']['input'];
};


/** About the Cedar queries. */
export type QuerytaskRunTraceArgs = {
  fullThread?: InputMaybe<Scalars['Boolean']['input']>;
  runId: Scalars['ID']['input'];
};


/** About the Cedar queries. */
export type QuerytaskRunsArgs = {
  after?: InputMaybe<Scalars['String']['input']>;
  filter?: InputMaybe<TaskRunFilter>;
  first?: InputMaybe<Scalars['Int']['input']>;
  groupByThread?: InputMaybe<Scalars['Boolean']['input']>;
  skip?: InputMaybe<Scalars['Int']['input']>;
};


/** About the Cedar queries. */
export type QuerytaskWorktreeDiffArgs = {
  taskId: Scalars['ID']['input'];
};


/** About the Cedar queries. */
export type QuerytasksArgs = {
  agentSlug?: InputMaybe<Scalars['String']['input']>;
  archivedOnly?: InputMaybe<Scalars['Boolean']['input']>;
  from?: InputMaybe<Scalars['DateTime']['input']>;
  includeArchived?: InputMaybe<Scalars['Boolean']['input']>;
  projectId?: InputMaybe<Scalars['ID']['input']>;
  status?: InputMaybe<Scalars['String']['input']>;
  statuses?: InputMaybe<Array<Scalars['String']['input']>>;
  to?: InputMaybe<Scalars['DateTime']['input']>;
};


/** About the Cedar queries. */
export type QueryteamRuntimeOverviewArgs = {
  range?: InputMaybe<RuntimeTimeRange>;
};


/** About the Cedar queries. */
export type QueryteamWeeklyReportArgs = {
  range: RuntimeTimeRange;
};


/** About the Cedar queries. */
export type QueryworkspaceSearchArgs = {
  limit?: InputMaybe<Scalars['Int']['input']>;
  query: Scalars['String']['input'];
};

export type RagKnowledgeAgent = {
  __typename?: 'RagKnowledgeAgent';
  name: Scalars['String']['output'];
  slug: Scalars['String']['output'];
};

export type RagKnowledgeCheck = {
  __typename?: 'RagKnowledgeCheck';
  detail?: Maybe<Scalars['String']['output']>;
  latencyMs?: Maybe<Scalars['Int']['output']>;
  name: Scalars['String']['output'];
  ok: Scalars['Boolean']['output'];
};

export type RagKnowledgeSource = {
  __typename?: 'RagKnowledgeSource';
  agentSlugs: Array<Scalars['String']['output']>;
  availableAgents: Array<RagKnowledgeAgent>;
  baseUrl: Scalars['String']['output'];
  /** 生效来源：database / env / none */
  configSource: Scalars['String']['output'];
  enabled: Scalars['Boolean']['output'];
  hasToken: Scalars['Boolean']['output'];
  lastTest?: Maybe<RagKnowledgeTest>;
  mode: Scalars['String']['output'];
  /** 直连模式下的思源笔记本白名单（box id），空表示不限制 */
  notebooks: Array<Scalars['String']['output']>;
  pathPrefixes: Array<Scalars['String']['output']>;
  /** bridge = 自建检索桥；siyuan = 直连思源 API */
  provider: Scalars['String']['output'];
  timeoutMs: Scalars['Int']['output'];
  tokenHint?: Maybe<Scalars['String']['output']>;
  updatedAt?: Maybe<Scalars['DateTime']['output']>;
};

export type RagKnowledgeSourceInput = {
  agentSlugs?: InputMaybe<Array<Scalars['String']['input']>>;
  baseUrl?: InputMaybe<Scalars['String']['input']>;
  enabled?: InputMaybe<Scalars['Boolean']['input']>;
  mode?: InputMaybe<Scalars['String']['input']>;
  notebooks?: InputMaybe<Array<Scalars['String']['input']>>;
  pathPrefixes?: InputMaybe<Array<Scalars['String']['input']>>;
  provider?: InputMaybe<Scalars['String']['input']>;
  timeoutMs?: InputMaybe<Scalars['Int']['input']>;
  /** 不传=保持原令牌；空字符串=清除；其它=新令牌 */
  token?: InputMaybe<Scalars['String']['input']>;
};

export type RagKnowledgeTest = {
  __typename?: 'RagKnowledgeTest';
  at?: Maybe<Scalars['DateTime']['output']>;
  checks: Array<RagKnowledgeCheck>;
  latencyMs?: Maybe<Scalars['Int']['output']>;
  ok: Scalars['Boolean']['output'];
};

export type Redwood = {
  __typename?: 'Redwood';
  /**
   * The current user.
   * @deprecated Use the Cedar type instead.
   */
  currentUser?: Maybe<Scalars['JSON']['output']>;
  /**
   * The version of Prisma.
   * @deprecated Use the Cedar type instead.
   */
  prismaVersion?: Maybe<Scalars['String']['output']>;
  /**
   * The version of CedarJS.
   * @deprecated Use the Cedar type instead.
   */
  version?: Maybe<Scalars['String']['output']>;
};

export type RemoteApp = {
  __typename?: 'RemoteApp';
  createdAt: Scalars['DateTime']['output'];
  icon: Scalars['String']['output'];
  id: Scalars['ID']['output'];
  name: Scalars['String']['output'];
  updatedAt: Scalars['DateTime']['output'];
  url: Scalars['String']['output'];
};

export type RoleEvaluation = {
  __typename?: 'RoleEvaluation';
  agentName: Scalars['String']['output'];
  agentSlug: Scalars['String']['output'];
  /** 失败时从日志尾部取到的真实报错（成功或运行中为 null） */
  failureReason?: Maybe<Scalars['String']['output']>;
  finishedAt?: Maybe<Scalars['DateTime']['output']>;
  id: Scalars['ID']['output'];
  logPath: Scalars['String']['output'];
  pid?: Maybe<Scalars['Int']['output']>;
  projectKey: Scalars['String']['output'];
  projectRoot: Scalars['String']['output'];
  reportPath: Scalars['String']['output'];
  sessionId?: Maybe<Scalars['String']['output']>;
  startedAt: Scalars['DateTime']['output'];
  status: Scalars['String']['output'];
  taskId?: Maybe<Scalars['ID']['output']>;
  tool: Scalars['String']['output'];
};

export type RoleEvaluationDispatch = {
  __typename?: 'RoleEvaluationDispatch';
  agentName: Scalars['String']['output'];
  agentSlug: Scalars['String']['output'];
  id: Scalars['ID']['output'];
  logPath: Scalars['String']['output'];
  pid?: Maybe<Scalars['Int']['output']>;
  projectKey: Scalars['String']['output'];
  projectRoot: Scalars['String']['output'];
  prompt: Scalars['String']['output'];
  reportPath: Scalars['String']['output'];
  resultPath: Scalars['String']['output'];
  sessionId?: Maybe<Scalars['String']['output']>;
  startedAt: Scalars['DateTime']['output'];
  tool: Scalars['String']['output'];
};

export type RoleEvaluationMessage = {
  __typename?: 'RoleEvaluationMessage';
  content: Scalars['String']['output'];
  createdAt: Scalars['DateTime']['output'];
  role: Scalars['String']['output'];
};

export type RoleEvaluationTool = {
  __typename?: 'RoleEvaluationTool';
  available: Scalars['Boolean']['output'];
  id: Scalars['ID']['output'];
  name: Scalars['String']['output'];
  reason?: Maybe<Scalars['String']['output']>;
  version?: Maybe<Scalars['String']['output']>;
};

export type RunAutomationResult = {
  __typename?: 'RunAutomationResult';
  runId?: Maybe<Scalars['ID']['output']>;
  taskId?: Maybe<Scalars['ID']['output']>;
  threadKey: Scalars['String']['output'];
  title: Scalars['String']['output'];
  tool: Scalars['String']['output'];
};

export type RunK8sReadonlyInput = {
  appName: Scalars['String']['input'];
  namespace: Scalars['String']['input'];
  presetKey: Scalars['String']['input'];
  previous?: InputMaybe<Scalars['Boolean']['input']>;
  since?: InputMaybe<Scalars['String']['input']>;
  tailLines?: InputMaybe<Scalars['Int']['input']>;
};

export type RunbookAgentAnalysisResult = {
  __typename?: 'RunbookAgentAnalysisResult';
  agentSlug: Scalars['String']['output'];
  taskId: Scalars['ID']['output'];
  taskTitle: Scalars['String']['output'];
  tool: Scalars['String']['output'];
};

export type RunbookRun = {
  __typename?: 'RunbookRun';
  appName: Scalars['String']['output'];
  commandPreview?: Maybe<Scalars['String']['output']>;
  container: Scalars['String']['output'];
  createdAt: Scalars['DateTime']['output'];
  env: Scalars['String']['output'];
  error?: Maybe<Scalars['String']['output']>;
  id: Scalars['ID']['output'];
  kubeContext: Scalars['String']['output'];
  namespace: Scalars['String']['output'];
  presetKey: Scalars['String']['output'];
  presetName: Scalars['String']['output'];
  previousImage?: Maybe<Scalars['String']['output']>;
  reportPath?: Maybe<Scalars['String']['output']>;
  rollbackCommand?: Maybe<Scalars['String']['output']>;
  scenarioKey: Scalars['String']['output'];
  status: Scalars['String']['output'];
  summary?: Maybe<Scalars['String']['output']>;
  targetImage?: Maybe<Scalars['String']['output']>;
  title: Scalars['String']['output'];
  updatedAt: Scalars['DateTime']['output'];
  workload: Scalars['String']['output'];
};

export type RuntimeComponentHealth = {
  __typename?: 'RuntimeComponentHealth';
  message?: Maybe<Scalars['String']['output']>;
  status: Scalars['String']['output'];
};

export type RuntimeHealth = {
  __typename?: 'RuntimeHealth';
  database: RuntimeComponentHealth;
  realtime: RuntimeComponentHealth;
  serverTime: Scalars['DateTime']['output'];
};

export type RuntimeMetricCoverage =
  | 'COMPLETE'
  | 'NONE'
  | 'PARTIAL';

export type RuntimeTimeRange = {
  from?: InputMaybe<Scalars['DateTime']['input']>;
  to?: InputMaybe<Scalars['DateTime']['input']>;
};

export type SaveAutomationInput = {
  agentSlug?: InputMaybe<Scalars['String']['input']>;
  description?: InputMaybe<Scalars['String']['input']>;
  enabled?: InputMaybe<Scalars['Boolean']['input']>;
  fallbackTool?: InputMaybe<Scalars['String']['input']>;
  frequency: Scalars['String']['input'];
  hour?: InputMaybe<Scalars['Int']['input']>;
  id?: InputMaybe<Scalars['ID']['input']>;
  intervalHours?: InputMaybe<Scalars['Int']['input']>;
  minute?: InputMaybe<Scalars['Int']['input']>;
  name: Scalars['String']['input'];
  projectId?: InputMaybe<Scalars['ID']['input']>;
  prompt: Scalars['String']['input'];
  readOnly?: InputMaybe<Scalars['Boolean']['input']>;
  skills?: InputMaybe<Array<Scalars['String']['input']>>;
  tool: Scalars['String']['input'];
  weekday?: InputMaybe<Scalars['Int']['input']>;
  weekdays?: InputMaybe<Array<Scalars['Int']['input']>>;
};

export type SaveLocalKnowledgeNoteInput = {
  content: Scalars['String']['input'];
  projectKey?: InputMaybe<Scalars['String']['input']>;
  sourceRef?: InputMaybe<Scalars['String']['input']>;
  sourceType?: InputMaybe<Scalars['String']['input']>;
  tags?: InputMaybe<Array<Scalars['String']['input']>>;
  title: Scalars['String']['input'];
};

export type SaveLocalMcpServerInput = {
  agent: Scalars['String']['input'];
  args?: InputMaybe<Array<Scalars['String']['input']>>;
  command?: InputMaybe<Scalars['String']['input']>;
  cwd?: InputMaybe<Scalars['String']['input']>;
  enabled?: InputMaybe<Scalars['Boolean']['input']>;
  env?: InputMaybe<Array<McpKeyValueInput>>;
  headers?: InputMaybe<Array<McpKeyValueInput>>;
  id?: InputMaybe<Scalars['ID']['input']>;
  name: Scalars['String']['input'];
  timeoutMs?: InputMaybe<Scalars['Int']['input']>;
  transport: Scalars['String']['input'];
  url?: InputMaybe<Scalars['String']['input']>;
};

export type SaveLocalMcpServerResult = {
  __typename?: 'SaveLocalMcpServerResult';
  message: Scalars['String']['output'];
  server: InstalledMcpServer;
};

export type SaveOpsPresetInput = {
  env?: InputMaybe<Scalars['String']['input']>;
  key: Scalars['String']['input'];
  kubeContext: Scalars['String']['input'];
  name: Scalars['String']['input'];
  namespaces: Array<OpsPresetNamespaceInput>;
};

export type SaveScenarioInput = {
  agentSlug?: InputMaybe<Scalars['String']['input']>;
  defaultProjectId?: InputMaybe<Scalars['ID']['input']>;
  defaultTool?: InputMaybe<Scalars['String']['input']>;
  description?: InputMaybe<Scalars['String']['input']>;
  greeting?: InputMaybe<Scalars['String']['input']>;
  icon?: InputMaybe<Scalars['String']['input']>;
  id?: InputMaybe<Scalars['ID']['input']>;
  key?: InputMaybe<Scalars['String']['input']>;
  kind?: InputMaybe<Scalars['String']['input']>;
  name: Scalars['String']['input'];
  placeholder?: InputMaybe<Scalars['String']['input']>;
  quickActions?: InputMaybe<Array<ScenarioQuickActionInput>>;
  readOnly?: InputMaybe<Scalars['Boolean']['input']>;
  systemPrompt?: InputMaybe<Scalars['String']['input']>;
  templateConfig?: InputMaybe<ScenarioTemplateConfigInput>;
  workflowTemplateKey?: InputMaybe<Scalars['String']['input']>;
};

export type SaveWorkflowTemplateInput = {
  alias?: InputMaybe<Scalars['String']['input']>;
  defaultTool?: InputMaybe<Scalars['String']['input']>;
  description?: InputMaybe<Scalars['String']['input']>;
  enabled?: InputMaybe<Scalars['Boolean']['input']>;
  key: Scalars['String']['input'];
  name: Scalars['String']['input'];
  steps: Array<WorkflowTemplateStepInput>;
};

export type Scenario = {
  __typename?: 'Scenario';
  activeTaskCount: Scalars['Int']['output'];
  agentSlug: Scalars['String']['output'];
  builtin: Scalars['Boolean']['output'];
  createdAt: Scalars['DateTime']['output'];
  defaultProjectId?: Maybe<Scalars['ID']['output']>;
  defaultTool: Scalars['String']['output'];
  description: Scalars['String']['output'];
  greeting: Scalars['String']['output'];
  icon: Scalars['String']['output'];
  id: Scalars['ID']['output'];
  key: Scalars['String']['output'];
  kind: Scalars['String']['output'];
  lastActivityAt?: Maybe<Scalars['DateTime']['output']>;
  lastMessagePreview?: Maybe<Scalars['String']['output']>;
  lastReplyAt?: Maybe<Scalars['DateTime']['output']>;
  name: Scalars['String']['output'];
  placeholder: Scalars['String']['output'];
  quickActions: Array<ScenarioQuickAction>;
  readOnly: Scalars['Boolean']['output'];
  runningTaskCount: Scalars['Int']['output'];
  sortOrder: Scalars['Int']['output'];
  systemPrompt: Scalars['String']['output'];
  templateConfig: ScenarioTemplateConfig;
  updatedAt: Scalars['DateTime']['output'];
  workflowTemplateKey?: Maybe<Scalars['String']['output']>;
};

export type ScenarioChainStep = {
  __typename?: 'ScenarioChainStep';
  agentSlug: Scalars['String']['output'];
  goal: Scalars['String']['output'];
  name: Scalars['String']['output'];
};

export type ScenarioChainStepInput = {
  agentSlug: Scalars['String']['input'];
  goal?: InputMaybe<Scalars['String']['input']>;
  name?: InputMaybe<Scalars['String']['input']>;
};

export type ScenarioMessage = {
  __typename?: 'ScenarioMessage';
  actionLabel?: Maybe<Scalars['String']['output']>;
  agentSlug?: Maybe<Scalars['String']['output']>;
  content: Scalars['String']['output'];
  createdAt: Scalars['DateTime']['output'];
  id: Scalars['ID']['output'];
  role: Scalars['String']['output'];
  runbookRunId?: Maybe<Scalars['ID']['output']>;
  scenarioId?: Maybe<Scalars['ID']['output']>;
  source?: Maybe<Scalars['String']['output']>;
  task?: Maybe<ScenarioTaskSummary>;
  taskId?: Maybe<Scalars['ID']['output']>;
  threadKey: Scalars['String']['output'];
  tool?: Maybe<Scalars['String']['output']>;
};

export type ScenarioParameter = {
  __typename?: 'ScenarioParameter';
  defaultValue: Scalars['String']['output'];
  key: Scalars['String']['output'];
  label: Scalars['String']['output'];
  options: Array<Scalars['String']['output']>;
  placeholder: Scalars['String']['output'];
  required: Scalars['Boolean']['output'];
  type: Scalars['String']['output'];
};

export type ScenarioParameterInput = {
  defaultValue?: InputMaybe<Scalars['String']['input']>;
  key: Scalars['String']['input'];
  label: Scalars['String']['input'];
  options?: InputMaybe<Array<Scalars['String']['input']>>;
  placeholder?: InputMaybe<Scalars['String']['input']>;
  required?: InputMaybe<Scalars['Boolean']['input']>;
  type?: InputMaybe<Scalars['String']['input']>;
};

export type ScenarioProjectThread = {
  __typename?: 'ScenarioProjectThread';
  activeTaskCount: Scalars['Int']['output'];
  defaultBranch: Scalars['String']['output'];
  gitValid: Scalars['Boolean']['output'];
  lastActivityAt?: Maybe<Scalars['DateTime']['output']>;
  lastMessagePreview?: Maybe<Scalars['String']['output']>;
  nativePositions?: Maybe<Scalars['JSON']['output']>;
  platforms: Array<Scalars['String']['output']>;
  projectId: Scalars['ID']['output'];
  projectKey: Scalars['String']['output'];
  projectName: Scalars['String']['output'];
  rootPath?: Maybe<Scalars['String']['output']>;
  threadKey: Scalars['String']['output'];
  threads: Array<ScenarioThreadItem>;
};

export type ScenarioQuickAction = {
  __typename?: 'ScenarioQuickAction';
  id: Scalars['String']['output'];
  kind: Scalars['String']['output'];
  label: Scalars['String']['output'];
  prompt: Scalars['String']['output'];
};

export type ScenarioQuickActionInput = {
  id?: InputMaybe<Scalars['String']['input']>;
  kind?: InputMaybe<Scalars['String']['input']>;
  label: Scalars['String']['input'];
  prompt: Scalars['String']['input'];
};

export type ScenarioSchedule = {
  __typename?: 'ScenarioSchedule';
  enabled: Scalars['Boolean']['output'];
  fallbackTool?: Maybe<Scalars['String']['output']>;
  frequency: Scalars['String']['output'];
  hour: Scalars['Int']['output'];
  intervalHours: Scalars['Int']['output'];
  lastFallbackKey?: Maybe<Scalars['String']['output']>;
  lastRunAt?: Maybe<Scalars['String']['output']>;
  lastRunKey?: Maybe<Scalars['String']['output']>;
  minute: Scalars['Int']['output'];
  prompt: Scalars['String']['output'];
  skills: Array<Scalars['String']['output']>;
  weekday: Scalars['Int']['output'];
  weekdays: Array<Scalars['Int']['output']>;
};

export type ScenarioScheduleInput = {
  enabled?: InputMaybe<Scalars['Boolean']['input']>;
  fallbackTool?: InputMaybe<Scalars['String']['input']>;
  frequency?: InputMaybe<Scalars['String']['input']>;
  hour?: InputMaybe<Scalars['Int']['input']>;
  intervalHours?: InputMaybe<Scalars['Int']['input']>;
  minute?: InputMaybe<Scalars['Int']['input']>;
  prompt?: InputMaybe<Scalars['String']['input']>;
  skills?: InputMaybe<Array<Scalars['String']['input']>>;
  weekday?: InputMaybe<Scalars['Int']['input']>;
  weekdays?: InputMaybe<Array<Scalars['Int']['input']>>;
};

export type ScenarioScheduledDigest = {
  __typename?: 'ScenarioScheduledDigest';
  actionLabel: Scalars['String']['output'];
  agentSlug?: Maybe<Scalars['String']['output']>;
  createdAt: Scalars['DateTime']['output'];
  id: Scalars['ID']['output'];
  latestRunId?: Maybe<Scalars['ID']['output']>;
  projectName?: Maybe<Scalars['String']['output']>;
  scenarioName: Scalars['String']['output'];
  status: Scalars['String']['output'];
  summary: Scalars['String']['output'];
  taskId?: Maybe<Scalars['ID']['output']>;
  threadKey: Scalars['String']['output'];
  title: Scalars['String']['output'];
  tool?: Maybe<Scalars['String']['output']>;
  updatedAt: Scalars['DateTime']['output'];
};

export type ScenarioTaskSummary = {
  __typename?: 'ScenarioTaskSummary';
  agentSlug: Scalars['String']['output'];
  artifactCount: Scalars['Int']['output'];
  id: Scalars['ID']['output'];
  latestActivity?: Maybe<Scalars['String']['output']>;
  latestOutput?: Maybe<Scalars['String']['output']>;
  latestRunExternalReference?: Maybe<Scalars['String']['output']>;
  latestRunId?: Maybe<Scalars['ID']['output']>;
  latestRunPlatform?: Maybe<Scalars['String']['output']>;
  latestRunStatus?: Maybe<Scalars['String']['output']>;
  latestSummary?: Maybe<Scalars['String']['output']>;
  mode: Scalars['String']['output'];
  projectId?: Maybe<Scalars['ID']['output']>;
  projectName?: Maybe<Scalars['String']['output']>;
  readOnly: Scalars['Boolean']['output'];
  status: Scalars['String']['output'];
  title: Scalars['String']['output'];
  updatedAt: Scalars['DateTime']['output'];
  workflowTemplateKey?: Maybe<Scalars['String']['output']>;
};

export type ScenarioTemplateConfig = {
  __typename?: 'ScenarioTemplateConfig';
  agentChain: Array<ScenarioChainStep>;
  confirmNotice: Scalars['String']['output'];
  guardrailMode: Scalars['String']['output'];
  parameters: Array<ScenarioParameter>;
  schedule?: Maybe<ScenarioSchedule>;
};

export type ScenarioTemplateConfigInput = {
  agentChain?: InputMaybe<Array<ScenarioChainStepInput>>;
  confirmNotice?: InputMaybe<Scalars['String']['input']>;
  guardrailMode?: InputMaybe<Scalars['String']['input']>;
  parameters?: InputMaybe<Array<ScenarioParameterInput>>;
  schedule?: InputMaybe<ScenarioScheduleInput>;
};

export type ScenarioThread = {
  __typename?: 'ScenarioThread';
  greeting: Scalars['String']['output'];
  messages: Array<ScenarioMessage>;
  placeholder: Scalars['String']['output'];
  projectId?: Maybe<Scalars['ID']['output']>;
  projectName?: Maybe<Scalars['String']['output']>;
  scenario?: Maybe<Scenario>;
  subtitle: Scalars['String']['output'];
  tasks: Array<ScenarioTaskSummary>;
  threadKey: Scalars['String']['output'];
  title: Scalars['String']['output'];
};

export type ScenarioThreadItem = {
  __typename?: 'ScenarioThreadItem';
  activeTaskCount: Scalars['Int']['output'];
  lastActivityAt?: Maybe<Scalars['DateTime']['output']>;
  lastMessagePreview?: Maybe<Scalars['String']['output']>;
  lastReplyAt?: Maybe<Scalars['DateTime']['output']>;
  messageCount: Scalars['Int']['output'];
  nativeOrder?: Maybe<Scalars['Int']['output']>;
  platform?: Maybe<Scalars['String']['output']>;
  projectId?: Maybe<Scalars['ID']['output']>;
  runId?: Maybe<Scalars['ID']['output']>;
  runningTaskCount: Scalars['Int']['output'];
  source: Scalars['String']['output'];
  status?: Maybe<Scalars['String']['output']>;
  taskId?: Maybe<Scalars['ID']['output']>;
  threadKey: Scalars['String']['output'];
  title: Scalars['String']['output'];
};

export type ScenarioWorkspaceData = {
  __typename?: 'ScenarioWorkspaceData';
  projectThreads: Array<ScenarioProjectThread>;
  scenarios: Array<Scenario>;
  standaloneThreads: Array<ScenarioThreadItem>;
};

export type SendScenarioMessageInput = {
  actionLabel?: InputMaybe<Scalars['String']['input']>;
  agentSlug?: InputMaybe<Scalars['String']['input']>;
  confirmed?: InputMaybe<Scalars['Boolean']['input']>;
  content: Scalars['String']['input'];
  continueTaskId?: InputMaybe<Scalars['ID']['input']>;
  mode?: InputMaybe<Scalars['String']['input']>;
  parameterValues?: InputMaybe<Scalars['JSON']['input']>;
  projectId?: InputMaybe<Scalars['ID']['input']>;
  readOnly?: InputMaybe<Scalars['Boolean']['input']>;
  requiresConfirmation?: InputMaybe<Scalars['Boolean']['input']>;
  threadKey: Scalars['String']['input'];
  tool?: InputMaybe<Scalars['String']['input']>;
  workflowTemplateKey?: InputMaybe<Scalars['String']['input']>;
};

export type SiYuanNotebook = {
  __typename?: 'SiYuanNotebook';
  closed: Scalars['Boolean']['output'];
  id: Scalars['String']['output'];
  name: Scalars['String']['output'];
};

export type SiYuanNotebookList = {
  __typename?: 'SiYuanNotebookList';
  error?: Maybe<Scalars['String']['output']>;
  notebooks: Array<SiYuanNotebook>;
  ok: Scalars['Boolean']['output'];
};

export type Subscription = {
  __typename?: 'Subscription';
  taskRunChanged: TaskRun;
  taskRunsChanged: TaskRun;
};


export type SubscriptiontaskRunChangedArgs = {
  taskRunId: Scalars['ID']['input'];
};

export type Task = {
  __typename?: 'Task';
  acceptance: Scalars['String']['output'];
  agentSlug: Scalars['String']['output'];
  archivedAt?: Maybe<Scalars['DateTime']['output']>;
  artifacts: Array<TaskArtifact>;
  baseBranch?: Maybe<Scalars['String']['output']>;
  baseCommit?: Maybe<Scalars['String']['output']>;
  blocker?: Maybe<TaskEnvironmentBlock>;
  branchName?: Maybe<Scalars['String']['output']>;
  brief: Scalars['String']['output'];
  completedAt?: Maybe<Scalars['DateTime']['output']>;
  confirmation?: Maybe<TaskConfirmation>;
  createdAt: Scalars['DateTime']['output'];
  dueAt?: Maybe<Scalars['DateTime']['output']>;
  id: Scalars['ID']['output'];
  isolationMode: Scalars['String']['output'];
  mergedAt?: Maybe<Scalars['DateTime']['output']>;
  mergedCommit?: Maybe<Scalars['String']['output']>;
  mode: Scalars['String']['output'];
  planNote?: Maybe<Scalars['String']['output']>;
  planPath?: Maybe<Scalars['String']['output']>;
  priority: Scalars['String']['output'];
  projectId?: Maybe<Scalars['ID']['output']>;
  projectName?: Maybe<Scalars['String']['output']>;
  readOnly: Scalars['Boolean']['output'];
  /** 完成后是否需要人工确认；普通对话关闭后直接完成，不进入待处理 */
  requiresConfirmation: Scalars['Boolean']['output'];
  reviewNote?: Maybe<Scalars['String']['output']>;
  reviewedAt?: Maybe<Scalars['DateTime']['output']>;
  runs: Array<TaskRun>;
  status: Scalars['String']['output'];
  title: Scalars['String']['output'];
  updatedAt: Scalars['DateTime']['output'];
  /** 派发时是否检索外部知识库 */
  useKnowledge: Scalars['Boolean']['output'];
  workflow?: Maybe<TaskWorkflow>;
  worktreePath?: Maybe<Scalars['String']['output']>;
  worktreeStatus?: Maybe<Scalars['String']['output']>;
};

export type TaskArtifact = {
  __typename?: 'TaskArtifact';
  availability: Scalars['String']['output'];
  createdAt: Scalars['DateTime']['output'];
  id: Scalars['ID']['output'];
  kind: Scalars['String']['output'];
  label: Scalars['String']['output'];
  lastRunId?: Maybe<Scalars['ID']['output']>;
  path: Scalars['String']['output'];
  projectName?: Maybe<Scalars['String']['output']>;
  source: Scalars['String']['output'];
  storageScope: Scalars['String']['output'];
  taskId: Scalars['ID']['output'];
};

export type TaskConfirmation = {
  __typename?: 'TaskConfirmation';
  prompt: Scalars['String']['output'];
  runId: Scalars['ID']['output'];
};

export type TaskEnvironment = {
  __typename?: 'TaskEnvironment';
  checks: Array<TaskEnvironmentCheck>;
  ready: Scalars['Boolean']['output'];
};

export type TaskEnvironmentBlock = {
  __typename?: 'TaskEnvironmentBlock';
  prompt: Scalars['String']['output'];
};

export type TaskEnvironmentCheck = {
  __typename?: 'TaskEnvironmentCheck';
  detail: Scalars['String']['output'];
  key: Scalars['String']['output'];
  label: Scalars['String']['output'];
  remedy: Scalars['String']['output'];
  status: Scalars['String']['output'];
};

export type TaskEvent = {
  __typename?: 'TaskEvent';
  agent: Scalars['String']['output'];
  cachedTokens?: Maybe<Scalars['Int']['output']>;
  createdAt: Scalars['DateTime']['output'];
  eventType: Scalars['String']['output'];
  evidence?: Maybe<Scalars['JSON']['output']>;
  id: Scalars['ID']['output'];
  idempotencyKey: Scalars['String']['output'];
  inputTokens?: Maybe<Scalars['Int']['output']>;
  modelId?: Maybe<Scalars['String']['output']>;
  outputTokens?: Maybe<Scalars['Int']['output']>;
  sequence: Scalars['Int']['output'];
  skills: Array<Scalars['String']['output']>;
  stage: TaskRunStage;
  status?: Maybe<TaskRunStatus>;
  summary: Scalars['String']['output'];
  taskRunId: Scalars['ID']['output'];
};

export type TaskImage = {
  __typename?: 'TaskImage';
  bytes: Scalars['Int']['output'];
  createdAt: Scalars['DateTime']['output'];
  id: Scalars['ID']['output'];
  label: Scalars['String']['output'];
  mime: Scalars['String']['output'];
  path: Scalars['String']['output'];
  url: Scalars['String']['output'];
};

export type TaskKnowledge = {
  __typename?: 'TaskKnowledge';
  answerAvailable: Scalars['Boolean']['output'];
  elapsedMs?: Maybe<Scalars['Int']['output']>;
  filteredOut: Scalars['Int']['output'];
  mode?: Maybe<Scalars['String']['output']>;
  sources: Array<TaskKnowledgeSource>;
  status: Scalars['String']['output'];
  unknownCitations: Array<Scalars['String']['output']>;
};

export type TaskKnowledgeSource = {
  __typename?: 'TaskKnowledgeSource';
  blockId: Scalars['String']['output'];
  citation: Scalars['String']['output'];
  citationStatus: Scalars['String']['output'];
  content?: Maybe<Scalars['String']['output']>;
  contentHash: Scalars['String']['output'];
  documentId: Scalars['String']['output'];
  documentPath?: Maybe<Scalars['String']['output']>;
  retrievedAt?: Maybe<Scalars['String']['output']>;
  sourceUri: Scalars['String']['output'];
  title?: Maybe<Scalars['String']['output']>;
};

export type TaskPrecheck = {
  __typename?: 'TaskPrecheck';
  environment: TaskEnvironment;
  expectedPaths: Array<Scalars['String']['output']>;
  warnings: Array<Scalars['String']['output']>;
};

export type TaskPulse = {
  __typename?: 'TaskPulse';
  awaitingReview: Scalars['Int']['output'];
  completedToday: Scalars['Int']['output'];
  failedToday: Scalars['Int']['output'];
  queued: Scalars['Int']['output'];
  running: Scalars['Int']['output'];
};

export type TaskRun = {
  __typename?: 'TaskRun';
  cachedTokens?: Maybe<Scalars['Int']['output']>;
  completedAt?: Maybe<Scalars['DateTime']['output']>;
  continuationStatus?: Maybe<Scalars['String']['output']>;
  currentStage: TaskRunStage;
  dirtyAtDispatch: Scalars['Boolean']['output'];
  events: Array<TaskEvent>;
  externalReference?: Maybe<Scalars['String']['output']>;
  id: Scalars['ID']['output'];
  inputTokens?: Maybe<Scalars['Int']['output']>;
  logPath?: Maybe<Scalars['String']['output']>;
  mode: Scalars['String']['output'];
  outputTokens?: Maybe<Scalars['Int']['output']>;
  platform: Scalars['String']['output'];
  primaryAgent: Scalars['String']['output'];
  projectKey?: Maybe<Scalars['String']['output']>;
  projectName?: Maybe<Scalars['String']['output']>;
  startedAt: Scalars['DateTime']['output'];
  status: TaskRunStatus;
  summary?: Maybe<Scalars['String']['output']>;
  task?: Maybe<Task>;
  taskId?: Maybe<Scalars['ID']['output']>;
  threadTotalTokens?: Maybe<Scalars['Int']['output']>;
  threadTurnCount?: Maybe<Scalars['Int']['output']>;
  title: Scalars['String']['output'];
  updatedAt: Scalars['DateTime']['output'];
  version: Scalars['Int']['output'];
};

export type TaskRunConnection = {
  __typename?: 'TaskRunConnection';
  edges: Array<TaskRunEdge>;
  pageInfo: TaskRunPageInfo;
  platformCounts: Array<TaskRunFacetCount>;
  projectCounts: Array<TaskRunFacetCount>;
  statusCounts: Array<TaskRunStatusCount>;
  totalCount: Scalars['Int']['output'];
};

export type TaskRunEdge = {
  __typename?: 'TaskRunEdge';
  cursor: Scalars['String']['output'];
  node: TaskRun;
};

export type TaskRunFacetCount = {
  __typename?: 'TaskRunFacetCount';
  count: Scalars['Int']['output'];
  key: Scalars['String']['output'];
  label?: Maybe<Scalars['String']['output']>;
  runningCount: Scalars['Int']['output'];
};

export type TaskRunFilter = {
  platform?: InputMaybe<Scalars['String']['input']>;
  primaryAgent?: InputMaybe<Scalars['String']['input']>;
  projectKey?: InputMaybe<Scalars['String']['input']>;
  search?: InputMaybe<Scalars['String']['input']>;
  statuses?: InputMaybe<Array<TaskRunStatus>>;
};

export type TaskRunMessage = {
  __typename?: 'TaskRunMessage';
  content: Scalars['String']['output'];
  createdAt: Scalars['DateTime']['output'];
  role: Scalars['String']['output'];
  step?: Maybe<Scalars['Int']['output']>;
};

export type TaskRunPageInfo = {
  __typename?: 'TaskRunPageInfo';
  endCursor?: Maybe<Scalars['String']['output']>;
  hasNextPage: Scalars['Boolean']['output'];
};

export type TaskRunStage =
  | 'DELIVERY'
  | 'EXECUTION'
  | 'INTAKE'
  | 'PLANNING'
  | 'VERIFICATION';

export type TaskRunStatus =
  | 'CANCELLED'
  | 'COMPLETED'
  | 'FAILED'
  | 'QUEUED'
  | 'RUNNING'
  | 'WAITING_CONFIRMATION';

export type TaskRunStatusCount = {
  __typename?: 'TaskRunStatusCount';
  count: Scalars['Int']['output'];
  status: TaskRunStatus;
};

export type TaskRunTool = {
  __typename?: 'TaskRunTool';
  createdAt: Scalars['DateTime']['output'];
  detail: Scalars['String']['output'];
  name: Scalars['String']['output'];
  redacted: Scalars['Boolean']['output'];
  result: Scalars['String']['output'];
  resultTruncated: Scalars['Boolean']['output'];
  step?: Maybe<Scalars['Int']['output']>;
};

export type TaskRunTrace = {
  __typename?: 'TaskRunTrace';
  messages: Array<TaskRunMessage>;
  source: Scalars['String']['output'];
  tools: Array<TaskRunTool>;
  truncated: Scalars['Boolean']['output'];
  turn?: Maybe<Scalars['Int']['output']>;
};

export type TaskTemplate = {
  __typename?: 'TaskTemplate';
  acceptance: Scalars['String']['output'];
  agentSlug: Scalars['String']['output'];
  brief: Scalars['String']['output'];
  createdAt: Scalars['DateTime']['output'];
  id: Scalars['ID']['output'];
  name: Scalars['String']['output'];
  priority: Scalars['String']['output'];
  readOnly: Scalars['Boolean']['output'];
  title: Scalars['String']['output'];
};

export type TaskTickerHealth = {
  __typename?: 'TaskTickerHealth';
  errorCount: Scalars['Int']['output'];
  lastError?: Maybe<Scalars['String']['output']>;
  lastRunAt?: Maybe<Scalars['DateTime']['output']>;
  lastSuccessAt?: Maybe<Scalars['DateTime']['output']>;
  runCount: Scalars['Int']['output'];
  startedAt?: Maybe<Scalars['DateTime']['output']>;
  status: Scalars['String']['output'];
};

export type TaskWorkflow = {
  __typename?: 'TaskWorkflow';
  currentStep: Scalars['Int']['output'];
  definition?: Maybe<Scalars['JSON']['output']>;
  id: Scalars['ID']['output'];
  input: Scalars['JSON']['output'];
  note?: Maybe<Scalars['String']['output']>;
  publicationId?: Maybe<Scalars['ID']['output']>;
  reworkCount: Scalars['Int']['output'];
  runId?: Maybe<Scalars['ID']['output']>;
  status: Scalars['String']['output'];
  steps: Array<WorkflowStep>;
  taskId: Scalars['ID']['output'];
  templateKey: Scalars['String']['output'];
  templateVersion: Scalars['Int']['output'];
  version: Scalars['Int']['output'];
};

export type TaskWorktreeDiff = {
  __typename?: 'TaskWorktreeDiff';
  baseBranch: Scalars['String']['output'];
  baseCommit: Scalars['String']['output'];
  branchName: Scalars['String']['output'];
  files: Array<TaskWorktreeDiffFile>;
  projectName: Scalars['String']['output'];
  repoPath: Scalars['String']['output'];
  taskId: Scalars['ID']['output'];
  totalAdded: Scalars['Int']['output'];
  totalFiles: Scalars['Int']['output'];
  totalRemoved: Scalars['Int']['output'];
  worktreePath: Scalars['String']['output'];
  worktreeStatus?: Maybe<Scalars['String']['output']>;
};

export type TaskWorktreeDiffFile = {
  __typename?: 'TaskWorktreeDiffFile';
  added: Scalars['Int']['output'];
  isBinary: Scalars['Boolean']['output'];
  patch: Scalars['String']['output'];
  path: Scalars['String']['output'];
  removed: Scalars['Int']['output'];
  status: Scalars['String']['output'];
  truncated: Scalars['Boolean']['output'];
};

export type TeamDeliveryStat = {
  __typename?: 'TeamDeliveryStat';
  added: Scalars['Int']['output'];
  byDirectory: Array<DeliveryDirectoryStat>;
  byProject: Array<DeliveryProjectStat>;
  /** 有交付统计的运行数 */
  coveredRuns: Scalars['Int']['output'];
  files: Scalars['Int']['output'];
  removed: Scalars['Int']['output'];
  totalRuns: Scalars['Int']['output'];
  uncategorized: DeliveryStat;
};

export type TeamRuntimeOverview = {
  __typename?: 'TeamRuntimeOverview';
  activeTasks: Array<ActiveTaskRun>;
  agents: Array<AgentRuntimeMetric>;
  cachedTokenCoverage: RuntimeMetricCoverage;
  cachedTokens: Scalars['Float']['output'];
  inputTokenCoverage: RuntimeMetricCoverage;
  inputTokens: Scalars['Float']['output'];
  outputTokenCoverage: RuntimeMetricCoverage;
  outputTokens: Scalars['Float']['output'];
  queuedCount: Scalars['Int']['output'];
  runningCount: Scalars['Int']['output'];
  totalTaskCount: Scalars['Int']['output'];
  totalTokenCoverage: RuntimeMetricCoverage;
  totalTokens: Scalars['Float']['output'];
  totalWorkCount: Scalars['Int']['output'];
  trackedWorkCount: Scalars['Int']['output'];
  waitingCount: Scalars['Int']['output'];
};

export type TeamWeeklyReport = {
  __typename?: 'TeamWeeklyReport';
  byPlatform: Array<WeeklyBreakdownStat>;
  byProject: Array<WeeklyBreakdownStat>;
  cachedTokens: Scalars['Float']['output'];
  cancelledTasks: Scalars['Int']['output'];
  completed: Array<WeeklyTaskItem>;
  completedTasks: Scalars['Int']['output'];
  contributions: Array<WeeklyAgentContribution>;
  dailyTrend: Array<WeeklyDailyTrend>;
  delivery: TeamDeliveryStat;
  failedTasks: Scalars['Int']['output'];
  failures: Array<WeeklyTaskItem>;
  from: Scalars['DateTime']['output'];
  generatedAt: Scalars['DateTime']['output'];
  headline: Scalars['String']['output'];
  inputTokens: Scalars['Float']['output'];
  outputTokens: Scalars['Float']['output'];
  pending: Array<WeeklyTaskItem>;
  pendingTasks: Scalars['Int']['output'];
  to: Scalars['DateTime']['output'];
  totalTasks: Scalars['Int']['output'];
  totalTokenCoverage: RuntimeMetricCoverage;
  totalTokens: Scalars['Float']['output'];
};

export type TestLocalMcpServerResult = {
  __typename?: 'TestLocalMcpServerResult';
  detail: Scalars['String']['output'];
  latencyMs: Scalars['Int']['output'];
  ok: Scalars['Boolean']['output'];
  summary: Scalars['String']['output'];
};

export type UpdateCalendarEventInput = {
  allDay?: InputMaybe<Scalars['Boolean']['input']>;
  calendarId?: InputMaybe<Scalars['String']['input']>;
  endAt?: InputMaybe<Scalars['DateTime']['input']>;
  id: Scalars['String']['input'];
  location?: InputMaybe<Scalars['String']['input']>;
  notes?: InputMaybe<Scalars['String']['input']>;
  startAt?: InputMaybe<Scalars['DateTime']['input']>;
  title?: InputMaybe<Scalars['String']['input']>;
};

export type UpdateCalendarTodoInput = {
  autoDispatchScenarioKey?: InputMaybe<Scalars['String']['input']>;
  category?: InputMaybe<Scalars['String']['input']>;
  dueAt?: InputMaybe<Scalars['DateTime']['input']>;
  estimatedMinutes?: InputMaybe<Scalars['Int']['input']>;
  id: Scalars['ID']['input'];
  notes?: InputMaybe<Scalars['String']['input']>;
  priority?: InputMaybe<Scalars['String']['input']>;
  projectId?: InputMaybe<Scalars['String']['input']>;
  status?: InputMaybe<Scalars['String']['input']>;
  title?: InputMaybe<Scalars['String']['input']>;
};

export type UpdateInstalledSkillResult = {
  __typename?: 'UpdateInstalledSkillResult';
  message: Scalars['String']['output'];
  skill: InstalledSkill;
};

export type UpdateRemoteAppInput = {
  icon?: InputMaybe<Scalars['String']['input']>;
  name?: InputMaybe<Scalars['String']['input']>;
  url?: InputMaybe<Scalars['String']['input']>;
};

export type UpdateTaskInput = {
  acceptance?: InputMaybe<Scalars['String']['input']>;
  agentSlug?: InputMaybe<Scalars['String']['input']>;
  baseBranch?: InputMaybe<Scalars['String']['input']>;
  brief?: InputMaybe<Scalars['String']['input']>;
  dueAt?: InputMaybe<Scalars['DateTime']['input']>;
  isolationMode?: InputMaybe<Scalars['String']['input']>;
  mode?: InputMaybe<Scalars['String']['input']>;
  priority?: InputMaybe<Scalars['String']['input']>;
  projectId?: InputMaybe<Scalars['ID']['input']>;
  readOnly?: InputMaybe<Scalars['Boolean']['input']>;
  title?: InputMaybe<Scalars['String']['input']>;
  useKnowledge?: InputMaybe<Scalars['Boolean']['input']>;
};

export type UpdateTaskTemplateInput = {
  acceptance?: InputMaybe<Scalars['String']['input']>;
  agentSlug?: InputMaybe<Scalars['String']['input']>;
  brief?: InputMaybe<Scalars['String']['input']>;
  name?: InputMaybe<Scalars['String']['input']>;
  priority?: InputMaybe<Scalars['String']['input']>;
  readOnly?: InputMaybe<Scalars['Boolean']['input']>;
  title?: InputMaybe<Scalars['String']['input']>;
};

export type UpdateWorkspaceProjectInput = {
  defaultBranch?: InputMaybe<Scalars['String']['input']>;
  name?: InputMaybe<Scalars['String']['input']>;
  symlinkPaths?: InputMaybe<Array<Scalars['String']['input']>>;
};

export type UploadTaskImageInput = {
  dataUrl: Scalars['String']['input'];
  name?: InputMaybe<Scalars['String']['input']>;
};

export type WeeklyAgentContribution = {
  __typename?: 'WeeklyAgentContribution';
  agent: Scalars['String']['output'];
  tokenCoverage: RuntimeMetricCoverage;
  totalTokens: Scalars['Float']['output'];
  trackedWorkCount: Scalars['Int']['output'];
  workCount: Scalars['Int']['output'];
};

export type WeeklyBreakdownStat = {
  __typename?: 'WeeklyBreakdownStat';
  avgTurnsPerThread: Scalars['Float']['output'];
  completedCount: Scalars['Int']['output'];
  failedCount: Scalars['Int']['output'];
  key: Scalars['String']['output'];
  label: Scalars['String']['output'];
  threadCount: Scalars['Int']['output'];
  totalTokens: Scalars['Float']['output'];
  turnCount: Scalars['Int']['output'];
};

export type WeeklyDailyTrend = {
  __typename?: 'WeeklyDailyTrend';
  date: Scalars['String']['output'];
  threadCount: Scalars['Int']['output'];
  totalTokens: Scalars['Float']['output'];
  turnCount: Scalars['Int']['output'];
};

export type WeeklyTaskItem = {
  __typename?: 'WeeklyTaskItem';
  currentStage: TaskRunStage;
  id: Scalars['ID']['output'];
  primaryAgent: Scalars['String']['output'];
  status: TaskRunStatus;
  summary?: Maybe<Scalars['String']['output']>;
  title: Scalars['String']['output'];
  updatedAt: Scalars['DateTime']['output'];
};

export type WorkbenchCommandResult = {
  __typename?: 'WorkbenchCommandResult';
  command: Scalars['String']['output'];
  cwd: Scalars['String']['output'];
  durationMs: Scalars['Int']['output'];
  exitCode?: Maybe<Scalars['Int']['output']>;
  reason: Scalars['String']['output'];
  riskLevel: Scalars['String']['output'];
  status: Scalars['String']['output'];
  stderr: Scalars['String']['output'];
  stdout: Scalars['String']['output'];
  truncated: Scalars['Boolean']['output'];
};

export type WorkbenchCommitResult = {
  __typename?: 'WorkbenchCommitResult';
  hash: Scalars['String']['output'];
  shortHash: Scalars['String']['output'];
  summary: Scalars['String']['output'];
};

export type WorkbenchDirectoryEntry = {
  __typename?: 'WorkbenchDirectoryEntry';
  gitStatus?: Maybe<Scalars['String']['output']>;
  kind: Scalars['String']['output'];
  name: Scalars['String']['output'];
  path: Scalars['String']['output'];
  sensitive: Scalars['Boolean']['output'];
  size?: Maybe<Scalars['Int']['output']>;
};

export type WorkbenchFileContent = {
  __typename?: 'WorkbenchFileContent';
  absolutePath: Scalars['String']['output'];
  binary: Scalars['Boolean']['output'];
  content: Scalars['String']['output'];
  language: Scalars['String']['output'];
  lineCount: Scalars['Int']['output'];
  name: Scalars['String']['output'];
  path: Scalars['String']['output'];
  size: Scalars['Int']['output'];
  truncated: Scalars['Boolean']['output'];
};

export type WorkbenchGitCommit = {
  __typename?: 'WorkbenchGitCommit';
  author: Scalars['String']['output'];
  date: Scalars['String']['output'];
  hash: Scalars['String']['output'];
  shortHash: Scalars['String']['output'];
  subject: Scalars['String']['output'];
};

export type WorkbenchGitDiff = {
  __typename?: 'WorkbenchGitDiff';
  added: Scalars['Int']['output'];
  diff: Scalars['String']['output'];
  removed: Scalars['Int']['output'];
  title: Scalars['String']['output'];
  truncated: Scalars['Boolean']['output'];
};

export type WorkbenchGitFile = {
  __typename?: 'WorkbenchGitFile';
  indexStatus: Scalars['String']['output'];
  path: Scalars['String']['output'];
  staged: Scalars['Boolean']['output'];
  untracked: Scalars['Boolean']['output'];
  worktreeStatus: Scalars['String']['output'];
};

export type WorkbenchGitStatus = {
  __typename?: 'WorkbenchGitStatus';
  ahead: Scalars['Int']['output'];
  behind: Scalars['Int']['output'];
  branch: Scalars['String']['output'];
  commits: Array<WorkbenchGitCommit>;
  error?: Maybe<Scalars['String']['output']>;
  files: Array<WorkbenchGitFile>;
  valid: Scalars['Boolean']['output'];
};

export type WorkbenchSearchHit = {
  __typename?: 'WorkbenchSearchHit';
  line: Scalars['Int']['output'];
  name: Scalars['String']['output'];
  path: Scalars['String']['output'];
  text: Scalars['String']['output'];
};

export type WorkflowAttempt = {
  __typename?: 'WorkflowAttempt';
  artifactId?: Maybe<Scalars['ID']['output']>;
  cachedTokens?: Maybe<Scalars['Int']['output']>;
  contentHash?: Maybe<Scalars['String']['output']>;
  error?: Maybe<Scalars['String']['output']>;
  finishedAt?: Maybe<Scalars['DateTime']['output']>;
  id: Scalars['ID']['output'];
  inputTokens?: Maybe<Scalars['Int']['output']>;
  logPath?: Maybe<Scalars['String']['output']>;
  number: Scalars['Int']['output'];
  output?: Maybe<Scalars['JSON']['output']>;
  outputTokens?: Maybe<Scalars['Int']['output']>;
  sessionId?: Maybe<Scalars['String']['output']>;
  startedAt: Scalars['DateTime']['output'];
  status: Scalars['String']['output'];
};

export type WorkflowStep = {
  __typename?: 'WorkflowStep';
  agentSlug: Scalars['String']['output'];
  attemptCount: Scalars['Int']['output'];
  attempts: Array<WorkflowAttempt>;
  id: Scalars['ID']['output'];
  key: Scalars['String']['output'];
  kind: Scalars['String']['output'];
  name: Scalars['String']['output'];
  ordinal: Scalars['Int']['output'];
  status: Scalars['String']['output'];
};

export type WorkflowTemplate = {
  __typename?: 'WorkflowTemplate';
  alias?: Maybe<Scalars['String']['output']>;
  builtin?: Maybe<Scalars['Boolean']['output']>;
  defaultTool?: Maybe<Scalars['String']['output']>;
  description?: Maybe<Scalars['String']['output']>;
  enabled?: Maybe<Scalars['Boolean']['output']>;
  key: Scalars['String']['output'];
  name: Scalars['String']['output'];
  readOnly?: Maybe<Scalars['Boolean']['output']>;
  steps: Array<WorkflowTemplateStep>;
  version: Scalars['Int']['output'];
};

export type WorkflowTemplateStep = {
  __typename?: 'WorkflowTemplateStep';
  agentSlug: Scalars['String']['output'];
  inputFrom?: Maybe<Array<Scalars['String']['output']>>;
  key: Scalars['String']['output'];
  kind: Scalars['String']['output'];
  name: Scalars['String']['output'];
  prompt?: Maybe<Scalars['String']['output']>;
};

export type WorkflowTemplateStepInput = {
  agentSlug: Scalars['String']['input'];
  inputFrom?: InputMaybe<Array<Scalars['String']['input']>>;
  key: Scalars['String']['input'];
  kind: Scalars['String']['input'];
  name: Scalars['String']['input'];
  prompt?: InputMaybe<Scalars['String']['input']>;
};

export type WorkspaceProject = {
  __typename?: 'WorkspaceProject';
  activeWorktreeCount: Scalars['Int']['output'];
  branches: Array<Scalars['String']['output']>;
  changedCount: Scalars['Int']['output'];
  createdAt: Scalars['DateTime']['output'];
  currentBranch: Scalars['String']['output'];
  defaultBranch: Scalars['String']['output'];
  dirty: Scalars['Boolean']['output'];
  gitError?: Maybe<Scalars['String']['output']>;
  gitValid: Scalars['Boolean']['output'];
  id: Scalars['ID']['output'];
  isBuiltin: Scalars['Boolean']['output'];
  key: Scalars['String']['output'];
  name: Scalars['String']['output'];
  repoPath: Scalars['String']['output'];
  symlinkPaths: Array<Scalars['String']['output']>;
  updatedAt: Scalars['DateTime']['output'];
};

export type WorkspaceSearchArtifactHit = {
  __typename?: 'WorkspaceSearchArtifactHit';
  createdAt: Scalars['DateTime']['output'];
  id: Scalars['ID']['output'];
  kind: Scalars['String']['output'];
  label: Scalars['String']['output'];
  path: Scalars['String']['output'];
  taskId: Scalars['ID']['output'];
};

export type WorkspaceSearchKnowledgeHit = {
  __typename?: 'WorkspaceSearchKnowledgeHit';
  content: Scalars['String']['output'];
  createdAt: Scalars['String']['output'];
  excerpt: Scalars['String']['output'];
  id: Scalars['ID']['output'];
  path: Scalars['String']['output'];
  projectKey: Scalars['String']['output'];
  tags: Array<Scalars['String']['output']>;
  title: Scalars['String']['output'];
};

export type WorkspaceSearchMessageHit = {
  __typename?: 'WorkspaceSearchMessageHit';
  createdAt: Scalars['DateTime']['output'];
  id: Scalars['ID']['output'];
  role: Scalars['String']['output'];
  snippet: Scalars['String']['output'];
  threadKey: Scalars['String']['output'];
};

export type WorkspaceSearchResult = {
  __typename?: 'WorkspaceSearchResult';
  artifacts: Array<WorkspaceSearchArtifactHit>;
  knowledge: Array<WorkspaceSearchKnowledgeHit>;
  messages: Array<WorkspaceSearchMessageHit>;
  runs: Array<WorkspaceSearchRunHit>;
};

export type WorkspaceSearchRunHit = {
  __typename?: 'WorkspaceSearchRunHit';
  id: Scalars['ID']['output'];
  platform: Scalars['String']['output'];
  primaryAgent: Scalars['String']['output'];
  projectName?: Maybe<Scalars['String']['output']>;
  status: Scalars['String']['output'];
  summary?: Maybe<Scalars['String']['output']>;
  title: Scalars['String']['output'];
  updatedAt: Scalars['DateTime']['output'];
};

export type WorkspaceStatus = {
  __typename?: 'WorkspaceStatus';
  artifactsRoot: Scalars['String']['output'];
  changedCount: Scalars['Int']['output'];
  dirty: Scalars['Boolean']['output'];
};

type MaybeOrArrayOfMaybe<T> = T | Maybe<T> | Maybe<T>[];
type AllMappedModels = MaybeOrArrayOfMaybe<KnowledgePublication | OpsPreset | RemoteApp | RoleEvaluation | RunbookRun | Scenario | ScenarioMessage | Task | TaskArtifact | TaskEvent | TaskImage | TaskRun | TaskTemplate | TaskWorkflow | WorkflowAttempt | WorkflowStep | WorkflowTemplate | WorkspaceProject>


export type ResolverTypeWrapper<T> = Promise<T> | T;

export type Resolver<TResult, TParent = Record<PropertyKey, never>, TContext = Record<PropertyKey, never>, TArgs = Record<PropertyKey, never>> = ResolverFn<TResult, TParent, TContext, TArgs>;

export type SubscriptionSubscribeFn<TResult, TParent, TContext, TArgs> = (
  parent: TParent,
  args: TArgs,
  context: TContext,
  info: GraphQLResolveInfo
) => AsyncIterable<TResult> | Promise<AsyncIterable<TResult>>;

export type SubscriptionResolveFn<TResult, TParent, TContext, TArgs> = (
  parent: TParent,
  args: TArgs,
  context: TContext,
  info: GraphQLResolveInfo
) => TResult | Promise<TResult>;

export interface SubscriptionSubscriberObject<TResult, TKey extends string, TParent, TContext, TArgs> {
  subscribe: SubscriptionSubscribeFn<{ [key in TKey]: TResult }, TParent, TContext, TArgs>;
  resolve?: SubscriptionResolveFn<TResult, { [key in TKey]: TResult }, TContext, TArgs>;
}

export interface SubscriptionResolverObject<TResult, TParent, TContext, TArgs> {
  subscribe: SubscriptionSubscribeFn<any, TParent, TContext, TArgs>;
  resolve: SubscriptionResolveFn<TResult, any, TContext, TArgs>;
}

export type SubscriptionObject<TResult, TKey extends string, TParent, TContext, TArgs> =
  | SubscriptionSubscriberObject<TResult, TKey, TParent, TContext, TArgs>
  | SubscriptionResolverObject<TResult, TParent, TContext, TArgs>;

export type SubscriptionResolver<TResult, TKey extends string, TParent = Record<PropertyKey, never>, TContext = Record<PropertyKey, never>, TArgs = Record<PropertyKey, never>> =
  | ((...args: any[]) => SubscriptionObject<TResult, TKey, TParent, TContext, TArgs>)
  | SubscriptionObject<TResult, TKey, TParent, TContext, TArgs>;

export type TypeResolveFn<TTypes, TParent = Record<PropertyKey, never>, TContext = Record<PropertyKey, never>> = (
  parent: TParent,
  context: TContext,
  info: GraphQLResolveInfo
) => Maybe<TTypes> | Promise<Maybe<TTypes>>;

export type IsTypeOfResolverFn<T = Record<PropertyKey, never>, TContext = Record<PropertyKey, never>> = (obj: T, context: TContext, info: GraphQLResolveInfo) => boolean | Promise<boolean>;

export type NextResolverFn<T> = () => Promise<T>;

export type DirectiveResolverFn<TResult = Record<PropertyKey, never>, TParent = Record<PropertyKey, never>, TContext = Record<PropertyKey, never>, TArgs = Record<PropertyKey, never>> = (
  next: NextResolverFn<TResult>,
  parent: TParent,
  args: TArgs,
  context: TContext,
  info: GraphQLResolveInfo
) => TResult | Promise<TResult>;





/** Mapping between all available schema types and the resolvers types */
export type ResolversTypes = {
  ActiveTaskRun: ResolverTypeWrapper<ActiveTaskRun>;
  AddTaskArtifactInput: AddTaskArtifactInput;
  AgentCapabilityHealth: ResolverTypeWrapper<AgentCapabilityHealth>;
  AgentRuntimeMetric: ResolverTypeWrapper<AgentRuntimeMetric>;
  AppendTaskEventInput: AppendTaskEventInput;
  AppendTaskEventResult: ResolverTypeWrapper<Omit<AppendTaskEventResult, 'event' | 'taskRun'> & { event: ResolversTypes['TaskEvent'], taskRun: ResolversTypes['TaskRun'] }>;
  AutomationItem: ResolverTypeWrapper<AutomationItem>;
  AutomationOutputItem: ResolverTypeWrapper<AutomationOutputItem>;
  AutomationSchedule: ResolverTypeWrapper<AutomationSchedule>;
  BigInt: ResolverTypeWrapper<Scalars['BigInt']['output']>;
  Boolean: ResolverTypeWrapper<Scalars['Boolean']['output']>;
  Byte: ResolverTypeWrapper<Scalars['Byte']['output']>;
  CalendarBindingSummary: ResolverTypeWrapper<CalendarBindingSummary>;
  CalendarBridgeStatus: ResolverTypeWrapper<CalendarBridgeStatus>;
  CalendarDelegationResult: ResolverTypeWrapper<CalendarDelegationResult>;
  CalendarTodoItem: ResolverTypeWrapper<CalendarTodoItem>;
  CalendarWorkspacePayload: ResolverTypeWrapper<CalendarWorkspacePayload>;
  CapabilityApplyResult: ResolverTypeWrapper<CapabilityApplyResult>;
  CapabilityCliCheck: ResolverTypeWrapper<CapabilityCliCheck>;
  CapabilityFixItem: ResolverTypeWrapper<CapabilityFixItem>;
  CapabilityFixPlan: ResolverTypeWrapper<CapabilityFixPlan>;
  CapabilityFixResult: ResolverTypeWrapper<CapabilityFixResult>;
  CapabilityFixStep: ResolverTypeWrapper<CapabilityFixStep>;
  CapabilityHealth: ResolverTypeWrapper<CapabilityHealth>;
  CapabilityPlatformReport: ResolverTypeWrapper<CapabilityPlatformReport>;
  CapabilitySkillCheck: ResolverTypeWrapper<CapabilitySkillCheck>;
  CapabilitySummary: ResolverTypeWrapper<CapabilitySummary>;
  CapabilityToolCheck: ResolverTypeWrapper<CapabilityToolCheck>;
  Cedar: ResolverTypeWrapper<Cedar>;
  CleanupLegacySyncedMessagesResult: ResolverTypeWrapper<CleanupLegacySyncedMessagesResult>;
  CreateCalendarEventInput: CreateCalendarEventInput;
  CreateCalendarTodoInput: CreateCalendarTodoInput;
  CreateRemoteAppInput: CreateRemoteAppInput;
  CreateTaskInput: CreateTaskInput;
  CreateTaskRunInput: CreateTaskRunInput;
  CreateTaskTemplateInput: CreateTaskTemplateInput;
  CreateWorkflowTaskInput: CreateWorkflowTaskInput;
  CreateWorkspaceProjectInput: CreateWorkspaceProjectInput;
  Date: ResolverTypeWrapper<Scalars['Date']['output']>;
  DateTime: ResolverTypeWrapper<Scalars['DateTime']['output']>;
  DelegateCalendarItemInput: DelegateCalendarItemInput;
  DeleteLocalMcpServerResult: ResolverTypeWrapper<DeleteLocalMcpServerResult>;
  DeliveryDirectoryStat: ResolverTypeWrapper<DeliveryDirectoryStat>;
  DeliveryProjectStat: ResolverTypeWrapper<DeliveryProjectStat>;
  DeliveryStat: ResolverTypeWrapper<DeliveryStat>;
  DispatchRoleEvaluationInput: DispatchRoleEvaluationInput;
  File: ResolverTypeWrapper<Scalars['File']['output']>;
  Float: ResolverTypeWrapper<Scalars['Float']['output']>;
  FreeTimeSlot: ResolverTypeWrapper<FreeTimeSlot>;
  GitRepoProbe: ResolverTypeWrapper<GitRepoProbe>;
  ID: ResolverTypeWrapper<Scalars['ID']['output']>;
  InstalledMcpKeyValue: ResolverTypeWrapper<InstalledMcpKeyValue>;
  InstalledMcpServer: ResolverTypeWrapper<InstalledMcpServer>;
  InstalledPlugin: ResolverTypeWrapper<InstalledPlugin>;
  InstalledSkill: ResolverTypeWrapper<InstalledSkill>;
  Int: ResolverTypeWrapper<Scalars['Int']['output']>;
  JSON: ResolverTypeWrapper<Scalars['JSON']['output']>;
  JSONObject: ResolverTypeWrapper<Scalars['JSONObject']['output']>;
  KnowledgePublication: ResolverTypeWrapper<MergePrismaWithSdlTypes<PrismaKnowledgePublication, MakeRelationsOptional<KnowledgePublication, AllMappedModels>, AllMappedModels>>;
  KnowledgePublicationTargets: ResolverTypeWrapper<KnowledgePublicationTargets>;
  KubeContextProbe: ResolverTypeWrapper<KubeContextProbe>;
  LocalAgentProject: ResolverTypeWrapper<LocalAgentProject>;
  LocalCalendar: ResolverTypeWrapper<LocalCalendar>;
  LocalCalendarEvent: ResolverTypeWrapper<LocalCalendarEvent>;
  LocalDataMaintenanceInfo: ResolverTypeWrapper<LocalDataMaintenanceInfo>;
  LocalKnowledgeNote: ResolverTypeWrapper<LocalKnowledgeNote>;
  McpKeyValueInput: McpKeyValueInput;
  Mutation: ResolverTypeWrapper<Record<PropertyKey, never>>;
  OpsPreset: ResolverTypeWrapper<MergePrismaWithSdlTypes<PrismaOpsPreset, MakeRelationsOptional<OpsPreset, AllMappedModels>, AllMappedModels>>;
  OpsPresetApp: ResolverTypeWrapper<OpsPresetApp>;
  OpsPresetAppInput: OpsPresetAppInput;
  OpsPresetNamespace: ResolverTypeWrapper<OpsPresetNamespace>;
  OpsPresetNamespaceInput: OpsPresetNamespaceInput;
  PrepareK8sDeployInput: PrepareK8sDeployInput;
  PrepareKnowledgePublicationInput: PrepareKnowledgePublicationInput;
  Query: ResolverTypeWrapper<Record<PropertyKey, never>>;
  RagKnowledgeAgent: ResolverTypeWrapper<RagKnowledgeAgent>;
  RagKnowledgeCheck: ResolverTypeWrapper<RagKnowledgeCheck>;
  RagKnowledgeSource: ResolverTypeWrapper<RagKnowledgeSource>;
  RagKnowledgeSourceInput: RagKnowledgeSourceInput;
  RagKnowledgeTest: ResolverTypeWrapper<RagKnowledgeTest>;
  Redwood: ResolverTypeWrapper<Redwood>;
  RemoteApp: ResolverTypeWrapper<MergePrismaWithSdlTypes<PrismaRemoteApp, MakeRelationsOptional<RemoteApp, AllMappedModels>, AllMappedModels>>;
  RoleEvaluation: ResolverTypeWrapper<MergePrismaWithSdlTypes<PrismaRoleEvaluation, MakeRelationsOptional<RoleEvaluation, AllMappedModels>, AllMappedModels>>;
  RoleEvaluationDispatch: ResolverTypeWrapper<RoleEvaluationDispatch>;
  RoleEvaluationMessage: ResolverTypeWrapper<RoleEvaluationMessage>;
  RoleEvaluationTool: ResolverTypeWrapper<RoleEvaluationTool>;
  RunAutomationResult: ResolverTypeWrapper<RunAutomationResult>;
  RunK8sReadonlyInput: RunK8sReadonlyInput;
  RunbookAgentAnalysisResult: ResolverTypeWrapper<RunbookAgentAnalysisResult>;
  RunbookRun: ResolverTypeWrapper<MergePrismaWithSdlTypes<PrismaRunbookRun, MakeRelationsOptional<RunbookRun, AllMappedModels>, AllMappedModels>>;
  RuntimeComponentHealth: ResolverTypeWrapper<RuntimeComponentHealth>;
  RuntimeHealth: ResolverTypeWrapper<RuntimeHealth>;
  RuntimeMetricCoverage: RuntimeMetricCoverage;
  RuntimeTimeRange: RuntimeTimeRange;
  SaveAutomationInput: SaveAutomationInput;
  SaveLocalKnowledgeNoteInput: SaveLocalKnowledgeNoteInput;
  SaveLocalMcpServerInput: SaveLocalMcpServerInput;
  SaveLocalMcpServerResult: ResolverTypeWrapper<SaveLocalMcpServerResult>;
  SaveOpsPresetInput: SaveOpsPresetInput;
  SaveScenarioInput: SaveScenarioInput;
  SaveWorkflowTemplateInput: SaveWorkflowTemplateInput;
  Scenario: ResolverTypeWrapper<MergePrismaWithSdlTypes<PrismaScenario, MakeRelationsOptional<Scenario, AllMappedModels>, AllMappedModels>>;
  ScenarioChainStep: ResolverTypeWrapper<ScenarioChainStep>;
  ScenarioChainStepInput: ScenarioChainStepInput;
  ScenarioMessage: ResolverTypeWrapper<MergePrismaWithSdlTypes<PrismaScenarioMessage, MakeRelationsOptional<ScenarioMessage, AllMappedModels>, AllMappedModels>>;
  ScenarioParameter: ResolverTypeWrapper<ScenarioParameter>;
  ScenarioParameterInput: ScenarioParameterInput;
  ScenarioProjectThread: ResolverTypeWrapper<ScenarioProjectThread>;
  ScenarioQuickAction: ResolverTypeWrapper<ScenarioQuickAction>;
  ScenarioQuickActionInput: ScenarioQuickActionInput;
  ScenarioSchedule: ResolverTypeWrapper<ScenarioSchedule>;
  ScenarioScheduleInput: ScenarioScheduleInput;
  ScenarioScheduledDigest: ResolverTypeWrapper<ScenarioScheduledDigest>;
  ScenarioTaskSummary: ResolverTypeWrapper<ScenarioTaskSummary>;
  ScenarioTemplateConfig: ResolverTypeWrapper<ScenarioTemplateConfig>;
  ScenarioTemplateConfigInput: ScenarioTemplateConfigInput;
  ScenarioThread: ResolverTypeWrapper<Omit<ScenarioThread, 'messages' | 'scenario'> & { messages: Array<ResolversTypes['ScenarioMessage']>, scenario: Maybe<ResolversTypes['Scenario']> }>;
  ScenarioThreadItem: ResolverTypeWrapper<ScenarioThreadItem>;
  ScenarioWorkspaceData: ResolverTypeWrapper<Omit<ScenarioWorkspaceData, 'scenarios'> & { scenarios: Array<ResolversTypes['Scenario']> }>;
  SendScenarioMessageInput: SendScenarioMessageInput;
  SiYuanNotebook: ResolverTypeWrapper<SiYuanNotebook>;
  SiYuanNotebookList: ResolverTypeWrapper<SiYuanNotebookList>;
  String: ResolverTypeWrapper<Scalars['String']['output']>;
  Subscription: ResolverTypeWrapper<Record<PropertyKey, never>>;
  Task: ResolverTypeWrapper<MergePrismaWithSdlTypes<PrismaTask, MakeRelationsOptional<Task, AllMappedModels>, AllMappedModels>>;
  TaskArtifact: ResolverTypeWrapper<MergePrismaWithSdlTypes<PrismaTaskArtifact, MakeRelationsOptional<TaskArtifact, AllMappedModels>, AllMappedModels>>;
  TaskConfirmation: ResolverTypeWrapper<TaskConfirmation>;
  TaskEnvironment: ResolverTypeWrapper<TaskEnvironment>;
  TaskEnvironmentBlock: ResolverTypeWrapper<TaskEnvironmentBlock>;
  TaskEnvironmentCheck: ResolverTypeWrapper<TaskEnvironmentCheck>;
  TaskEvent: ResolverTypeWrapper<MergePrismaWithSdlTypes<PrismaTaskEvent, MakeRelationsOptional<TaskEvent, AllMappedModels>, AllMappedModels>>;
  TaskImage: ResolverTypeWrapper<MergePrismaWithSdlTypes<PrismaTaskImage, MakeRelationsOptional<TaskImage, AllMappedModels>, AllMappedModels>>;
  TaskKnowledge: ResolverTypeWrapper<TaskKnowledge>;
  TaskKnowledgeSource: ResolverTypeWrapper<TaskKnowledgeSource>;
  TaskPrecheck: ResolverTypeWrapper<TaskPrecheck>;
  TaskPulse: ResolverTypeWrapper<TaskPulse>;
  TaskRun: ResolverTypeWrapper<MergePrismaWithSdlTypes<PrismaTaskRun, MakeRelationsOptional<TaskRun, AllMappedModels>, AllMappedModels>>;
  TaskRunConnection: ResolverTypeWrapper<Omit<TaskRunConnection, 'edges'> & { edges: Array<ResolversTypes['TaskRunEdge']> }>;
  TaskRunEdge: ResolverTypeWrapper<Omit<TaskRunEdge, 'node'> & { node: ResolversTypes['TaskRun'] }>;
  TaskRunFacetCount: ResolverTypeWrapper<TaskRunFacetCount>;
  TaskRunFilter: TaskRunFilter;
  TaskRunMessage: ResolverTypeWrapper<TaskRunMessage>;
  TaskRunPageInfo: ResolverTypeWrapper<TaskRunPageInfo>;
  TaskRunStage: TaskRunStage;
  TaskRunStatus: TaskRunStatus;
  TaskRunStatusCount: ResolverTypeWrapper<TaskRunStatusCount>;
  TaskRunTool: ResolverTypeWrapper<TaskRunTool>;
  TaskRunTrace: ResolverTypeWrapper<TaskRunTrace>;
  TaskTemplate: ResolverTypeWrapper<MergePrismaWithSdlTypes<PrismaTaskTemplate, MakeRelationsOptional<TaskTemplate, AllMappedModels>, AllMappedModels>>;
  TaskTickerHealth: ResolverTypeWrapper<TaskTickerHealth>;
  TaskWorkflow: ResolverTypeWrapper<MergePrismaWithSdlTypes<PrismaTaskWorkflow, MakeRelationsOptional<TaskWorkflow, AllMappedModels>, AllMappedModels>>;
  TaskWorktreeDiff: ResolverTypeWrapper<TaskWorktreeDiff>;
  TaskWorktreeDiffFile: ResolverTypeWrapper<TaskWorktreeDiffFile>;
  TeamDeliveryStat: ResolverTypeWrapper<TeamDeliveryStat>;
  TeamRuntimeOverview: ResolverTypeWrapper<TeamRuntimeOverview>;
  TeamWeeklyReport: ResolverTypeWrapper<TeamWeeklyReport>;
  TestLocalMcpServerResult: ResolverTypeWrapper<TestLocalMcpServerResult>;
  Time: ResolverTypeWrapper<Scalars['Time']['output']>;
  UpdateCalendarEventInput: UpdateCalendarEventInput;
  UpdateCalendarTodoInput: UpdateCalendarTodoInput;
  UpdateInstalledSkillResult: ResolverTypeWrapper<UpdateInstalledSkillResult>;
  UpdateRemoteAppInput: UpdateRemoteAppInput;
  UpdateTaskInput: UpdateTaskInput;
  UpdateTaskTemplateInput: UpdateTaskTemplateInput;
  UpdateWorkspaceProjectInput: UpdateWorkspaceProjectInput;
  UploadTaskImageInput: UploadTaskImageInput;
  WeeklyAgentContribution: ResolverTypeWrapper<WeeklyAgentContribution>;
  WeeklyBreakdownStat: ResolverTypeWrapper<WeeklyBreakdownStat>;
  WeeklyDailyTrend: ResolverTypeWrapper<WeeklyDailyTrend>;
  WeeklyTaskItem: ResolverTypeWrapper<WeeklyTaskItem>;
  WorkbenchCommandResult: ResolverTypeWrapper<WorkbenchCommandResult>;
  WorkbenchCommitResult: ResolverTypeWrapper<WorkbenchCommitResult>;
  WorkbenchDirectoryEntry: ResolverTypeWrapper<WorkbenchDirectoryEntry>;
  WorkbenchFileContent: ResolverTypeWrapper<WorkbenchFileContent>;
  WorkbenchGitCommit: ResolverTypeWrapper<WorkbenchGitCommit>;
  WorkbenchGitDiff: ResolverTypeWrapper<WorkbenchGitDiff>;
  WorkbenchGitFile: ResolverTypeWrapper<WorkbenchGitFile>;
  WorkbenchGitStatus: ResolverTypeWrapper<WorkbenchGitStatus>;
  WorkbenchSearchHit: ResolverTypeWrapper<WorkbenchSearchHit>;
  WorkflowAttempt: ResolverTypeWrapper<MergePrismaWithSdlTypes<PrismaWorkflowAttempt, MakeRelationsOptional<WorkflowAttempt, AllMappedModels>, AllMappedModels>>;
  WorkflowStep: ResolverTypeWrapper<MergePrismaWithSdlTypes<PrismaWorkflowStep, MakeRelationsOptional<WorkflowStep, AllMappedModels>, AllMappedModels>>;
  WorkflowTemplate: ResolverTypeWrapper<MergePrismaWithSdlTypes<PrismaWorkflowTemplate, MakeRelationsOptional<WorkflowTemplate, AllMappedModels>, AllMappedModels>>;
  WorkflowTemplateStep: ResolverTypeWrapper<WorkflowTemplateStep>;
  WorkflowTemplateStepInput: WorkflowTemplateStepInput;
  WorkspaceProject: ResolverTypeWrapper<MergePrismaWithSdlTypes<PrismaWorkspaceProject, MakeRelationsOptional<WorkspaceProject, AllMappedModels>, AllMappedModels>>;
  WorkspaceSearchArtifactHit: ResolverTypeWrapper<WorkspaceSearchArtifactHit>;
  WorkspaceSearchKnowledgeHit: ResolverTypeWrapper<WorkspaceSearchKnowledgeHit>;
  WorkspaceSearchMessageHit: ResolverTypeWrapper<WorkspaceSearchMessageHit>;
  WorkspaceSearchResult: ResolverTypeWrapper<WorkspaceSearchResult>;
  WorkspaceSearchRunHit: ResolverTypeWrapper<WorkspaceSearchRunHit>;
  WorkspaceStatus: ResolverTypeWrapper<WorkspaceStatus>;
};

/** Mapping between all available schema types and the resolvers parents */
export type ResolversParentTypes = {
  ActiveTaskRun: ActiveTaskRun;
  AddTaskArtifactInput: AddTaskArtifactInput;
  AgentCapabilityHealth: AgentCapabilityHealth;
  AgentRuntimeMetric: AgentRuntimeMetric;
  AppendTaskEventInput: AppendTaskEventInput;
  AppendTaskEventResult: Omit<AppendTaskEventResult, 'event' | 'taskRun'> & { event: ResolversParentTypes['TaskEvent'], taskRun: ResolversParentTypes['TaskRun'] };
  AutomationItem: AutomationItem;
  AutomationOutputItem: AutomationOutputItem;
  AutomationSchedule: AutomationSchedule;
  BigInt: Scalars['BigInt']['output'];
  Boolean: Scalars['Boolean']['output'];
  Byte: Scalars['Byte']['output'];
  CalendarBindingSummary: CalendarBindingSummary;
  CalendarBridgeStatus: CalendarBridgeStatus;
  CalendarDelegationResult: CalendarDelegationResult;
  CalendarTodoItem: CalendarTodoItem;
  CalendarWorkspacePayload: CalendarWorkspacePayload;
  CapabilityApplyResult: CapabilityApplyResult;
  CapabilityCliCheck: CapabilityCliCheck;
  CapabilityFixItem: CapabilityFixItem;
  CapabilityFixPlan: CapabilityFixPlan;
  CapabilityFixResult: CapabilityFixResult;
  CapabilityFixStep: CapabilityFixStep;
  CapabilityHealth: CapabilityHealth;
  CapabilityPlatformReport: CapabilityPlatformReport;
  CapabilitySkillCheck: CapabilitySkillCheck;
  CapabilitySummary: CapabilitySummary;
  CapabilityToolCheck: CapabilityToolCheck;
  Cedar: Cedar;
  CleanupLegacySyncedMessagesResult: CleanupLegacySyncedMessagesResult;
  CreateCalendarEventInput: CreateCalendarEventInput;
  CreateCalendarTodoInput: CreateCalendarTodoInput;
  CreateRemoteAppInput: CreateRemoteAppInput;
  CreateTaskInput: CreateTaskInput;
  CreateTaskRunInput: CreateTaskRunInput;
  CreateTaskTemplateInput: CreateTaskTemplateInput;
  CreateWorkflowTaskInput: CreateWorkflowTaskInput;
  CreateWorkspaceProjectInput: CreateWorkspaceProjectInput;
  Date: Scalars['Date']['output'];
  DateTime: Scalars['DateTime']['output'];
  DelegateCalendarItemInput: DelegateCalendarItemInput;
  DeleteLocalMcpServerResult: DeleteLocalMcpServerResult;
  DeliveryDirectoryStat: DeliveryDirectoryStat;
  DeliveryProjectStat: DeliveryProjectStat;
  DeliveryStat: DeliveryStat;
  DispatchRoleEvaluationInput: DispatchRoleEvaluationInput;
  File: Scalars['File']['output'];
  Float: Scalars['Float']['output'];
  FreeTimeSlot: FreeTimeSlot;
  GitRepoProbe: GitRepoProbe;
  ID: Scalars['ID']['output'];
  InstalledMcpKeyValue: InstalledMcpKeyValue;
  InstalledMcpServer: InstalledMcpServer;
  InstalledPlugin: InstalledPlugin;
  InstalledSkill: InstalledSkill;
  Int: Scalars['Int']['output'];
  JSON: Scalars['JSON']['output'];
  JSONObject: Scalars['JSONObject']['output'];
  KnowledgePublication: MergePrismaWithSdlTypes<PrismaKnowledgePublication, MakeRelationsOptional<KnowledgePublication, AllMappedModels>, AllMappedModels>;
  KnowledgePublicationTargets: KnowledgePublicationTargets;
  KubeContextProbe: KubeContextProbe;
  LocalAgentProject: LocalAgentProject;
  LocalCalendar: LocalCalendar;
  LocalCalendarEvent: LocalCalendarEvent;
  LocalDataMaintenanceInfo: LocalDataMaintenanceInfo;
  LocalKnowledgeNote: LocalKnowledgeNote;
  McpKeyValueInput: McpKeyValueInput;
  Mutation: Record<PropertyKey, never>;
  OpsPreset: MergePrismaWithSdlTypes<PrismaOpsPreset, MakeRelationsOptional<OpsPreset, AllMappedModels>, AllMappedModels>;
  OpsPresetApp: OpsPresetApp;
  OpsPresetAppInput: OpsPresetAppInput;
  OpsPresetNamespace: OpsPresetNamespace;
  OpsPresetNamespaceInput: OpsPresetNamespaceInput;
  PrepareK8sDeployInput: PrepareK8sDeployInput;
  PrepareKnowledgePublicationInput: PrepareKnowledgePublicationInput;
  Query: Record<PropertyKey, never>;
  RagKnowledgeAgent: RagKnowledgeAgent;
  RagKnowledgeCheck: RagKnowledgeCheck;
  RagKnowledgeSource: RagKnowledgeSource;
  RagKnowledgeSourceInput: RagKnowledgeSourceInput;
  RagKnowledgeTest: RagKnowledgeTest;
  Redwood: Redwood;
  RemoteApp: MergePrismaWithSdlTypes<PrismaRemoteApp, MakeRelationsOptional<RemoteApp, AllMappedModels>, AllMappedModels>;
  RoleEvaluation: MergePrismaWithSdlTypes<PrismaRoleEvaluation, MakeRelationsOptional<RoleEvaluation, AllMappedModels>, AllMappedModels>;
  RoleEvaluationDispatch: RoleEvaluationDispatch;
  RoleEvaluationMessage: RoleEvaluationMessage;
  RoleEvaluationTool: RoleEvaluationTool;
  RunAutomationResult: RunAutomationResult;
  RunK8sReadonlyInput: RunK8sReadonlyInput;
  RunbookAgentAnalysisResult: RunbookAgentAnalysisResult;
  RunbookRun: MergePrismaWithSdlTypes<PrismaRunbookRun, MakeRelationsOptional<RunbookRun, AllMappedModels>, AllMappedModels>;
  RuntimeComponentHealth: RuntimeComponentHealth;
  RuntimeHealth: RuntimeHealth;
  RuntimeTimeRange: RuntimeTimeRange;
  SaveAutomationInput: SaveAutomationInput;
  SaveLocalKnowledgeNoteInput: SaveLocalKnowledgeNoteInput;
  SaveLocalMcpServerInput: SaveLocalMcpServerInput;
  SaveLocalMcpServerResult: SaveLocalMcpServerResult;
  SaveOpsPresetInput: SaveOpsPresetInput;
  SaveScenarioInput: SaveScenarioInput;
  SaveWorkflowTemplateInput: SaveWorkflowTemplateInput;
  Scenario: MergePrismaWithSdlTypes<PrismaScenario, MakeRelationsOptional<Scenario, AllMappedModels>, AllMappedModels>;
  ScenarioChainStep: ScenarioChainStep;
  ScenarioChainStepInput: ScenarioChainStepInput;
  ScenarioMessage: MergePrismaWithSdlTypes<PrismaScenarioMessage, MakeRelationsOptional<ScenarioMessage, AllMappedModels>, AllMappedModels>;
  ScenarioParameter: ScenarioParameter;
  ScenarioParameterInput: ScenarioParameterInput;
  ScenarioProjectThread: ScenarioProjectThread;
  ScenarioQuickAction: ScenarioQuickAction;
  ScenarioQuickActionInput: ScenarioQuickActionInput;
  ScenarioSchedule: ScenarioSchedule;
  ScenarioScheduleInput: ScenarioScheduleInput;
  ScenarioScheduledDigest: ScenarioScheduledDigest;
  ScenarioTaskSummary: ScenarioTaskSummary;
  ScenarioTemplateConfig: ScenarioTemplateConfig;
  ScenarioTemplateConfigInput: ScenarioTemplateConfigInput;
  ScenarioThread: Omit<ScenarioThread, 'messages' | 'scenario'> & { messages: Array<ResolversParentTypes['ScenarioMessage']>, scenario: Maybe<ResolversParentTypes['Scenario']> };
  ScenarioThreadItem: ScenarioThreadItem;
  ScenarioWorkspaceData: Omit<ScenarioWorkspaceData, 'scenarios'> & { scenarios: Array<ResolversParentTypes['Scenario']> };
  SendScenarioMessageInput: SendScenarioMessageInput;
  SiYuanNotebook: SiYuanNotebook;
  SiYuanNotebookList: SiYuanNotebookList;
  String: Scalars['String']['output'];
  Subscription: Record<PropertyKey, never>;
  Task: MergePrismaWithSdlTypes<PrismaTask, MakeRelationsOptional<Task, AllMappedModels>, AllMappedModels>;
  TaskArtifact: MergePrismaWithSdlTypes<PrismaTaskArtifact, MakeRelationsOptional<TaskArtifact, AllMappedModels>, AllMappedModels>;
  TaskConfirmation: TaskConfirmation;
  TaskEnvironment: TaskEnvironment;
  TaskEnvironmentBlock: TaskEnvironmentBlock;
  TaskEnvironmentCheck: TaskEnvironmentCheck;
  TaskEvent: MergePrismaWithSdlTypes<PrismaTaskEvent, MakeRelationsOptional<TaskEvent, AllMappedModels>, AllMappedModels>;
  TaskImage: MergePrismaWithSdlTypes<PrismaTaskImage, MakeRelationsOptional<TaskImage, AllMappedModels>, AllMappedModels>;
  TaskKnowledge: TaskKnowledge;
  TaskKnowledgeSource: TaskKnowledgeSource;
  TaskPrecheck: TaskPrecheck;
  TaskPulse: TaskPulse;
  TaskRun: MergePrismaWithSdlTypes<PrismaTaskRun, MakeRelationsOptional<TaskRun, AllMappedModels>, AllMappedModels>;
  TaskRunConnection: Omit<TaskRunConnection, 'edges'> & { edges: Array<ResolversParentTypes['TaskRunEdge']> };
  TaskRunEdge: Omit<TaskRunEdge, 'node'> & { node: ResolversParentTypes['TaskRun'] };
  TaskRunFacetCount: TaskRunFacetCount;
  TaskRunFilter: TaskRunFilter;
  TaskRunMessage: TaskRunMessage;
  TaskRunPageInfo: TaskRunPageInfo;
  TaskRunStatusCount: TaskRunStatusCount;
  TaskRunTool: TaskRunTool;
  TaskRunTrace: TaskRunTrace;
  TaskTemplate: MergePrismaWithSdlTypes<PrismaTaskTemplate, MakeRelationsOptional<TaskTemplate, AllMappedModels>, AllMappedModels>;
  TaskTickerHealth: TaskTickerHealth;
  TaskWorkflow: MergePrismaWithSdlTypes<PrismaTaskWorkflow, MakeRelationsOptional<TaskWorkflow, AllMappedModels>, AllMappedModels>;
  TaskWorktreeDiff: TaskWorktreeDiff;
  TaskWorktreeDiffFile: TaskWorktreeDiffFile;
  TeamDeliveryStat: TeamDeliveryStat;
  TeamRuntimeOverview: TeamRuntimeOverview;
  TeamWeeklyReport: TeamWeeklyReport;
  TestLocalMcpServerResult: TestLocalMcpServerResult;
  Time: Scalars['Time']['output'];
  UpdateCalendarEventInput: UpdateCalendarEventInput;
  UpdateCalendarTodoInput: UpdateCalendarTodoInput;
  UpdateInstalledSkillResult: UpdateInstalledSkillResult;
  UpdateRemoteAppInput: UpdateRemoteAppInput;
  UpdateTaskInput: UpdateTaskInput;
  UpdateTaskTemplateInput: UpdateTaskTemplateInput;
  UpdateWorkspaceProjectInput: UpdateWorkspaceProjectInput;
  UploadTaskImageInput: UploadTaskImageInput;
  WeeklyAgentContribution: WeeklyAgentContribution;
  WeeklyBreakdownStat: WeeklyBreakdownStat;
  WeeklyDailyTrend: WeeklyDailyTrend;
  WeeklyTaskItem: WeeklyTaskItem;
  WorkbenchCommandResult: WorkbenchCommandResult;
  WorkbenchCommitResult: WorkbenchCommitResult;
  WorkbenchDirectoryEntry: WorkbenchDirectoryEntry;
  WorkbenchFileContent: WorkbenchFileContent;
  WorkbenchGitCommit: WorkbenchGitCommit;
  WorkbenchGitDiff: WorkbenchGitDiff;
  WorkbenchGitFile: WorkbenchGitFile;
  WorkbenchGitStatus: WorkbenchGitStatus;
  WorkbenchSearchHit: WorkbenchSearchHit;
  WorkflowAttempt: MergePrismaWithSdlTypes<PrismaWorkflowAttempt, MakeRelationsOptional<WorkflowAttempt, AllMappedModels>, AllMappedModels>;
  WorkflowStep: MergePrismaWithSdlTypes<PrismaWorkflowStep, MakeRelationsOptional<WorkflowStep, AllMappedModels>, AllMappedModels>;
  WorkflowTemplate: MergePrismaWithSdlTypes<PrismaWorkflowTemplate, MakeRelationsOptional<WorkflowTemplate, AllMappedModels>, AllMappedModels>;
  WorkflowTemplateStep: WorkflowTemplateStep;
  WorkflowTemplateStepInput: WorkflowTemplateStepInput;
  WorkspaceProject: MergePrismaWithSdlTypes<PrismaWorkspaceProject, MakeRelationsOptional<WorkspaceProject, AllMappedModels>, AllMappedModels>;
  WorkspaceSearchArtifactHit: WorkspaceSearchArtifactHit;
  WorkspaceSearchKnowledgeHit: WorkspaceSearchKnowledgeHit;
  WorkspaceSearchMessageHit: WorkspaceSearchMessageHit;
  WorkspaceSearchResult: WorkspaceSearchResult;
  WorkspaceSearchRunHit: WorkspaceSearchRunHit;
  WorkspaceStatus: WorkspaceStatus;
};

export type requireAuthDirectiveArgs = {
  roles?: Maybe<Array<Maybe<Scalars['String']['input']>>>;
};

export type requireAuthDirectiveResolver<Result, Parent, ContextType = CedarGraphQLContext, Args = requireAuthDirectiveArgs> = DirectiveResolverFn<Result, Parent, ContextType, Args>;

export type requireRuntimeWriterDirectiveArgs = { };

export type requireRuntimeWriterDirectiveResolver<Result, Parent, ContextType = CedarGraphQLContext, Args = requireRuntimeWriterDirectiveArgs> = DirectiveResolverFn<Result, Parent, ContextType, Args>;

export type requireSessionOrRuntimeWriterDirectiveArgs = { };

export type requireSessionOrRuntimeWriterDirectiveResolver<Result, Parent, ContextType = CedarGraphQLContext, Args = requireSessionOrRuntimeWriterDirectiveArgs> = DirectiveResolverFn<Result, Parent, ContextType, Args>;

export type requireSessionOrTeamReaderDirectiveArgs = { };

export type requireSessionOrTeamReaderDirectiveResolver<Result, Parent, ContextType = CedarGraphQLContext, Args = requireSessionOrTeamReaderDirectiveArgs> = DirectiveResolverFn<Result, Parent, ContextType, Args>;

export type skipAuthDirectiveArgs = { };

export type skipAuthDirectiveResolver<Result, Parent, ContextType = CedarGraphQLContext, Args = skipAuthDirectiveArgs> = DirectiveResolverFn<Result, Parent, ContextType, Args>;

export type ActiveTaskRunResolvers<ContextType = CedarGraphQLContext, ParentType extends ResolversParentTypes['ActiveTaskRun'] = ResolversParentTypes['ActiveTaskRun']> = {
  currentStage: OptArgsResolverFn<ResolversTypes['TaskRunStage'], ParentType, ContextType>;
  id: OptArgsResolverFn<ResolversTypes['ID'], ParentType, ContextType>;
  primaryAgent: OptArgsResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  status: OptArgsResolverFn<ResolversTypes['TaskRunStatus'], ParentType, ContextType>;
  taskId: OptArgsResolverFn<Maybe<ResolversTypes['ID']>, ParentType, ContextType>;
  title: OptArgsResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  updatedAt: OptArgsResolverFn<ResolversTypes['DateTime'], ParentType, ContextType>;
};

export type ActiveTaskRunRelationResolvers<ContextType = CedarGraphQLContext, ParentType extends ResolversParentTypes['ActiveTaskRun'] = ResolversParentTypes['ActiveTaskRun']> = {
  currentStage?: RequiredResolverFn<ResolversTypes['TaskRunStage'], ParentType, ContextType>;
  id?: RequiredResolverFn<ResolversTypes['ID'], ParentType, ContextType>;
  primaryAgent?: RequiredResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  status?: RequiredResolverFn<ResolversTypes['TaskRunStatus'], ParentType, ContextType>;
  taskId?: RequiredResolverFn<Maybe<ResolversTypes['ID']>, ParentType, ContextType>;
  title?: RequiredResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  updatedAt?: RequiredResolverFn<ResolversTypes['DateTime'], ParentType, ContextType>;
};

export type AgentCapabilityHealthResolvers<ContextType = CedarGraphQLContext, ParentType extends ResolversParentTypes['AgentCapabilityHealth'] = ResolversParentTypes['AgentCapabilityHealth']> = {
  agentInstalled: OptArgsResolverFn<ResolversTypes['Boolean'], ParentType, ContextType>;
  assessment: OptArgsResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  missingOptionalSkills: OptArgsResolverFn<Array<ResolversTypes['String']>, ParentType, ContextType>;
  missingRequiredSkills: OptArgsResolverFn<Array<ResolversTypes['String']>, ParentType, ContextType>;
  missingRequiredTools: OptArgsResolverFn<Array<ResolversTypes['String']>, ParentType, ContextType>;
  name: OptArgsResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  optionalSkills: OptArgsResolverFn<Array<ResolversTypes['CapabilitySkillCheck']>, ParentType, ContextType>;
  platformSupported: OptArgsResolverFn<ResolversTypes['Boolean'], ParentType, ContextType>;
  requiredSkills: OptArgsResolverFn<Array<ResolversTypes['CapabilitySkillCheck']>, ParentType, ContextType>;
  requiredTools: OptArgsResolverFn<Array<ResolversTypes['CapabilityToolCheck']>, ParentType, ContextType>;
  slug: OptArgsResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  status: OptArgsResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  suggestions: OptArgsResolverFn<Array<ResolversTypes['String']>, ParentType, ContextType>;
  unboundRequiredSkills: OptArgsResolverFn<Array<ResolversTypes['String']>, ParentType, ContextType>;
};

export type AgentCapabilityHealthRelationResolvers<ContextType = CedarGraphQLContext, ParentType extends ResolversParentTypes['AgentCapabilityHealth'] = ResolversParentTypes['AgentCapabilityHealth']> = {
  agentInstalled?: RequiredResolverFn<ResolversTypes['Boolean'], ParentType, ContextType>;
  assessment?: RequiredResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  missingOptionalSkills?: RequiredResolverFn<Array<ResolversTypes['String']>, ParentType, ContextType>;
  missingRequiredSkills?: RequiredResolverFn<Array<ResolversTypes['String']>, ParentType, ContextType>;
  missingRequiredTools?: RequiredResolverFn<Array<ResolversTypes['String']>, ParentType, ContextType>;
  name?: RequiredResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  optionalSkills?: RequiredResolverFn<Array<ResolversTypes['CapabilitySkillCheck']>, ParentType, ContextType>;
  platformSupported?: RequiredResolverFn<ResolversTypes['Boolean'], ParentType, ContextType>;
  requiredSkills?: RequiredResolverFn<Array<ResolversTypes['CapabilitySkillCheck']>, ParentType, ContextType>;
  requiredTools?: RequiredResolverFn<Array<ResolversTypes['CapabilityToolCheck']>, ParentType, ContextType>;
  slug?: RequiredResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  status?: RequiredResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  suggestions?: RequiredResolverFn<Array<ResolversTypes['String']>, ParentType, ContextType>;
  unboundRequiredSkills?: RequiredResolverFn<Array<ResolversTypes['String']>, ParentType, ContextType>;
};

export type AgentRuntimeMetricResolvers<ContextType = CedarGraphQLContext, ParentType extends ResolversParentTypes['AgentRuntimeMetric'] = ResolversParentTypes['AgentRuntimeMetric']> = {
  agent: OptArgsResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  cachedTokenCoverage: OptArgsResolverFn<ResolversTypes['RuntimeMetricCoverage'], ParentType, ContextType>;
  cachedTokens: OptArgsResolverFn<ResolversTypes['Float'], ParentType, ContextType>;
  firstTaskAt: OptArgsResolverFn<Maybe<ResolversTypes['DateTime']>, ParentType, ContextType>;
  inputTokenCoverage: OptArgsResolverFn<ResolversTypes['RuntimeMetricCoverage'], ParentType, ContextType>;
  inputTokens: OptArgsResolverFn<ResolversTypes['Float'], ParentType, ContextType>;
  lastTaskAt: OptArgsResolverFn<Maybe<ResolversTypes['DateTime']>, ParentType, ContextType>;
  latestModelId: OptArgsResolverFn<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
  outputTokenCoverage: OptArgsResolverFn<ResolversTypes['RuntimeMetricCoverage'], ParentType, ContextType>;
  outputTokens: OptArgsResolverFn<ResolversTypes['Float'], ParentType, ContextType>;
  queuedCount: OptArgsResolverFn<ResolversTypes['Int'], ParentType, ContextType>;
  runningCount: OptArgsResolverFn<ResolversTypes['Int'], ParentType, ContextType>;
  totalTokenCoverage: OptArgsResolverFn<ResolversTypes['RuntimeMetricCoverage'], ParentType, ContextType>;
  totalTokens: OptArgsResolverFn<ResolversTypes['Float'], ParentType, ContextType>;
  trackedWorkCount: OptArgsResolverFn<ResolversTypes['Int'], ParentType, ContextType>;
  waitingCount: OptArgsResolverFn<ResolversTypes['Int'], ParentType, ContextType>;
  workCount: OptArgsResolverFn<ResolversTypes['Int'], ParentType, ContextType>;
};

export type AgentRuntimeMetricRelationResolvers<ContextType = CedarGraphQLContext, ParentType extends ResolversParentTypes['AgentRuntimeMetric'] = ResolversParentTypes['AgentRuntimeMetric']> = {
  agent?: RequiredResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  cachedTokenCoverage?: RequiredResolverFn<ResolversTypes['RuntimeMetricCoverage'], ParentType, ContextType>;
  cachedTokens?: RequiredResolverFn<ResolversTypes['Float'], ParentType, ContextType>;
  firstTaskAt?: RequiredResolverFn<Maybe<ResolversTypes['DateTime']>, ParentType, ContextType>;
  inputTokenCoverage?: RequiredResolverFn<ResolversTypes['RuntimeMetricCoverage'], ParentType, ContextType>;
  inputTokens?: RequiredResolverFn<ResolversTypes['Float'], ParentType, ContextType>;
  lastTaskAt?: RequiredResolverFn<Maybe<ResolversTypes['DateTime']>, ParentType, ContextType>;
  latestModelId?: RequiredResolverFn<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
  outputTokenCoverage?: RequiredResolverFn<ResolversTypes['RuntimeMetricCoverage'], ParentType, ContextType>;
  outputTokens?: RequiredResolverFn<ResolversTypes['Float'], ParentType, ContextType>;
  queuedCount?: RequiredResolverFn<ResolversTypes['Int'], ParentType, ContextType>;
  runningCount?: RequiredResolverFn<ResolversTypes['Int'], ParentType, ContextType>;
  totalTokenCoverage?: RequiredResolverFn<ResolversTypes['RuntimeMetricCoverage'], ParentType, ContextType>;
  totalTokens?: RequiredResolverFn<ResolversTypes['Float'], ParentType, ContextType>;
  trackedWorkCount?: RequiredResolverFn<ResolversTypes['Int'], ParentType, ContextType>;
  waitingCount?: RequiredResolverFn<ResolversTypes['Int'], ParentType, ContextType>;
  workCount?: RequiredResolverFn<ResolversTypes['Int'], ParentType, ContextType>;
};

export type AppendTaskEventResultResolvers<ContextType = CedarGraphQLContext, ParentType extends ResolversParentTypes['AppendTaskEventResult'] = ResolversParentTypes['AppendTaskEventResult']> = {
  duplicate: OptArgsResolverFn<ResolversTypes['Boolean'], ParentType, ContextType>;
  event: OptArgsResolverFn<ResolversTypes['TaskEvent'], ParentType, ContextType>;
  taskRun: OptArgsResolverFn<ResolversTypes['TaskRun'], ParentType, ContextType>;
};

export type AppendTaskEventResultRelationResolvers<ContextType = CedarGraphQLContext, ParentType extends ResolversParentTypes['AppendTaskEventResult'] = ResolversParentTypes['AppendTaskEventResult']> = {
  duplicate?: RequiredResolverFn<ResolversTypes['Boolean'], ParentType, ContextType>;
  event?: RequiredResolverFn<ResolversTypes['TaskEvent'], ParentType, ContextType>;
  taskRun?: RequiredResolverFn<ResolversTypes['TaskRun'], ParentType, ContextType>;
};

export type AutomationItemResolvers<ContextType = CedarGraphQLContext, ParentType extends ResolversParentTypes['AutomationItem'] = ResolversParentTypes['AutomationItem']> = {
  agentSlug: OptArgsResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  alertKind: OptArgsResolverFn<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
  alertMessage: OptArgsResolverFn<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
  configPath: OptArgsResolverFn<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
  cwdPath: OptArgsResolverFn<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
  description: OptArgsResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  editable: OptArgsResolverFn<ResolversTypes['Boolean'], ParentType, ContextType>;
  enabled: OptArgsResolverFn<ResolversTypes['Boolean'], ParentType, ContextType>;
  expectedLastRunAt: OptArgsResolverFn<Maybe<ResolversTypes['DateTime']>, ParentType, ContextType>;
  fallbackTool: OptArgsResolverFn<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
  id: OptArgsResolverFn<ResolversTypes['ID'], ParentType, ContextType>;
  lastRunAt: OptArgsResolverFn<Maybe<ResolversTypes['DateTime']>, ParentType, ContextType>;
  lastRunId: OptArgsResolverFn<Maybe<ResolversTypes['ID']>, ParentType, ContextType>;
  lastRunStatus: OptArgsResolverFn<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
  lastTaskId: OptArgsResolverFn<Maybe<ResolversTypes['ID']>, ParentType, ContextType>;
  name: OptArgsResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  projectId: OptArgsResolverFn<Maybe<ResolversTypes['ID']>, ParentType, ContextType>;
  projectName: OptArgsResolverFn<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
  prompt: OptArgsResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  readOnly: OptArgsResolverFn<ResolversTypes['Boolean'], ParentType, ContextType>;
  scenarioId: OptArgsResolverFn<Maybe<ResolversTypes['ID']>, ParentType, ContextType>;
  scenarioKey: OptArgsResolverFn<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
  schedule: OptArgsResolverFn<ResolversTypes['AutomationSchedule'], ParentType, ContextType>;
  skills: OptArgsResolverFn<Array<ResolversTypes['String']>, ParentType, ContextType>;
  source: OptArgsResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  status: OptArgsResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  targetThreadId: OptArgsResolverFn<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
  threadKey: OptArgsResolverFn<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
  tool: OptArgsResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  updatedAt: OptArgsResolverFn<Maybe<ResolversTypes['DateTime']>, ParentType, ContextType>;
};

export type AutomationItemRelationResolvers<ContextType = CedarGraphQLContext, ParentType extends ResolversParentTypes['AutomationItem'] = ResolversParentTypes['AutomationItem']> = {
  agentSlug?: RequiredResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  alertKind?: RequiredResolverFn<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
  alertMessage?: RequiredResolverFn<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
  configPath?: RequiredResolverFn<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
  cwdPath?: RequiredResolverFn<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
  description?: RequiredResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  editable?: RequiredResolverFn<ResolversTypes['Boolean'], ParentType, ContextType>;
  enabled?: RequiredResolverFn<ResolversTypes['Boolean'], ParentType, ContextType>;
  expectedLastRunAt?: RequiredResolverFn<Maybe<ResolversTypes['DateTime']>, ParentType, ContextType>;
  fallbackTool?: RequiredResolverFn<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
  id?: RequiredResolverFn<ResolversTypes['ID'], ParentType, ContextType>;
  lastRunAt?: RequiredResolverFn<Maybe<ResolversTypes['DateTime']>, ParentType, ContextType>;
  lastRunId?: RequiredResolverFn<Maybe<ResolversTypes['ID']>, ParentType, ContextType>;
  lastRunStatus?: RequiredResolverFn<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
  lastTaskId?: RequiredResolverFn<Maybe<ResolversTypes['ID']>, ParentType, ContextType>;
  name?: RequiredResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  projectId?: RequiredResolverFn<Maybe<ResolversTypes['ID']>, ParentType, ContextType>;
  projectName?: RequiredResolverFn<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
  prompt?: RequiredResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  readOnly?: RequiredResolverFn<ResolversTypes['Boolean'], ParentType, ContextType>;
  scenarioId?: RequiredResolverFn<Maybe<ResolversTypes['ID']>, ParentType, ContextType>;
  scenarioKey?: RequiredResolverFn<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
  schedule?: RequiredResolverFn<ResolversTypes['AutomationSchedule'], ParentType, ContextType>;
  skills?: RequiredResolverFn<Array<ResolversTypes['String']>, ParentType, ContextType>;
  source?: RequiredResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  status?: RequiredResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  targetThreadId?: RequiredResolverFn<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
  threadKey?: RequiredResolverFn<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
  tool?: RequiredResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  updatedAt?: RequiredResolverFn<Maybe<ResolversTypes['DateTime']>, ParentType, ContextType>;
};

export type AutomationOutputItemResolvers<ContextType = CedarGraphQLContext, ParentType extends ResolversParentTypes['AutomationOutputItem'] = ResolversParentTypes['AutomationOutputItem']> = {
  content: OptArgsResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  createdAt: OptArgsResolverFn<ResolversTypes['DateTime'], ParentType, ContextType>;
  id: OptArgsResolverFn<ResolversTypes['ID'], ParentType, ContextType>;
  origin: OptArgsResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  preview: OptArgsResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  runId: OptArgsResolverFn<Maybe<ResolversTypes['ID']>, ParentType, ContextType>;
  status: OptArgsResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  taskId: OptArgsResolverFn<Maybe<ResolversTypes['ID']>, ParentType, ContextType>;
  threadKey: OptArgsResolverFn<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
  title: OptArgsResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  tool: OptArgsResolverFn<ResolversTypes['String'], ParentType, ContextType>;
};

export type AutomationOutputItemRelationResolvers<ContextType = CedarGraphQLContext, ParentType extends ResolversParentTypes['AutomationOutputItem'] = ResolversParentTypes['AutomationOutputItem']> = {
  content?: RequiredResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  createdAt?: RequiredResolverFn<ResolversTypes['DateTime'], ParentType, ContextType>;
  id?: RequiredResolverFn<ResolversTypes['ID'], ParentType, ContextType>;
  origin?: RequiredResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  preview?: RequiredResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  runId?: RequiredResolverFn<Maybe<ResolversTypes['ID']>, ParentType, ContextType>;
  status?: RequiredResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  taskId?: RequiredResolverFn<Maybe<ResolversTypes['ID']>, ParentType, ContextType>;
  threadKey?: RequiredResolverFn<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
  title?: RequiredResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  tool?: RequiredResolverFn<ResolversTypes['String'], ParentType, ContextType>;
};

export type AutomationScheduleResolvers<ContextType = CedarGraphQLContext, ParentType extends ResolversParentTypes['AutomationSchedule'] = ResolversParentTypes['AutomationSchedule']> = {
  hour: OptArgsResolverFn<Maybe<ResolversTypes['Int']>, ParentType, ContextType>;
  intervalHours: OptArgsResolverFn<Maybe<ResolversTypes['Int']>, ParentType, ContextType>;
  kind: OptArgsResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  minute: OptArgsResolverFn<Maybe<ResolversTypes['Int']>, ParentType, ContextType>;
  rawExpression: OptArgsResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  summary: OptArgsResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  timezone: OptArgsResolverFn<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
  weekday: OptArgsResolverFn<Maybe<ResolversTypes['Int']>, ParentType, ContextType>;
  weekdays: OptArgsResolverFn<Array<ResolversTypes['Int']>, ParentType, ContextType>;
};

export type AutomationScheduleRelationResolvers<ContextType = CedarGraphQLContext, ParentType extends ResolversParentTypes['AutomationSchedule'] = ResolversParentTypes['AutomationSchedule']> = {
  hour?: RequiredResolverFn<Maybe<ResolversTypes['Int']>, ParentType, ContextType>;
  intervalHours?: RequiredResolverFn<Maybe<ResolversTypes['Int']>, ParentType, ContextType>;
  kind?: RequiredResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  minute?: RequiredResolverFn<Maybe<ResolversTypes['Int']>, ParentType, ContextType>;
  rawExpression?: RequiredResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  summary?: RequiredResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  timezone?: RequiredResolverFn<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
  weekday?: RequiredResolverFn<Maybe<ResolversTypes['Int']>, ParentType, ContextType>;
  weekdays?: RequiredResolverFn<Array<ResolversTypes['Int']>, ParentType, ContextType>;
};

export interface BigIntScalarConfig extends GraphQLScalarTypeConfig<ResolversTypes['BigInt'], any> {
  name: 'BigInt';
}

export interface ByteScalarConfig extends GraphQLScalarTypeConfig<ResolversTypes['Byte'], any> {
  name: 'Byte';
}

export type CalendarBindingSummaryResolvers<ContextType = CedarGraphQLContext, ParentType extends ResolversParentTypes['CalendarBindingSummary'] = ResolversParentTypes['CalendarBindingSummary']> = {
  agentSlug: OptArgsResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  bindingMode: OptArgsResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  eventId: OptArgsResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  id: OptArgsResolverFn<ResolversTypes['ID'], ParentType, ContextType>;
  linkedTaskId: OptArgsResolverFn<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
  linkedTaskStatus: OptArgsResolverFn<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
  linkedTaskTitle: OptArgsResolverFn<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
  prompt: OptArgsResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  tool: OptArgsResolverFn<ResolversTypes['String'], ParentType, ContextType>;
};

export type CalendarBindingSummaryRelationResolvers<ContextType = CedarGraphQLContext, ParentType extends ResolversParentTypes['CalendarBindingSummary'] = ResolversParentTypes['CalendarBindingSummary']> = {
  agentSlug?: RequiredResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  bindingMode?: RequiredResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  eventId?: RequiredResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  id?: RequiredResolverFn<ResolversTypes['ID'], ParentType, ContextType>;
  linkedTaskId?: RequiredResolverFn<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
  linkedTaskStatus?: RequiredResolverFn<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
  linkedTaskTitle?: RequiredResolverFn<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
  prompt?: RequiredResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  tool?: RequiredResolverFn<ResolversTypes['String'], ParentType, ContextType>;
};

export type CalendarBridgeStatusResolvers<ContextType = CedarGraphQLContext, ParentType extends ResolversParentTypes['CalendarBridgeStatus'] = ResolversParentTypes['CalendarBridgeStatus']> = {
  available: OptArgsResolverFn<ResolversTypes['Boolean'], ParentType, ContextType>;
  error: OptArgsResolverFn<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
  permission: OptArgsResolverFn<ResolversTypes['String'], ParentType, ContextType>;
};

export type CalendarBridgeStatusRelationResolvers<ContextType = CedarGraphQLContext, ParentType extends ResolversParentTypes['CalendarBridgeStatus'] = ResolversParentTypes['CalendarBridgeStatus']> = {
  available?: RequiredResolverFn<ResolversTypes['Boolean'], ParentType, ContextType>;
  error?: RequiredResolverFn<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
  permission?: RequiredResolverFn<ResolversTypes['String'], ParentType, ContextType>;
};

export type CalendarDelegationResultResolvers<ContextType = CedarGraphQLContext, ParentType extends ResolversParentTypes['CalendarDelegationResult'] = ResolversParentTypes['CalendarDelegationResult']> = {
  agentSlug: OptArgsResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  taskId: OptArgsResolverFn<ResolversTypes['ID'], ParentType, ContextType>;
  taskTitle: OptArgsResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  tool: OptArgsResolverFn<ResolversTypes['String'], ParentType, ContextType>;
};

export type CalendarDelegationResultRelationResolvers<ContextType = CedarGraphQLContext, ParentType extends ResolversParentTypes['CalendarDelegationResult'] = ResolversParentTypes['CalendarDelegationResult']> = {
  agentSlug?: RequiredResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  taskId?: RequiredResolverFn<ResolversTypes['ID'], ParentType, ContextType>;
  taskTitle?: RequiredResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  tool?: RequiredResolverFn<ResolversTypes['String'], ParentType, ContextType>;
};

export type CalendarTodoItemResolvers<ContextType = CedarGraphQLContext, ParentType extends ResolversParentTypes['CalendarTodoItem'] = ResolversParentTypes['CalendarTodoItem']> = {
  autoDispatchScenarioKey: OptArgsResolverFn<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
  calendarEventId: OptArgsResolverFn<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
  calendarId: OptArgsResolverFn<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
  calendarTitle: OptArgsResolverFn<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
  category: OptArgsResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  createdAt: OptArgsResolverFn<ResolversTypes['DateTime'], ParentType, ContextType>;
  dueAt: OptArgsResolverFn<Maybe<ResolversTypes['DateTime']>, ParentType, ContextType>;
  estimatedMinutes: OptArgsResolverFn<ResolversTypes['Int'], ParentType, ContextType>;
  id: OptArgsResolverFn<ResolversTypes['ID'], ParentType, ContextType>;
  linkedTaskId: OptArgsResolverFn<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
  linkedTaskStatus: OptArgsResolverFn<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
  linkedTaskTitle: OptArgsResolverFn<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
  notes: OptArgsResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  priority: OptArgsResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  projectId: OptArgsResolverFn<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
  projectName: OptArgsResolverFn<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
  scheduledEndAt: OptArgsResolverFn<Maybe<ResolversTypes['DateTime']>, ParentType, ContextType>;
  scheduledStartAt: OptArgsResolverFn<Maybe<ResolversTypes['DateTime']>, ParentType, ContextType>;
  status: OptArgsResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  title: OptArgsResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  updatedAt: OptArgsResolverFn<ResolversTypes['DateTime'], ParentType, ContextType>;
};

export type CalendarTodoItemRelationResolvers<ContextType = CedarGraphQLContext, ParentType extends ResolversParentTypes['CalendarTodoItem'] = ResolversParentTypes['CalendarTodoItem']> = {
  autoDispatchScenarioKey?: RequiredResolverFn<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
  calendarEventId?: RequiredResolverFn<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
  calendarId?: RequiredResolverFn<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
  calendarTitle?: RequiredResolverFn<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
  category?: RequiredResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  createdAt?: RequiredResolverFn<ResolversTypes['DateTime'], ParentType, ContextType>;
  dueAt?: RequiredResolverFn<Maybe<ResolversTypes['DateTime']>, ParentType, ContextType>;
  estimatedMinutes?: RequiredResolverFn<ResolversTypes['Int'], ParentType, ContextType>;
  id?: RequiredResolverFn<ResolversTypes['ID'], ParentType, ContextType>;
  linkedTaskId?: RequiredResolverFn<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
  linkedTaskStatus?: RequiredResolverFn<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
  linkedTaskTitle?: RequiredResolverFn<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
  notes?: RequiredResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  priority?: RequiredResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  projectId?: RequiredResolverFn<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
  projectName?: RequiredResolverFn<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
  scheduledEndAt?: RequiredResolverFn<Maybe<ResolversTypes['DateTime']>, ParentType, ContextType>;
  scheduledStartAt?: RequiredResolverFn<Maybe<ResolversTypes['DateTime']>, ParentType, ContextType>;
  status?: RequiredResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  title?: RequiredResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  updatedAt?: RequiredResolverFn<ResolversTypes['DateTime'], ParentType, ContextType>;
};

export type CalendarWorkspacePayloadResolvers<ContextType = CedarGraphQLContext, ParentType extends ResolversParentTypes['CalendarWorkspacePayload'] = ResolversParentTypes['CalendarWorkspacePayload']> = {
  calendars: OptArgsResolverFn<Array<ResolversTypes['LocalCalendar']>, ParentType, ContextType>;
  events: OptArgsResolverFn<Array<ResolversTypes['LocalCalendarEvent']>, ParentType, ContextType>;
  freeSlots: OptArgsResolverFn<Array<ResolversTypes['FreeTimeSlot']>, ParentType, ContextType>;
  status: OptArgsResolverFn<ResolversTypes['CalendarBridgeStatus'], ParentType, ContextType>;
  todos: OptArgsResolverFn<Array<ResolversTypes['CalendarTodoItem']>, ParentType, ContextType>;
};

export type CalendarWorkspacePayloadRelationResolvers<ContextType = CedarGraphQLContext, ParentType extends ResolversParentTypes['CalendarWorkspacePayload'] = ResolversParentTypes['CalendarWorkspacePayload']> = {
  calendars?: RequiredResolverFn<Array<ResolversTypes['LocalCalendar']>, ParentType, ContextType>;
  events?: RequiredResolverFn<Array<ResolversTypes['LocalCalendarEvent']>, ParentType, ContextType>;
  freeSlots?: RequiredResolverFn<Array<ResolversTypes['FreeTimeSlot']>, ParentType, ContextType>;
  status?: RequiredResolverFn<ResolversTypes['CalendarBridgeStatus'], ParentType, ContextType>;
  todos?: RequiredResolverFn<Array<ResolversTypes['CalendarTodoItem']>, ParentType, ContextType>;
};

export type CapabilityApplyResultResolvers<ContextType = CedarGraphQLContext, ParentType extends ResolversParentTypes['CapabilityApplyResult'] = ResolversParentTypes['CapabilityApplyResult']> = {
  agentSlug: OptArgsResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  applied: OptArgsResolverFn<Array<ResolversTypes['CapabilityFixResult']>, ParentType, ContextType>;
};

export type CapabilityApplyResultRelationResolvers<ContextType = CedarGraphQLContext, ParentType extends ResolversParentTypes['CapabilityApplyResult'] = ResolversParentTypes['CapabilityApplyResult']> = {
  agentSlug?: RequiredResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  applied?: RequiredResolverFn<Array<ResolversTypes['CapabilityFixResult']>, ParentType, ContextType>;
};

export type CapabilityCliCheckResolvers<ContextType = CedarGraphQLContext, ParentType extends ResolversParentTypes['CapabilityCliCheck'] = ResolversParentTypes['CapabilityCliCheck']> = {
  id: OptArgsResolverFn<ResolversTypes['ID'], ParentType, ContextType>;
  message: OptArgsResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  name: OptArgsResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  path: OptArgsResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  status: OptArgsResolverFn<ResolversTypes['String'], ParentType, ContextType>;
};

export type CapabilityCliCheckRelationResolvers<ContextType = CedarGraphQLContext, ParentType extends ResolversParentTypes['CapabilityCliCheck'] = ResolversParentTypes['CapabilityCliCheck']> = {
  id?: RequiredResolverFn<ResolversTypes['ID'], ParentType, ContextType>;
  message?: RequiredResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  name?: RequiredResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  path?: RequiredResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  status?: RequiredResolverFn<ResolversTypes['String'], ParentType, ContextType>;
};

export type CapabilityFixItemResolvers<ContextType = CedarGraphQLContext, ParentType extends ResolversParentTypes['CapabilityFixItem'] = ResolversParentTypes['CapabilityFixItem']> = {
  blockedReason: OptArgsResolverFn<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
  canApply: OptArgsResolverFn<ResolversTypes['Boolean'], ParentType, ContextType>;
  kind: OptArgsResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  linkPath: OptArgsResolverFn<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
  name: OptArgsResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  severity: OptArgsResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  source: OptArgsResolverFn<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
  steps: OptArgsResolverFn<Array<ResolversTypes['CapabilityFixStep']>, ParentType, ContextType>;
  title: OptArgsResolverFn<ResolversTypes['String'], ParentType, ContextType>;
};

export type CapabilityFixItemRelationResolvers<ContextType = CedarGraphQLContext, ParentType extends ResolversParentTypes['CapabilityFixItem'] = ResolversParentTypes['CapabilityFixItem']> = {
  blockedReason?: RequiredResolverFn<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
  canApply?: RequiredResolverFn<ResolversTypes['Boolean'], ParentType, ContextType>;
  kind?: RequiredResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  linkPath?: RequiredResolverFn<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
  name?: RequiredResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  severity?: RequiredResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  source?: RequiredResolverFn<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
  steps?: RequiredResolverFn<Array<ResolversTypes['CapabilityFixStep']>, ParentType, ContextType>;
  title?: RequiredResolverFn<ResolversTypes['String'], ParentType, ContextType>;
};

export type CapabilityFixPlanResolvers<ContextType = CedarGraphQLContext, ParentType extends ResolversParentTypes['CapabilityFixPlan'] = ResolversParentTypes['CapabilityFixPlan']> = {
  agentName: OptArgsResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  agentSlug: OptArgsResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  items: OptArgsResolverFn<Array<ResolversTypes['CapabilityFixItem']>, ParentType, ContextType>;
};

export type CapabilityFixPlanRelationResolvers<ContextType = CedarGraphQLContext, ParentType extends ResolversParentTypes['CapabilityFixPlan'] = ResolversParentTypes['CapabilityFixPlan']> = {
  agentName?: RequiredResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  agentSlug?: RequiredResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  items?: RequiredResolverFn<Array<ResolversTypes['CapabilityFixItem']>, ParentType, ContextType>;
};

export type CapabilityFixResultResolvers<ContextType = CedarGraphQLContext, ParentType extends ResolversParentTypes['CapabilityFixResult'] = ResolversParentTypes['CapabilityFixResult']> = {
  changed: OptArgsResolverFn<ResolversTypes['Boolean'], ParentType, ContextType>;
  linkPath: OptArgsResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  message: OptArgsResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  ok: OptArgsResolverFn<ResolversTypes['Boolean'], ParentType, ContextType>;
  skill: OptArgsResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  source: OptArgsResolverFn<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
};

export type CapabilityFixResultRelationResolvers<ContextType = CedarGraphQLContext, ParentType extends ResolversParentTypes['CapabilityFixResult'] = ResolversParentTypes['CapabilityFixResult']> = {
  changed?: RequiredResolverFn<ResolversTypes['Boolean'], ParentType, ContextType>;
  linkPath?: RequiredResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  message?: RequiredResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  ok?: RequiredResolverFn<ResolversTypes['Boolean'], ParentType, ContextType>;
  skill?: RequiredResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  source?: RequiredResolverFn<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
};

export type CapabilityFixStepResolvers<ContextType = CedarGraphQLContext, ParentType extends ResolversParentTypes['CapabilityFixStep'] = ResolversParentTypes['CapabilityFixStep']> = {
  detail: OptArgsResolverFn<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
  title: OptArgsResolverFn<ResolversTypes['String'], ParentType, ContextType>;
};

export type CapabilityFixStepRelationResolvers<ContextType = CedarGraphQLContext, ParentType extends ResolversParentTypes['CapabilityFixStep'] = ResolversParentTypes['CapabilityFixStep']> = {
  detail?: RequiredResolverFn<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
  title?: RequiredResolverFn<ResolversTypes['String'], ParentType, ContextType>;
};

export type CapabilityHealthResolvers<ContextType = CedarGraphQLContext, ParentType extends ResolversParentTypes['CapabilityHealth'] = ResolversParentTypes['CapabilityHealth']> = {
  cli: OptArgsResolverFn<Array<ResolversTypes['CapabilityCliCheck']>, ParentType, ContextType>;
  generatedAt: OptArgsResolverFn<ResolversTypes['DateTime'], ParentType, ContextType>;
  reports: OptArgsResolverFn<Array<ResolversTypes['CapabilityPlatformReport']>, ParentType, ContextType>;
};

export type CapabilityHealthRelationResolvers<ContextType = CedarGraphQLContext, ParentType extends ResolversParentTypes['CapabilityHealth'] = ResolversParentTypes['CapabilityHealth']> = {
  cli?: RequiredResolverFn<Array<ResolversTypes['CapabilityCliCheck']>, ParentType, ContextType>;
  generatedAt?: RequiredResolverFn<ResolversTypes['DateTime'], ParentType, ContextType>;
  reports?: RequiredResolverFn<Array<ResolversTypes['CapabilityPlatformReport']>, ParentType, ContextType>;
};

export type CapabilityPlatformReportResolvers<ContextType = CedarGraphQLContext, ParentType extends ResolversParentTypes['CapabilityPlatformReport'] = ResolversParentTypes['CapabilityPlatformReport']> = {
  agents: OptArgsResolverFn<Array<ResolversTypes['AgentCapabilityHealth']>, ParentType, ContextType>;
  generatedAt: OptArgsResolverFn<ResolversTypes['DateTime'], ParentType, ContextType>;
  platform: OptArgsResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  summary: OptArgsResolverFn<ResolversTypes['CapabilitySummary'], ParentType, ContextType>;
};

export type CapabilityPlatformReportRelationResolvers<ContextType = CedarGraphQLContext, ParentType extends ResolversParentTypes['CapabilityPlatformReport'] = ResolversParentTypes['CapabilityPlatformReport']> = {
  agents?: RequiredResolverFn<Array<ResolversTypes['AgentCapabilityHealth']>, ParentType, ContextType>;
  generatedAt?: RequiredResolverFn<ResolversTypes['DateTime'], ParentType, ContextType>;
  platform?: RequiredResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  summary?: RequiredResolverFn<ResolversTypes['CapabilitySummary'], ParentType, ContextType>;
};

export type CapabilitySkillCheckResolvers<ContextType = CedarGraphQLContext, ParentType extends ResolversParentTypes['CapabilitySkillCheck'] = ResolversParentTypes['CapabilitySkillCheck']> = {
  available: OptArgsResolverFn<ResolversTypes['Boolean'], ParentType, ContextType>;
  bound: OptArgsResolverFn<ResolversTypes['Boolean'], ParentType, ContextType>;
  name: OptArgsResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  path: OptArgsResolverFn<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
};

export type CapabilitySkillCheckRelationResolvers<ContextType = CedarGraphQLContext, ParentType extends ResolversParentTypes['CapabilitySkillCheck'] = ResolversParentTypes['CapabilitySkillCheck']> = {
  available?: RequiredResolverFn<ResolversTypes['Boolean'], ParentType, ContextType>;
  bound?: RequiredResolverFn<ResolversTypes['Boolean'], ParentType, ContextType>;
  name?: RequiredResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  path?: RequiredResolverFn<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
};

export type CapabilitySummaryResolvers<ContextType = CedarGraphQLContext, ParentType extends ResolversParentTypes['CapabilitySummary'] = ResolversParentTypes['CapabilitySummary']> = {
  complete: OptArgsResolverFn<ResolversTypes['Int'], ParentType, ContextType>;
  notInstalled: OptArgsResolverFn<ResolversTypes['Int'], ParentType, ContextType>;
  partial: OptArgsResolverFn<ResolversTypes['Int'], ParentType, ContextType>;
  total: OptArgsResolverFn<ResolversTypes['Int'], ParentType, ContextType>;
  unbound: OptArgsResolverFn<ResolversTypes['Int'], ParentType, ContextType>;
};

export type CapabilitySummaryRelationResolvers<ContextType = CedarGraphQLContext, ParentType extends ResolversParentTypes['CapabilitySummary'] = ResolversParentTypes['CapabilitySummary']> = {
  complete?: RequiredResolverFn<ResolversTypes['Int'], ParentType, ContextType>;
  notInstalled?: RequiredResolverFn<ResolversTypes['Int'], ParentType, ContextType>;
  partial?: RequiredResolverFn<ResolversTypes['Int'], ParentType, ContextType>;
  total?: RequiredResolverFn<ResolversTypes['Int'], ParentType, ContextType>;
  unbound?: RequiredResolverFn<ResolversTypes['Int'], ParentType, ContextType>;
};

export type CapabilityToolCheckResolvers<ContextType = CedarGraphQLContext, ParentType extends ResolversParentTypes['CapabilityToolCheck'] = ResolversParentTypes['CapabilityToolCheck']> = {
  available: OptArgsResolverFn<ResolversTypes['Boolean'], ParentType, ContextType>;
  name: OptArgsResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  path: OptArgsResolverFn<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
};

export type CapabilityToolCheckRelationResolvers<ContextType = CedarGraphQLContext, ParentType extends ResolversParentTypes['CapabilityToolCheck'] = ResolversParentTypes['CapabilityToolCheck']> = {
  available?: RequiredResolverFn<ResolversTypes['Boolean'], ParentType, ContextType>;
  name?: RequiredResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  path?: RequiredResolverFn<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
};

export type CedarResolvers<ContextType = CedarGraphQLContext, ParentType extends ResolversParentTypes['Cedar'] = ResolversParentTypes['Cedar']> = {
  currentUser: OptArgsResolverFn<Maybe<ResolversTypes['JSON']>, ParentType, ContextType>;
  prismaVersion: OptArgsResolverFn<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
  version: OptArgsResolverFn<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
};

export type CedarRelationResolvers<ContextType = CedarGraphQLContext, ParentType extends ResolversParentTypes['Cedar'] = ResolversParentTypes['Cedar']> = {
  currentUser?: RequiredResolverFn<Maybe<ResolversTypes['JSON']>, ParentType, ContextType>;
  prismaVersion?: RequiredResolverFn<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
  version?: RequiredResolverFn<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
};

export type CleanupLegacySyncedMessagesResultResolvers<ContextType = CedarGraphQLContext, ParentType extends ResolversParentTypes['CleanupLegacySyncedMessagesResult'] = ResolversParentTypes['CleanupLegacySyncedMessagesResult']> = {
  backupPath: OptArgsResolverFn<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
  deletedCount: OptArgsResolverFn<ResolversTypes['Int'], ParentType, ContextType>;
  message: OptArgsResolverFn<ResolversTypes['String'], ParentType, ContextType>;
};

export type CleanupLegacySyncedMessagesResultRelationResolvers<ContextType = CedarGraphQLContext, ParentType extends ResolversParentTypes['CleanupLegacySyncedMessagesResult'] = ResolversParentTypes['CleanupLegacySyncedMessagesResult']> = {
  backupPath?: RequiredResolverFn<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
  deletedCount?: RequiredResolverFn<ResolversTypes['Int'], ParentType, ContextType>;
  message?: RequiredResolverFn<ResolversTypes['String'], ParentType, ContextType>;
};

export interface DateScalarConfig extends GraphQLScalarTypeConfig<ResolversTypes['Date'], any> {
  name: 'Date';
}

export interface DateTimeScalarConfig extends GraphQLScalarTypeConfig<ResolversTypes['DateTime'], any> {
  name: 'DateTime';
}

export type DeleteLocalMcpServerResultResolvers<ContextType = CedarGraphQLContext, ParentType extends ResolversParentTypes['DeleteLocalMcpServerResult'] = ResolversParentTypes['DeleteLocalMcpServerResult']> = {
  id: OptArgsResolverFn<ResolversTypes['ID'], ParentType, ContextType>;
  message: OptArgsResolverFn<ResolversTypes['String'], ParentType, ContextType>;
};

export type DeleteLocalMcpServerResultRelationResolvers<ContextType = CedarGraphQLContext, ParentType extends ResolversParentTypes['DeleteLocalMcpServerResult'] = ResolversParentTypes['DeleteLocalMcpServerResult']> = {
  id?: RequiredResolverFn<ResolversTypes['ID'], ParentType, ContextType>;
  message?: RequiredResolverFn<ResolversTypes['String'], ParentType, ContextType>;
};

export type DeliveryDirectoryStatResolvers<ContextType = CedarGraphQLContext, ParentType extends ResolversParentTypes['DeliveryDirectoryStat'] = ResolversParentTypes['DeliveryDirectoryStat']> = {
  added: OptArgsResolverFn<ResolversTypes['Int'], ParentType, ContextType>;
  directory: OptArgsResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  files: OptArgsResolverFn<ResolversTypes['Int'], ParentType, ContextType>;
  removed: OptArgsResolverFn<ResolversTypes['Int'], ParentType, ContextType>;
};

export type DeliveryDirectoryStatRelationResolvers<ContextType = CedarGraphQLContext, ParentType extends ResolversParentTypes['DeliveryDirectoryStat'] = ResolversParentTypes['DeliveryDirectoryStat']> = {
  added?: RequiredResolverFn<ResolversTypes['Int'], ParentType, ContextType>;
  directory?: RequiredResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  files?: RequiredResolverFn<ResolversTypes['Int'], ParentType, ContextType>;
  removed?: RequiredResolverFn<ResolversTypes['Int'], ParentType, ContextType>;
};

export type DeliveryProjectStatResolvers<ContextType = CedarGraphQLContext, ParentType extends ResolversParentTypes['DeliveryProjectStat'] = ResolversParentTypes['DeliveryProjectStat']> = {
  added: OptArgsResolverFn<ResolversTypes['Int'], ParentType, ContextType>;
  byDirectory: OptArgsResolverFn<Array<ResolversTypes['DeliveryDirectoryStat']>, ParentType, ContextType>;
  coveredRuns: OptArgsResolverFn<ResolversTypes['Int'], ParentType, ContextType>;
  files: OptArgsResolverFn<ResolversTypes['Int'], ParentType, ContextType>;
  projectKey: OptArgsResolverFn<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
  projectName: OptArgsResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  removed: OptArgsResolverFn<ResolversTypes['Int'], ParentType, ContextType>;
  totalRuns: OptArgsResolverFn<ResolversTypes['Int'], ParentType, ContextType>;
  uncategorized: OptArgsResolverFn<ResolversTypes['DeliveryStat'], ParentType, ContextType>;
};

export type DeliveryProjectStatRelationResolvers<ContextType = CedarGraphQLContext, ParentType extends ResolversParentTypes['DeliveryProjectStat'] = ResolversParentTypes['DeliveryProjectStat']> = {
  added?: RequiredResolverFn<ResolversTypes['Int'], ParentType, ContextType>;
  byDirectory?: RequiredResolverFn<Array<ResolversTypes['DeliveryDirectoryStat']>, ParentType, ContextType>;
  coveredRuns?: RequiredResolverFn<ResolversTypes['Int'], ParentType, ContextType>;
  files?: RequiredResolverFn<ResolversTypes['Int'], ParentType, ContextType>;
  projectKey?: RequiredResolverFn<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
  projectName?: RequiredResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  removed?: RequiredResolverFn<ResolversTypes['Int'], ParentType, ContextType>;
  totalRuns?: RequiredResolverFn<ResolversTypes['Int'], ParentType, ContextType>;
  uncategorized?: RequiredResolverFn<ResolversTypes['DeliveryStat'], ParentType, ContextType>;
};

export type DeliveryStatResolvers<ContextType = CedarGraphQLContext, ParentType extends ResolversParentTypes['DeliveryStat'] = ResolversParentTypes['DeliveryStat']> = {
  added: OptArgsResolverFn<ResolversTypes['Int'], ParentType, ContextType>;
  files: OptArgsResolverFn<ResolversTypes['Int'], ParentType, ContextType>;
  removed: OptArgsResolverFn<ResolversTypes['Int'], ParentType, ContextType>;
};

export type DeliveryStatRelationResolvers<ContextType = CedarGraphQLContext, ParentType extends ResolversParentTypes['DeliveryStat'] = ResolversParentTypes['DeliveryStat']> = {
  added?: RequiredResolverFn<ResolversTypes['Int'], ParentType, ContextType>;
  files?: RequiredResolverFn<ResolversTypes['Int'], ParentType, ContextType>;
  removed?: RequiredResolverFn<ResolversTypes['Int'], ParentType, ContextType>;
};

export interface FileScalarConfig extends GraphQLScalarTypeConfig<ResolversTypes['File'], any> {
  name: 'File';
}

export type FreeTimeSlotResolvers<ContextType = CedarGraphQLContext, ParentType extends ResolversParentTypes['FreeTimeSlot'] = ResolversParentTypes['FreeTimeSlot']> = {
  durationMinutes: OptArgsResolverFn<ResolversTypes['Int'], ParentType, ContextType>;
  endAt: OptArgsResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  startAt: OptArgsResolverFn<ResolversTypes['String'], ParentType, ContextType>;
};

export type FreeTimeSlotRelationResolvers<ContextType = CedarGraphQLContext, ParentType extends ResolversParentTypes['FreeTimeSlot'] = ResolversParentTypes['FreeTimeSlot']> = {
  durationMinutes?: RequiredResolverFn<ResolversTypes['Int'], ParentType, ContextType>;
  endAt?: RequiredResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  startAt?: RequiredResolverFn<ResolversTypes['String'], ParentType, ContextType>;
};

export type GitRepoProbeResolvers<ContextType = CedarGraphQLContext, ParentType extends ResolversParentTypes['GitRepoProbe'] = ResolversParentTypes['GitRepoProbe']> = {
  branches: OptArgsResolverFn<Array<ResolversTypes['String']>, ParentType, ContextType>;
  changedCount: OptArgsResolverFn<ResolversTypes['Int'], ParentType, ContextType>;
  currentBranch: OptArgsResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  defaultBranch: OptArgsResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  dirty: OptArgsResolverFn<ResolversTypes['Boolean'], ParentType, ContextType>;
  error: OptArgsResolverFn<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
  resolvedPath: OptArgsResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  valid: OptArgsResolverFn<ResolversTypes['Boolean'], ParentType, ContextType>;
};

export type GitRepoProbeRelationResolvers<ContextType = CedarGraphQLContext, ParentType extends ResolversParentTypes['GitRepoProbe'] = ResolversParentTypes['GitRepoProbe']> = {
  branches?: RequiredResolverFn<Array<ResolversTypes['String']>, ParentType, ContextType>;
  changedCount?: RequiredResolverFn<ResolversTypes['Int'], ParentType, ContextType>;
  currentBranch?: RequiredResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  defaultBranch?: RequiredResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  dirty?: RequiredResolverFn<ResolversTypes['Boolean'], ParentType, ContextType>;
  error?: RequiredResolverFn<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
  resolvedPath?: RequiredResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  valid?: RequiredResolverFn<ResolversTypes['Boolean'], ParentType, ContextType>;
};

export type InstalledMcpKeyValueResolvers<ContextType = CedarGraphQLContext, ParentType extends ResolversParentTypes['InstalledMcpKeyValue'] = ResolversParentTypes['InstalledMcpKeyValue']> = {
  key: OptArgsResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  maskedPreview: OptArgsResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  secret: OptArgsResolverFn<ResolversTypes['Boolean'], ParentType, ContextType>;
  value: OptArgsResolverFn<ResolversTypes['String'], ParentType, ContextType>;
};

export type InstalledMcpKeyValueRelationResolvers<ContextType = CedarGraphQLContext, ParentType extends ResolversParentTypes['InstalledMcpKeyValue'] = ResolversParentTypes['InstalledMcpKeyValue']> = {
  key?: RequiredResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  maskedPreview?: RequiredResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  secret?: RequiredResolverFn<ResolversTypes['Boolean'], ParentType, ContextType>;
  value?: RequiredResolverFn<ResolversTypes['String'], ParentType, ContextType>;
};

export type InstalledMcpServerResolvers<ContextType = CedarGraphQLContext, ParentType extends ResolversParentTypes['InstalledMcpServer'] = ResolversParentTypes['InstalledMcpServer']> = {
  agent: OptArgsResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  args: OptArgsResolverFn<Array<ResolversTypes['String']>, ParentType, ContextType>;
  command: OptArgsResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  configPath: OptArgsResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  cwd: OptArgsResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  editable: OptArgsResolverFn<ResolversTypes['Boolean'], ParentType, ContextType>;
  enabled: OptArgsResolverFn<ResolversTypes['Boolean'], ParentType, ContextType>;
  entryId: OptArgsResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  env: OptArgsResolverFn<Array<ResolversTypes['InstalledMcpKeyValue']>, ParentType, ContextType>;
  headers: OptArgsResolverFn<Array<ResolversTypes['InstalledMcpKeyValue']>, ParentType, ContextType>;
  id: OptArgsResolverFn<ResolversTypes['ID'], ParentType, ContextType>;
  name: OptArgsResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  source: OptArgsResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  timeoutMs: OptArgsResolverFn<Maybe<ResolversTypes['Int']>, ParentType, ContextType>;
  transport: OptArgsResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  updatedAt: OptArgsResolverFn<ResolversTypes['DateTime'], ParentType, ContextType>;
  url: OptArgsResolverFn<ResolversTypes['String'], ParentType, ContextType>;
};

export type InstalledMcpServerRelationResolvers<ContextType = CedarGraphQLContext, ParentType extends ResolversParentTypes['InstalledMcpServer'] = ResolversParentTypes['InstalledMcpServer']> = {
  agent?: RequiredResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  args?: RequiredResolverFn<Array<ResolversTypes['String']>, ParentType, ContextType>;
  command?: RequiredResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  configPath?: RequiredResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  cwd?: RequiredResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  editable?: RequiredResolverFn<ResolversTypes['Boolean'], ParentType, ContextType>;
  enabled?: RequiredResolverFn<ResolversTypes['Boolean'], ParentType, ContextType>;
  entryId?: RequiredResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  env?: RequiredResolverFn<Array<ResolversTypes['InstalledMcpKeyValue']>, ParentType, ContextType>;
  headers?: RequiredResolverFn<Array<ResolversTypes['InstalledMcpKeyValue']>, ParentType, ContextType>;
  id?: RequiredResolverFn<ResolversTypes['ID'], ParentType, ContextType>;
  name?: RequiredResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  source?: RequiredResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  timeoutMs?: RequiredResolverFn<Maybe<ResolversTypes['Int']>, ParentType, ContextType>;
  transport?: RequiredResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  updatedAt?: RequiredResolverFn<ResolversTypes['DateTime'], ParentType, ContextType>;
  url?: RequiredResolverFn<ResolversTypes['String'], ParentType, ContextType>;
};

export type InstalledPluginResolvers<ContextType = CedarGraphQLContext, ParentType extends ResolversParentTypes['InstalledPlugin'] = ResolversParentTypes['InstalledPlugin']> = {
  agent: OptArgsResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  capabilities: OptArgsResolverFn<Array<ResolversTypes['String']>, ParentType, ContextType>;
  description: OptArgsResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  displayName: OptArgsResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  enabled: OptArgsResolverFn<ResolversTypes['Boolean'], ParentType, ContextType>;
  id: OptArgsResolverFn<ResolversTypes['ID'], ParentType, ContextType>;
  name: OptArgsResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  path: OptArgsResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  readme: OptArgsResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  skillNames: OptArgsResolverFn<Array<ResolversTypes['String']>, ParentType, ContextType>;
  source: OptArgsResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  tags: OptArgsResolverFn<Array<ResolversTypes['String']>, ParentType, ContextType>;
  updatedAt: OptArgsResolverFn<ResolversTypes['DateTime'], ParentType, ContextType>;
  version: OptArgsResolverFn<ResolversTypes['String'], ParentType, ContextType>;
};

export type InstalledPluginRelationResolvers<ContextType = CedarGraphQLContext, ParentType extends ResolversParentTypes['InstalledPlugin'] = ResolversParentTypes['InstalledPlugin']> = {
  agent?: RequiredResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  capabilities?: RequiredResolverFn<Array<ResolversTypes['String']>, ParentType, ContextType>;
  description?: RequiredResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  displayName?: RequiredResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  enabled?: RequiredResolverFn<ResolversTypes['Boolean'], ParentType, ContextType>;
  id?: RequiredResolverFn<ResolversTypes['ID'], ParentType, ContextType>;
  name?: RequiredResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  path?: RequiredResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  readme?: RequiredResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  skillNames?: RequiredResolverFn<Array<ResolversTypes['String']>, ParentType, ContextType>;
  source?: RequiredResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  tags?: RequiredResolverFn<Array<ResolversTypes['String']>, ParentType, ContextType>;
  updatedAt?: RequiredResolverFn<ResolversTypes['DateTime'], ParentType, ContextType>;
  version?: RequiredResolverFn<ResolversTypes['String'], ParentType, ContextType>;
};

export type InstalledSkillResolvers<ContextType = CedarGraphQLContext, ParentType extends ResolversParentTypes['InstalledSkill'] = ResolversParentTypes['InstalledSkill']> = {
  agyEnabled: OptArgsResolverFn<ResolversTypes['Boolean'], ParentType, ContextType>;
  body: OptArgsResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  codexEnabled: OptArgsResolverFn<ResolversTypes['Boolean'], ParentType, ContextType>;
  description: OptArgsResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  dshEnabled: OptArgsResolverFn<ResolversTypes['Boolean'], ParentType, ContextType>;
  id: OptArgsResolverFn<ResolversTypes['ID'], ParentType, ContextType>;
  name: OptArgsResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  path: OptArgsResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  source: OptArgsResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  tags: OptArgsResolverFn<Array<ResolversTypes['String']>, ParentType, ContextType>;
  updatable: OptArgsResolverFn<ResolversTypes['Boolean'], ParentType, ContextType>;
  updatedAt: OptArgsResolverFn<ResolversTypes['DateTime'], ParentType, ContextType>;
};

export type InstalledSkillRelationResolvers<ContextType = CedarGraphQLContext, ParentType extends ResolversParentTypes['InstalledSkill'] = ResolversParentTypes['InstalledSkill']> = {
  agyEnabled?: RequiredResolverFn<ResolversTypes['Boolean'], ParentType, ContextType>;
  body?: RequiredResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  codexEnabled?: RequiredResolverFn<ResolversTypes['Boolean'], ParentType, ContextType>;
  description?: RequiredResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  dshEnabled?: RequiredResolverFn<ResolversTypes['Boolean'], ParentType, ContextType>;
  id?: RequiredResolverFn<ResolversTypes['ID'], ParentType, ContextType>;
  name?: RequiredResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  path?: RequiredResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  source?: RequiredResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  tags?: RequiredResolverFn<Array<ResolversTypes['String']>, ParentType, ContextType>;
  updatable?: RequiredResolverFn<ResolversTypes['Boolean'], ParentType, ContextType>;
  updatedAt?: RequiredResolverFn<ResolversTypes['DateTime'], ParentType, ContextType>;
};

export interface JSONScalarConfig extends GraphQLScalarTypeConfig<ResolversTypes['JSON'], any> {
  name: 'JSON';
}

export interface JSONObjectScalarConfig extends GraphQLScalarTypeConfig<ResolversTypes['JSONObject'], any> {
  name: 'JSONObject';
}

export type KnowledgePublicationResolvers<ContextType = CedarGraphQLContext, ParentType extends ResolversParentTypes['KnowledgePublication'] = ResolversParentTypes['KnowledgePublication']> = {
  artifactId: OptArgsResolverFn<Maybe<ResolversTypes['ID']>, ParentType, ContextType>;
  confirmedAt: OptArgsResolverFn<Maybe<ResolversTypes['DateTime']>, ParentType, ContextType>;
  contentHash: OptArgsResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  createdAt: OptArgsResolverFn<ResolversTypes['DateTime'], ParentType, ContextType>;
  documentId: OptArgsResolverFn<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
  documentPath: OptArgsResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  documentUrl: OptArgsResolverFn<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
  error: OptArgsResolverFn<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
  id: OptArgsResolverFn<ResolversTypes['ID'], ParentType, ContextType>;
  markdown: OptArgsResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  notebookId: OptArgsResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  status: OptArgsResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  taskId: OptArgsResolverFn<Maybe<ResolversTypes['ID']>, ParentType, ContextType>;
  title: OptArgsResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  verifiedAt: OptArgsResolverFn<Maybe<ResolversTypes['DateTime']>, ParentType, ContextType>;
};

export type KnowledgePublicationRelationResolvers<ContextType = CedarGraphQLContext, ParentType extends ResolversParentTypes['KnowledgePublication'] = ResolversParentTypes['KnowledgePublication']> = {
  artifactId?: RequiredResolverFn<Maybe<ResolversTypes['ID']>, ParentType, ContextType>;
  confirmedAt?: RequiredResolverFn<Maybe<ResolversTypes['DateTime']>, ParentType, ContextType>;
  contentHash?: RequiredResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  createdAt?: RequiredResolverFn<ResolversTypes['DateTime'], ParentType, ContextType>;
  documentId?: RequiredResolverFn<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
  documentPath?: RequiredResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  documentUrl?: RequiredResolverFn<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
  error?: RequiredResolverFn<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
  id?: RequiredResolverFn<ResolversTypes['ID'], ParentType, ContextType>;
  markdown?: RequiredResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  notebookId?: RequiredResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  status?: RequiredResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  taskId?: RequiredResolverFn<Maybe<ResolversTypes['ID']>, ParentType, ContextType>;
  title?: RequiredResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  verifiedAt?: RequiredResolverFn<Maybe<ResolversTypes['DateTime']>, ParentType, ContextType>;
};

export type KnowledgePublicationTargetsResolvers<ContextType = CedarGraphQLContext, ParentType extends ResolversParentTypes['KnowledgePublicationTargets'] = ResolversParentTypes['KnowledgePublicationTargets']> = {
  available: OptArgsResolverFn<ResolversTypes['Boolean'], ParentType, ContextType>;
  notebooks: OptArgsResolverFn<Array<ResolversTypes['SiYuanNotebook']>, ParentType, ContextType>;
  pathPrefixes: OptArgsResolverFn<Array<ResolversTypes['String']>, ParentType, ContextType>;
  reason: OptArgsResolverFn<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
};

export type KnowledgePublicationTargetsRelationResolvers<ContextType = CedarGraphQLContext, ParentType extends ResolversParentTypes['KnowledgePublicationTargets'] = ResolversParentTypes['KnowledgePublicationTargets']> = {
  available?: RequiredResolverFn<ResolversTypes['Boolean'], ParentType, ContextType>;
  notebooks?: RequiredResolverFn<Array<ResolversTypes['SiYuanNotebook']>, ParentType, ContextType>;
  pathPrefixes?: RequiredResolverFn<Array<ResolversTypes['String']>, ParentType, ContextType>;
  reason?: RequiredResolverFn<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
};

export type KubeContextProbeResolvers<ContextType = CedarGraphQLContext, ParentType extends ResolversParentTypes['KubeContextProbe'] = ResolversParentTypes['KubeContextProbe']> = {
  available: OptArgsResolverFn<ResolversTypes['Boolean'], ParentType, ContextType>;
  contexts: OptArgsResolverFn<Array<ResolversTypes['String']>, ParentType, ContextType>;
  error: OptArgsResolverFn<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
};

export type KubeContextProbeRelationResolvers<ContextType = CedarGraphQLContext, ParentType extends ResolversParentTypes['KubeContextProbe'] = ResolversParentTypes['KubeContextProbe']> = {
  available?: RequiredResolverFn<ResolversTypes['Boolean'], ParentType, ContextType>;
  contexts?: RequiredResolverFn<Array<ResolversTypes['String']>, ParentType, ContextType>;
  error?: RequiredResolverFn<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
};

export type LocalAgentProjectResolvers<ContextType = CedarGraphQLContext, ParentType extends ResolversParentTypes['LocalAgentProject'] = ResolversParentTypes['LocalAgentProject']> = {
  id: OptArgsResolverFn<ResolversTypes['ID'], ParentType, ContextType>;
  key: OptArgsResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  name: OptArgsResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  platforms: OptArgsResolverFn<Array<ResolversTypes['String']>, ParentType, ContextType>;
  rootPath: OptArgsResolverFn<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
};

export type LocalAgentProjectRelationResolvers<ContextType = CedarGraphQLContext, ParentType extends ResolversParentTypes['LocalAgentProject'] = ResolversParentTypes['LocalAgentProject']> = {
  id?: RequiredResolverFn<ResolversTypes['ID'], ParentType, ContextType>;
  key?: RequiredResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  name?: RequiredResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  platforms?: RequiredResolverFn<Array<ResolversTypes['String']>, ParentType, ContextType>;
  rootPath?: RequiredResolverFn<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
};

export type LocalCalendarResolvers<ContextType = CedarGraphQLContext, ParentType extends ResolversParentTypes['LocalCalendar'] = ResolversParentTypes['LocalCalendar']> = {
  colorHex: OptArgsResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  id: OptArgsResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  isDefault: OptArgsResolverFn<ResolversTypes['Boolean'], ParentType, ContextType>;
  source: OptArgsResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  title: OptArgsResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  writable: OptArgsResolverFn<ResolversTypes['Boolean'], ParentType, ContextType>;
};

export type LocalCalendarRelationResolvers<ContextType = CedarGraphQLContext, ParentType extends ResolversParentTypes['LocalCalendar'] = ResolversParentTypes['LocalCalendar']> = {
  colorHex?: RequiredResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  id?: RequiredResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  isDefault?: RequiredResolverFn<ResolversTypes['Boolean'], ParentType, ContextType>;
  source?: RequiredResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  title?: RequiredResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  writable?: RequiredResolverFn<ResolversTypes['Boolean'], ParentType, ContextType>;
};

export type LocalCalendarEventResolvers<ContextType = CedarGraphQLContext, ParentType extends ResolversParentTypes['LocalCalendarEvent'] = ResolversParentTypes['LocalCalendarEvent']> = {
  allDay: OptArgsResolverFn<ResolversTypes['Boolean'], ParentType, ContextType>;
  binding: OptArgsResolverFn<Maybe<ResolversTypes['CalendarBindingSummary']>, ParentType, ContextType>;
  calendarColorHex: OptArgsResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  calendarId: OptArgsResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  calendarTitle: OptArgsResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  endAt: OptArgsResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  externalId: OptArgsResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  id: OptArgsResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  location: OptArgsResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  notes: OptArgsResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  startAt: OptArgsResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  title: OptArgsResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  writable: OptArgsResolverFn<ResolversTypes['Boolean'], ParentType, ContextType>;
};

export type LocalCalendarEventRelationResolvers<ContextType = CedarGraphQLContext, ParentType extends ResolversParentTypes['LocalCalendarEvent'] = ResolversParentTypes['LocalCalendarEvent']> = {
  allDay?: RequiredResolverFn<ResolversTypes['Boolean'], ParentType, ContextType>;
  binding?: RequiredResolverFn<Maybe<ResolversTypes['CalendarBindingSummary']>, ParentType, ContextType>;
  calendarColorHex?: RequiredResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  calendarId?: RequiredResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  calendarTitle?: RequiredResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  endAt?: RequiredResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  externalId?: RequiredResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  id?: RequiredResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  location?: RequiredResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  notes?: RequiredResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  startAt?: RequiredResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  title?: RequiredResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  writable?: RequiredResolverFn<ResolversTypes['Boolean'], ParentType, ContextType>;
};

export type LocalDataMaintenanceInfoResolvers<ContextType = CedarGraphQLContext, ParentType extends ResolversParentTypes['LocalDataMaintenanceInfo'] = ResolversParentTypes['LocalDataMaintenanceInfo']> = {
  backupCount: OptArgsResolverFn<ResolversTypes['Int'], ParentType, ContextType>;
  dbPath: OptArgsResolverFn<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
  dbSizeBytes: OptArgsResolverFn<ResolversTypes['Int'], ParentType, ContextType>;
  legacySyncedJunkCount: OptArgsResolverFn<ResolversTypes['Int'], ParentType, ContextType>;
  ticker: OptArgsResolverFn<ResolversTypes['TaskTickerHealth'], ParentType, ContextType>;
  totalScenarioMessages: OptArgsResolverFn<ResolversTypes['Int'], ParentType, ContextType>;
};

export type LocalDataMaintenanceInfoRelationResolvers<ContextType = CedarGraphQLContext, ParentType extends ResolversParentTypes['LocalDataMaintenanceInfo'] = ResolversParentTypes['LocalDataMaintenanceInfo']> = {
  backupCount?: RequiredResolverFn<ResolversTypes['Int'], ParentType, ContextType>;
  dbPath?: RequiredResolverFn<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
  dbSizeBytes?: RequiredResolverFn<ResolversTypes['Int'], ParentType, ContextType>;
  legacySyncedJunkCount?: RequiredResolverFn<ResolversTypes['Int'], ParentType, ContextType>;
  ticker?: RequiredResolverFn<ResolversTypes['TaskTickerHealth'], ParentType, ContextType>;
  totalScenarioMessages?: RequiredResolverFn<ResolversTypes['Int'], ParentType, ContextType>;
};

export type LocalKnowledgeNoteResolvers<ContextType = CedarGraphQLContext, ParentType extends ResolversParentTypes['LocalKnowledgeNote'] = ResolversParentTypes['LocalKnowledgeNote']> = {
  content: OptArgsResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  createdAt: OptArgsResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  excerpt: OptArgsResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  id: OptArgsResolverFn<ResolversTypes['ID'], ParentType, ContextType>;
  path: OptArgsResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  projectKey: OptArgsResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  sourceRef: OptArgsResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  sourceType: OptArgsResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  tags: OptArgsResolverFn<Array<ResolversTypes['String']>, ParentType, ContextType>;
  title: OptArgsResolverFn<ResolversTypes['String'], ParentType, ContextType>;
};

export type LocalKnowledgeNoteRelationResolvers<ContextType = CedarGraphQLContext, ParentType extends ResolversParentTypes['LocalKnowledgeNote'] = ResolversParentTypes['LocalKnowledgeNote']> = {
  content?: RequiredResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  createdAt?: RequiredResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  excerpt?: RequiredResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  id?: RequiredResolverFn<ResolversTypes['ID'], ParentType, ContextType>;
  path?: RequiredResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  projectKey?: RequiredResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  sourceRef?: RequiredResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  sourceType?: RequiredResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  tags?: RequiredResolverFn<Array<ResolversTypes['String']>, ParentType, ContextType>;
  title?: RequiredResolverFn<ResolversTypes['String'], ParentType, ContextType>;
};

export type MutationResolvers<ContextType = CedarGraphQLContext, ParentType extends ResolversParentTypes['Mutation'] = ResolversParentTypes['Mutation']> = {
  addTaskArtifact?: Resolver<ResolversTypes['Task'], ParentType, ContextType, RequireFields<MutationaddTaskArtifactArgs, 'input' | 'taskId'>>;
  advanceHumanStep?: Resolver<ResolversTypes['Task'], ParentType, ContextType, RequireFields<MutationadvanceHumanStepArgs, 'taskId' | 'version'>>;
  appendTaskEvent?: Resolver<ResolversTypes['AppendTaskEventResult'], ParentType, ContextType, RequireFields<MutationappendTaskEventArgs, 'input' | 'taskRunId'>>;
  archiveTask?: Resolver<ResolversTypes['Task'], ParentType, ContextType, RequireFields<MutationarchiveTaskArgs, 'id'>>;
  archiveTasks?: Resolver<Array<ResolversTypes['Task']>, ParentType, ContextType, RequireFields<MutationarchiveTasksArgs, 'ids'>>;
  cancelK8sImageDeploy?: Resolver<ResolversTypes['RunbookRun'], ParentType, ContextType, RequireFields<MutationcancelK8sImageDeployArgs, 'id'>>;
  cancelTask?: Resolver<ResolversTypes['Task'], ParentType, ContextType, RequireFields<MutationcancelTaskArgs, 'id'>>;
  capabilityApplyFixes?: Resolver<ResolversTypes['CapabilityApplyResult'], ParentType, ContextType, RequireFields<MutationcapabilityApplyFixesArgs, 'agentSlug'>>;
  capabilityFixPlan?: Resolver<ResolversTypes['CapabilityFixPlan'], ParentType, ContextType, RequireFields<MutationcapabilityFixPlanArgs, 'agentSlug'>>;
  cleanupLegacySyncedMessages?: OptArgsResolverFn<ResolversTypes['CleanupLegacySyncedMessagesResult'], ParentType, ContextType>;
  cleanupTaskWorktree?: Resolver<ResolversTypes['Task'], ParentType, ContextType, RequireFields<MutationcleanupTaskWorktreeArgs, 'id'>>;
  clearRagKnowledgeSource?: OptArgsResolverFn<ResolversTypes['RagKnowledgeSource'], ParentType, ContextType>;
  clearScenarioThread?: Resolver<ResolversTypes['Boolean'], ParentType, ContextType, RequireFields<MutationclearScenarioThreadArgs, 'threadKey'>>;
  commitWorkbenchChanges?: Resolver<ResolversTypes['WorkbenchCommitResult'], ParentType, ContextType, RequireFields<MutationcommitWorkbenchChangesArgs, 'message'>>;
  completeWorkflow?: Resolver<ResolversTypes['Task'], ParentType, ContextType, RequireFields<MutationcompleteWorkflowArgs, 'taskId' | 'version'>>;
  confirmK8sImageDeploy?: Resolver<ResolversTypes['RunbookRun'], ParentType, ContextType, RequireFields<MutationconfirmK8sImageDeployArgs, 'expectedTargetImage' | 'id'>>;
  confirmTaskContinuation?: Resolver<ResolversTypes['Task'], ParentType, ContextType, RequireFields<MutationconfirmTaskContinuationArgs, 'id' | 'runId'>>;
  continueRunSession?: Resolver<ResolversTypes['Task'], ParentType, ContextType, RequireFields<MutationcontinueRunSessionArgs, 'prompt' | 'runId'>>;
  createCalendarEvent?: Resolver<ResolversTypes['LocalCalendarEvent'], ParentType, ContextType, RequireFields<MutationcreateCalendarEventArgs, 'input'>>;
  createCalendarTodo?: Resolver<ResolversTypes['CalendarTodoItem'], ParentType, ContextType, RequireFields<MutationcreateCalendarTodoArgs, 'input'>>;
  createRemoteApp?: Resolver<ResolversTypes['RemoteApp'], ParentType, ContextType, RequireFields<MutationcreateRemoteAppArgs, 'input'>>;
  createTask?: Resolver<ResolversTypes['Task'], ParentType, ContextType, RequireFields<MutationcreateTaskArgs, 'input'>>;
  createTaskRun?: Resolver<ResolversTypes['TaskRun'], ParentType, ContextType, RequireFields<MutationcreateTaskRunArgs, 'input'>>;
  createTaskTemplate?: Resolver<ResolversTypes['TaskTemplate'], ParentType, ContextType, RequireFields<MutationcreateTaskTemplateArgs, 'input'>>;
  createWorkflowTask?: Resolver<ResolversTypes['Task'], ParentType, ContextType, RequireFields<MutationcreateWorkflowTaskArgs, 'input'>>;
  createWorkspaceProject?: Resolver<ResolversTypes['WorkspaceProject'], ParentType, ContextType, RequireFields<MutationcreateWorkspaceProjectArgs, 'input'>>;
  delegateCalendarItem?: Resolver<ResolversTypes['CalendarDelegationResult'], ParentType, ContextType, RequireFields<MutationdelegateCalendarItemArgs, 'input'>>;
  deleteAutomation?: Resolver<ResolversTypes['Boolean'], ParentType, ContextType, RequireFields<MutationdeleteAutomationArgs, 'id'>>;
  deleteCalendarEvent?: Resolver<ResolversTypes['Boolean'], ParentType, ContextType, RequireFields<MutationdeleteCalendarEventArgs, 'id'>>;
  deleteCalendarTodo?: Resolver<ResolversTypes['Boolean'], ParentType, ContextType, RequireFields<MutationdeleteCalendarTodoArgs, 'id'>>;
  deleteLocalKnowledgeNote?: Resolver<ResolversTypes['Boolean'], ParentType, ContextType, RequireFields<MutationdeleteLocalKnowledgeNoteArgs, 'path'>>;
  deleteLocalMcpServer?: Resolver<ResolversTypes['DeleteLocalMcpServerResult'], ParentType, ContextType, RequireFields<MutationdeleteLocalMcpServerArgs, 'id'>>;
  deleteOpsPreset?: Resolver<ResolversTypes['Boolean'], ParentType, ContextType, RequireFields<MutationdeleteOpsPresetArgs, 'key'>>;
  deleteRemoteApp?: Resolver<ResolversTypes['RemoteApp'], ParentType, ContextType, RequireFields<MutationdeleteRemoteAppArgs, 'id'>>;
  deleteScenario?: Resolver<ResolversTypes['Boolean'], ParentType, ContextType, RequireFields<MutationdeleteScenarioArgs, 'id'>>;
  deleteTask?: Resolver<ResolversTypes['Boolean'], ParentType, ContextType, RequireFields<MutationdeleteTaskArgs, 'id'>>;
  deleteTaskTemplate?: Resolver<ResolversTypes['TaskTemplate'], ParentType, ContextType, RequireFields<MutationdeleteTaskTemplateArgs, 'id'>>;
  deleteTasks?: Resolver<ResolversTypes['Int'], ParentType, ContextType, RequireFields<MutationdeleteTasksArgs, 'ids'>>;
  deleteWorkflowTemplate?: Resolver<ResolversTypes['Boolean'], ParentType, ContextType, RequireFields<MutationdeleteWorkflowTemplateArgs, 'key'>>;
  deleteWorkspaceProject?: Resolver<ResolversTypes['WorkspaceProject'], ParentType, ContextType, RequireFields<MutationdeleteWorkspaceProjectArgs, 'id'>>;
  dispatchRoleEvaluation?: Resolver<ResolversTypes['RoleEvaluationDispatch'], ParentType, ContextType, RequireFields<MutationdispatchRoleEvaluationArgs, 'input'>>;
  dispatchRunbookAgentAnalysis?: Resolver<ResolversTypes['RunbookAgentAnalysisResult'], ParentType, ContextType, RequireFields<MutationdispatchRunbookAgentAnalysisArgs, 'id' | 'tool'>>;
  dispatchTask?: Resolver<ResolversTypes['Task'], ParentType, ContextType, RequireFields<MutationdispatchTaskArgs, 'id'>>;
  dispatchTasks?: Resolver<Array<ResolversTypes['Task']>, ParentType, ContextType, RequireFields<MutationdispatchTasksArgs, 'ids'>>;
  draftWorkflowTemplate?: Resolver<ResolversTypes['WorkflowTemplate'], ParentType, ContextType, RequireFields<MutationdraftWorkflowTemplateArgs, 'prompt'>>;
  executeTaskPlan?: Resolver<ResolversTypes['Task'], ParentType, ContextType, RequireFields<MutationexecuteTaskPlanArgs, 'id' | 'planPath'>>;
  openCalendarPrivacySettings?: OptArgsResolverFn<ResolversTypes['Boolean'], ParentType, ContextType>;
  prepareK8sImageDeploy?: Resolver<ResolversTypes['RunbookRun'], ParentType, ContextType, RequireFields<MutationprepareK8sImageDeployArgs, 'input'>>;
  prepareKnowledgePublication?: Resolver<ResolversTypes['KnowledgePublication'], ParentType, ContextType, RequireFields<MutationprepareKnowledgePublicationArgs, 'input'>>;
  publishKnowledgePublication?: Resolver<ResolversTypes['KnowledgePublication'], ParentType, ContextType, RequireFields<MutationpublishKnowledgePublicationArgs, 'contentHash' | 'id'>>;
  refreshRun?: Resolver<ResolversTypes['TaskRun'], ParentType, ContextType, RequireFields<MutationrefreshRunArgs, 'runId'>>;
  refreshTask?: Resolver<ResolversTypes['Task'], ParentType, ContextType, RequireFields<MutationrefreshTaskArgs, 'id'>>;
  removeTaskArtifact?: Resolver<ResolversTypes['Task'], ParentType, ContextType, RequireFields<MutationremoveTaskArtifactArgs, 'id'>>;
  requestCalendarAccess?: OptArgsResolverFn<ResolversTypes['CalendarBridgeStatus'], ParentType, ContextType>;
  retryTaskEnvironment?: Resolver<ResolversTypes['Task'], ParentType, ContextType, RequireFields<MutationretryTaskEnvironmentArgs, 'id'>>;
  retryWorkflowStep?: Resolver<ResolversTypes['Task'], ParentType, ContextType, RequireFields<MutationretryWorkflowStepArgs, 'taskId' | 'version'>>;
  reviewTask?: Resolver<ResolversTypes['Task'], ParentType, ContextType, RequireFields<MutationreviewTaskArgs, 'decision' | 'id'>>;
  reviseTaskPlan?: Resolver<ResolversTypes['Task'], ParentType, ContextType, RequireFields<MutationreviseTaskPlanArgs, 'id' | 'note'>>;
  runAutomationNow?: Resolver<ResolversTypes['RunAutomationResult'], ParentType, ContextType, RequireFields<MutationrunAutomationNowArgs, 'id'>>;
  runK8sHealthReport?: Resolver<ResolversTypes['RunbookRun'], ParentType, ContextType, RequireFields<MutationrunK8sHealthReportArgs, 'input'>>;
  runK8sLogAnalysis?: Resolver<ResolversTypes['RunbookRun'], ParentType, ContextType, RequireFields<MutationrunK8sLogAnalysisArgs, 'input'>>;
  runWorkbenchCommand?: Resolver<ResolversTypes['WorkbenchCommandResult'], ParentType, ContextType, RequireFields<MutationrunWorkbenchCommandArgs, 'command'>>;
  saveAutomation?: Resolver<ResolversTypes['AutomationItem'], ParentType, ContextType, RequireFields<MutationsaveAutomationArgs, 'input'>>;
  saveLocalKnowledgeNote?: Resolver<ResolversTypes['LocalKnowledgeNote'], ParentType, ContextType, RequireFields<MutationsaveLocalKnowledgeNoteArgs, 'input'>>;
  saveLocalMcpServer?: Resolver<ResolversTypes['SaveLocalMcpServerResult'], ParentType, ContextType, RequireFields<MutationsaveLocalMcpServerArgs, 'input'>>;
  saveOpsPreset?: Resolver<ResolversTypes['OpsPreset'], ParentType, ContextType, RequireFields<MutationsaveOpsPresetArgs, 'input'>>;
  saveRagKnowledgeSource?: Resolver<ResolversTypes['RagKnowledgeSource'], ParentType, ContextType, RequireFields<MutationsaveRagKnowledgeSourceArgs, 'input'>>;
  saveScenario?: Resolver<ResolversTypes['Scenario'], ParentType, ContextType, RequireFields<MutationsaveScenarioArgs, 'input'>>;
  saveWorkflowTemplate?: Resolver<ResolversTypes['WorkflowTemplate'], ParentType, ContextType, RequireFields<MutationsaveWorkflowTemplateArgs, 'input'>>;
  sendRoleEvaluationMessage?: Resolver<ResolversTypes['RoleEvaluation'], ParentType, ContextType, RequireFields<MutationsendRoleEvaluationMessageArgs, 'id' | 'message'>>;
  sendScenarioMessage?: Resolver<ResolversTypes['ScenarioThread'], ParentType, ContextType, RequireFields<MutationsendScenarioMessageArgs, 'input'>>;
  stageWorkbenchFiles?: Resolver<ResolversTypes['WorkbenchGitStatus'], ParentType, ContextType, Partial<MutationstageWorkbenchFilesArgs>>;
  startWorkflow?: Resolver<ResolversTypes['Task'], ParentType, ContextType, RequireFields<MutationstartWorkflowArgs, 'taskId' | 'version'>>;
  syncLocalMcpServer?: Resolver<ResolversTypes['SaveLocalMcpServerResult'], ParentType, ContextType, RequireFields<MutationsyncLocalMcpServerArgs, 'id' | 'targetAgent'>>;
  testLocalMcpServer?: Resolver<ResolversTypes['TestLocalMcpServerResult'], ParentType, ContextType, RequireFields<MutationtestLocalMcpServerArgs, 'id'>>;
  testRagKnowledgeSource?: Resolver<ResolversTypes['RagKnowledgeTest'], ParentType, ContextType, Partial<MutationtestRagKnowledgeSourceArgs>>;
  toggleAutomation?: Resolver<ResolversTypes['AutomationItem'], ParentType, ContextType, RequireFields<MutationtoggleAutomationArgs, 'enabled' | 'id'>>;
  toggleLocalMcpServer?: Resolver<ResolversTypes['SaveLocalMcpServerResult'], ParentType, ContextType, RequireFields<MutationtoggleLocalMcpServerArgs, 'enabled' | 'id'>>;
  unarchiveTask?: Resolver<ResolversTypes['Task'], ParentType, ContextType, RequireFields<MutationunarchiveTaskArgs, 'id'>>;
  updateCalendarEvent?: Resolver<ResolversTypes['LocalCalendarEvent'], ParentType, ContextType, RequireFields<MutationupdateCalendarEventArgs, 'input'>>;
  updateCalendarTodo?: Resolver<ResolversTypes['CalendarTodoItem'], ParentType, ContextType, RequireFields<MutationupdateCalendarTodoArgs, 'input'>>;
  updateInstalledSkill?: Resolver<ResolversTypes['UpdateInstalledSkillResult'], ParentType, ContextType, RequireFields<MutationupdateInstalledSkillArgs, 'id'>>;
  updateRemoteApp?: Resolver<ResolversTypes['RemoteApp'], ParentType, ContextType, RequireFields<MutationupdateRemoteAppArgs, 'id' | 'input'>>;
  updateTask?: Resolver<ResolversTypes['Task'], ParentType, ContextType, RequireFields<MutationupdateTaskArgs, 'id' | 'input'>>;
  updateTaskTemplate?: Resolver<ResolversTypes['TaskTemplate'], ParentType, ContextType, RequireFields<MutationupdateTaskTemplateArgs, 'id' | 'input'>>;
  updateWorkspaceProject?: Resolver<ResolversTypes['WorkspaceProject'], ParentType, ContextType, RequireFields<MutationupdateWorkspaceProjectArgs, 'id' | 'input'>>;
  uploadTaskImage?: Resolver<ResolversTypes['TaskImage'], ParentType, ContextType, RequireFields<MutationuploadTaskImageArgs, 'input'>>;
  verifyK8sDeployment?: Resolver<ResolversTypes['RunbookRun'], ParentType, ContextType, RequireFields<MutationverifyK8sDeploymentArgs, 'id'>>;
};

export type MutationRelationResolvers<ContextType = CedarGraphQLContext, ParentType extends ResolversParentTypes['Mutation'] = ResolversParentTypes['Mutation']> = {
  addTaskArtifact?: RequiredResolverFn<ResolversTypes['Task'], ParentType, ContextType, RequireFields<MutationaddTaskArtifactArgs, 'input' | 'taskId'>>;
  advanceHumanStep?: RequiredResolverFn<ResolversTypes['Task'], ParentType, ContextType, RequireFields<MutationadvanceHumanStepArgs, 'taskId' | 'version'>>;
  appendTaskEvent?: RequiredResolverFn<ResolversTypes['AppendTaskEventResult'], ParentType, ContextType, RequireFields<MutationappendTaskEventArgs, 'input' | 'taskRunId'>>;
  archiveTask?: RequiredResolverFn<ResolversTypes['Task'], ParentType, ContextType, RequireFields<MutationarchiveTaskArgs, 'id'>>;
  archiveTasks?: RequiredResolverFn<Array<ResolversTypes['Task']>, ParentType, ContextType, RequireFields<MutationarchiveTasksArgs, 'ids'>>;
  cancelK8sImageDeploy?: RequiredResolverFn<ResolversTypes['RunbookRun'], ParentType, ContextType, RequireFields<MutationcancelK8sImageDeployArgs, 'id'>>;
  cancelTask?: RequiredResolverFn<ResolversTypes['Task'], ParentType, ContextType, RequireFields<MutationcancelTaskArgs, 'id'>>;
  capabilityApplyFixes?: RequiredResolverFn<ResolversTypes['CapabilityApplyResult'], ParentType, ContextType, RequireFields<MutationcapabilityApplyFixesArgs, 'agentSlug'>>;
  capabilityFixPlan?: RequiredResolverFn<ResolversTypes['CapabilityFixPlan'], ParentType, ContextType, RequireFields<MutationcapabilityFixPlanArgs, 'agentSlug'>>;
  cleanupLegacySyncedMessages?: RequiredResolverFn<ResolversTypes['CleanupLegacySyncedMessagesResult'], ParentType, ContextType>;
  cleanupTaskWorktree?: RequiredResolverFn<ResolversTypes['Task'], ParentType, ContextType, RequireFields<MutationcleanupTaskWorktreeArgs, 'id'>>;
  clearRagKnowledgeSource?: RequiredResolverFn<ResolversTypes['RagKnowledgeSource'], ParentType, ContextType>;
  clearScenarioThread?: RequiredResolverFn<ResolversTypes['Boolean'], ParentType, ContextType, RequireFields<MutationclearScenarioThreadArgs, 'threadKey'>>;
  commitWorkbenchChanges?: RequiredResolverFn<ResolversTypes['WorkbenchCommitResult'], ParentType, ContextType, RequireFields<MutationcommitWorkbenchChangesArgs, 'message'>>;
  completeWorkflow?: RequiredResolverFn<ResolversTypes['Task'], ParentType, ContextType, RequireFields<MutationcompleteWorkflowArgs, 'taskId' | 'version'>>;
  confirmK8sImageDeploy?: RequiredResolverFn<ResolversTypes['RunbookRun'], ParentType, ContextType, RequireFields<MutationconfirmK8sImageDeployArgs, 'expectedTargetImage' | 'id'>>;
  confirmTaskContinuation?: RequiredResolverFn<ResolversTypes['Task'], ParentType, ContextType, RequireFields<MutationconfirmTaskContinuationArgs, 'id' | 'runId'>>;
  continueRunSession?: RequiredResolverFn<ResolversTypes['Task'], ParentType, ContextType, RequireFields<MutationcontinueRunSessionArgs, 'prompt' | 'runId'>>;
  createCalendarEvent?: RequiredResolverFn<ResolversTypes['LocalCalendarEvent'], ParentType, ContextType, RequireFields<MutationcreateCalendarEventArgs, 'input'>>;
  createCalendarTodo?: RequiredResolverFn<ResolversTypes['CalendarTodoItem'], ParentType, ContextType, RequireFields<MutationcreateCalendarTodoArgs, 'input'>>;
  createRemoteApp?: RequiredResolverFn<ResolversTypes['RemoteApp'], ParentType, ContextType, RequireFields<MutationcreateRemoteAppArgs, 'input'>>;
  createTask?: RequiredResolverFn<ResolversTypes['Task'], ParentType, ContextType, RequireFields<MutationcreateTaskArgs, 'input'>>;
  createTaskRun?: RequiredResolverFn<ResolversTypes['TaskRun'], ParentType, ContextType, RequireFields<MutationcreateTaskRunArgs, 'input'>>;
  createTaskTemplate?: RequiredResolverFn<ResolversTypes['TaskTemplate'], ParentType, ContextType, RequireFields<MutationcreateTaskTemplateArgs, 'input'>>;
  createWorkflowTask?: RequiredResolverFn<ResolversTypes['Task'], ParentType, ContextType, RequireFields<MutationcreateWorkflowTaskArgs, 'input'>>;
  createWorkspaceProject?: RequiredResolverFn<ResolversTypes['WorkspaceProject'], ParentType, ContextType, RequireFields<MutationcreateWorkspaceProjectArgs, 'input'>>;
  delegateCalendarItem?: RequiredResolverFn<ResolversTypes['CalendarDelegationResult'], ParentType, ContextType, RequireFields<MutationdelegateCalendarItemArgs, 'input'>>;
  deleteAutomation?: RequiredResolverFn<ResolversTypes['Boolean'], ParentType, ContextType, RequireFields<MutationdeleteAutomationArgs, 'id'>>;
  deleteCalendarEvent?: RequiredResolverFn<ResolversTypes['Boolean'], ParentType, ContextType, RequireFields<MutationdeleteCalendarEventArgs, 'id'>>;
  deleteCalendarTodo?: RequiredResolverFn<ResolversTypes['Boolean'], ParentType, ContextType, RequireFields<MutationdeleteCalendarTodoArgs, 'id'>>;
  deleteLocalKnowledgeNote?: RequiredResolverFn<ResolversTypes['Boolean'], ParentType, ContextType, RequireFields<MutationdeleteLocalKnowledgeNoteArgs, 'path'>>;
  deleteLocalMcpServer?: RequiredResolverFn<ResolversTypes['DeleteLocalMcpServerResult'], ParentType, ContextType, RequireFields<MutationdeleteLocalMcpServerArgs, 'id'>>;
  deleteOpsPreset?: RequiredResolverFn<ResolversTypes['Boolean'], ParentType, ContextType, RequireFields<MutationdeleteOpsPresetArgs, 'key'>>;
  deleteRemoteApp?: RequiredResolverFn<ResolversTypes['RemoteApp'], ParentType, ContextType, RequireFields<MutationdeleteRemoteAppArgs, 'id'>>;
  deleteScenario?: RequiredResolverFn<ResolversTypes['Boolean'], ParentType, ContextType, RequireFields<MutationdeleteScenarioArgs, 'id'>>;
  deleteTask?: RequiredResolverFn<ResolversTypes['Boolean'], ParentType, ContextType, RequireFields<MutationdeleteTaskArgs, 'id'>>;
  deleteTaskTemplate?: RequiredResolverFn<ResolversTypes['TaskTemplate'], ParentType, ContextType, RequireFields<MutationdeleteTaskTemplateArgs, 'id'>>;
  deleteTasks?: RequiredResolverFn<ResolversTypes['Int'], ParentType, ContextType, RequireFields<MutationdeleteTasksArgs, 'ids'>>;
  deleteWorkflowTemplate?: RequiredResolverFn<ResolversTypes['Boolean'], ParentType, ContextType, RequireFields<MutationdeleteWorkflowTemplateArgs, 'key'>>;
  deleteWorkspaceProject?: RequiredResolverFn<ResolversTypes['WorkspaceProject'], ParentType, ContextType, RequireFields<MutationdeleteWorkspaceProjectArgs, 'id'>>;
  dispatchRoleEvaluation?: RequiredResolverFn<ResolversTypes['RoleEvaluationDispatch'], ParentType, ContextType, RequireFields<MutationdispatchRoleEvaluationArgs, 'input'>>;
  dispatchRunbookAgentAnalysis?: RequiredResolverFn<ResolversTypes['RunbookAgentAnalysisResult'], ParentType, ContextType, RequireFields<MutationdispatchRunbookAgentAnalysisArgs, 'id' | 'tool'>>;
  dispatchTask?: RequiredResolverFn<ResolversTypes['Task'], ParentType, ContextType, RequireFields<MutationdispatchTaskArgs, 'id'>>;
  dispatchTasks?: RequiredResolverFn<Array<ResolversTypes['Task']>, ParentType, ContextType, RequireFields<MutationdispatchTasksArgs, 'ids'>>;
  draftWorkflowTemplate?: RequiredResolverFn<ResolversTypes['WorkflowTemplate'], ParentType, ContextType, RequireFields<MutationdraftWorkflowTemplateArgs, 'prompt'>>;
  executeTaskPlan?: RequiredResolverFn<ResolversTypes['Task'], ParentType, ContextType, RequireFields<MutationexecuteTaskPlanArgs, 'id' | 'planPath'>>;
  openCalendarPrivacySettings?: RequiredResolverFn<ResolversTypes['Boolean'], ParentType, ContextType>;
  prepareK8sImageDeploy?: RequiredResolverFn<ResolversTypes['RunbookRun'], ParentType, ContextType, RequireFields<MutationprepareK8sImageDeployArgs, 'input'>>;
  prepareKnowledgePublication?: RequiredResolverFn<ResolversTypes['KnowledgePublication'], ParentType, ContextType, RequireFields<MutationprepareKnowledgePublicationArgs, 'input'>>;
  publishKnowledgePublication?: RequiredResolverFn<ResolversTypes['KnowledgePublication'], ParentType, ContextType, RequireFields<MutationpublishKnowledgePublicationArgs, 'contentHash' | 'id'>>;
  refreshRun?: RequiredResolverFn<ResolversTypes['TaskRun'], ParentType, ContextType, RequireFields<MutationrefreshRunArgs, 'runId'>>;
  refreshTask?: RequiredResolverFn<ResolversTypes['Task'], ParentType, ContextType, RequireFields<MutationrefreshTaskArgs, 'id'>>;
  removeTaskArtifact?: RequiredResolverFn<ResolversTypes['Task'], ParentType, ContextType, RequireFields<MutationremoveTaskArtifactArgs, 'id'>>;
  requestCalendarAccess?: RequiredResolverFn<ResolversTypes['CalendarBridgeStatus'], ParentType, ContextType>;
  retryTaskEnvironment?: RequiredResolverFn<ResolversTypes['Task'], ParentType, ContextType, RequireFields<MutationretryTaskEnvironmentArgs, 'id'>>;
  retryWorkflowStep?: RequiredResolverFn<ResolversTypes['Task'], ParentType, ContextType, RequireFields<MutationretryWorkflowStepArgs, 'taskId' | 'version'>>;
  reviewTask?: RequiredResolverFn<ResolversTypes['Task'], ParentType, ContextType, RequireFields<MutationreviewTaskArgs, 'decision' | 'id'>>;
  reviseTaskPlan?: RequiredResolverFn<ResolversTypes['Task'], ParentType, ContextType, RequireFields<MutationreviseTaskPlanArgs, 'id' | 'note'>>;
  runAutomationNow?: RequiredResolverFn<ResolversTypes['RunAutomationResult'], ParentType, ContextType, RequireFields<MutationrunAutomationNowArgs, 'id'>>;
  runK8sHealthReport?: RequiredResolverFn<ResolversTypes['RunbookRun'], ParentType, ContextType, RequireFields<MutationrunK8sHealthReportArgs, 'input'>>;
  runK8sLogAnalysis?: RequiredResolverFn<ResolversTypes['RunbookRun'], ParentType, ContextType, RequireFields<MutationrunK8sLogAnalysisArgs, 'input'>>;
  runWorkbenchCommand?: RequiredResolverFn<ResolversTypes['WorkbenchCommandResult'], ParentType, ContextType, RequireFields<MutationrunWorkbenchCommandArgs, 'command'>>;
  saveAutomation?: RequiredResolverFn<ResolversTypes['AutomationItem'], ParentType, ContextType, RequireFields<MutationsaveAutomationArgs, 'input'>>;
  saveLocalKnowledgeNote?: RequiredResolverFn<ResolversTypes['LocalKnowledgeNote'], ParentType, ContextType, RequireFields<MutationsaveLocalKnowledgeNoteArgs, 'input'>>;
  saveLocalMcpServer?: RequiredResolverFn<ResolversTypes['SaveLocalMcpServerResult'], ParentType, ContextType, RequireFields<MutationsaveLocalMcpServerArgs, 'input'>>;
  saveOpsPreset?: RequiredResolverFn<ResolversTypes['OpsPreset'], ParentType, ContextType, RequireFields<MutationsaveOpsPresetArgs, 'input'>>;
  saveRagKnowledgeSource?: RequiredResolverFn<ResolversTypes['RagKnowledgeSource'], ParentType, ContextType, RequireFields<MutationsaveRagKnowledgeSourceArgs, 'input'>>;
  saveScenario?: RequiredResolverFn<ResolversTypes['Scenario'], ParentType, ContextType, RequireFields<MutationsaveScenarioArgs, 'input'>>;
  saveWorkflowTemplate?: RequiredResolverFn<ResolversTypes['WorkflowTemplate'], ParentType, ContextType, RequireFields<MutationsaveWorkflowTemplateArgs, 'input'>>;
  sendRoleEvaluationMessage?: RequiredResolverFn<ResolversTypes['RoleEvaluation'], ParentType, ContextType, RequireFields<MutationsendRoleEvaluationMessageArgs, 'id' | 'message'>>;
  sendScenarioMessage?: RequiredResolverFn<ResolversTypes['ScenarioThread'], ParentType, ContextType, RequireFields<MutationsendScenarioMessageArgs, 'input'>>;
  stageWorkbenchFiles?: RequiredResolverFn<ResolversTypes['WorkbenchGitStatus'], ParentType, ContextType, Partial<MutationstageWorkbenchFilesArgs>>;
  startWorkflow?: RequiredResolverFn<ResolversTypes['Task'], ParentType, ContextType, RequireFields<MutationstartWorkflowArgs, 'taskId' | 'version'>>;
  syncLocalMcpServer?: RequiredResolverFn<ResolversTypes['SaveLocalMcpServerResult'], ParentType, ContextType, RequireFields<MutationsyncLocalMcpServerArgs, 'id' | 'targetAgent'>>;
  testLocalMcpServer?: RequiredResolverFn<ResolversTypes['TestLocalMcpServerResult'], ParentType, ContextType, RequireFields<MutationtestLocalMcpServerArgs, 'id'>>;
  testRagKnowledgeSource?: RequiredResolverFn<ResolversTypes['RagKnowledgeTest'], ParentType, ContextType, Partial<MutationtestRagKnowledgeSourceArgs>>;
  toggleAutomation?: RequiredResolverFn<ResolversTypes['AutomationItem'], ParentType, ContextType, RequireFields<MutationtoggleAutomationArgs, 'enabled' | 'id'>>;
  toggleLocalMcpServer?: RequiredResolverFn<ResolversTypes['SaveLocalMcpServerResult'], ParentType, ContextType, RequireFields<MutationtoggleLocalMcpServerArgs, 'enabled' | 'id'>>;
  unarchiveTask?: RequiredResolverFn<ResolversTypes['Task'], ParentType, ContextType, RequireFields<MutationunarchiveTaskArgs, 'id'>>;
  updateCalendarEvent?: RequiredResolverFn<ResolversTypes['LocalCalendarEvent'], ParentType, ContextType, RequireFields<MutationupdateCalendarEventArgs, 'input'>>;
  updateCalendarTodo?: RequiredResolverFn<ResolversTypes['CalendarTodoItem'], ParentType, ContextType, RequireFields<MutationupdateCalendarTodoArgs, 'input'>>;
  updateInstalledSkill?: RequiredResolverFn<ResolversTypes['UpdateInstalledSkillResult'], ParentType, ContextType, RequireFields<MutationupdateInstalledSkillArgs, 'id'>>;
  updateRemoteApp?: RequiredResolverFn<ResolversTypes['RemoteApp'], ParentType, ContextType, RequireFields<MutationupdateRemoteAppArgs, 'id' | 'input'>>;
  updateTask?: RequiredResolverFn<ResolversTypes['Task'], ParentType, ContextType, RequireFields<MutationupdateTaskArgs, 'id' | 'input'>>;
  updateTaskTemplate?: RequiredResolverFn<ResolversTypes['TaskTemplate'], ParentType, ContextType, RequireFields<MutationupdateTaskTemplateArgs, 'id' | 'input'>>;
  updateWorkspaceProject?: RequiredResolverFn<ResolversTypes['WorkspaceProject'], ParentType, ContextType, RequireFields<MutationupdateWorkspaceProjectArgs, 'id' | 'input'>>;
  uploadTaskImage?: RequiredResolverFn<ResolversTypes['TaskImage'], ParentType, ContextType, RequireFields<MutationuploadTaskImageArgs, 'input'>>;
  verifyK8sDeployment?: RequiredResolverFn<ResolversTypes['RunbookRun'], ParentType, ContextType, RequireFields<MutationverifyK8sDeploymentArgs, 'id'>>;
};

export type OpsPresetResolvers<ContextType = CedarGraphQLContext, ParentType extends ResolversParentTypes['OpsPreset'] = ResolversParentTypes['OpsPreset']> = {
  createdAt: OptArgsResolverFn<ResolversTypes['DateTime'], ParentType, ContextType>;
  env: OptArgsResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  id: OptArgsResolverFn<ResolversTypes['ID'], ParentType, ContextType>;
  key: OptArgsResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  kubeContext: OptArgsResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  name: OptArgsResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  namespaces: OptArgsResolverFn<Array<ResolversTypes['OpsPresetNamespace']>, ParentType, ContextType>;
  updatedAt: OptArgsResolverFn<ResolversTypes['DateTime'], ParentType, ContextType>;
};

export type OpsPresetRelationResolvers<ContextType = CedarGraphQLContext, ParentType extends ResolversParentTypes['OpsPreset'] = ResolversParentTypes['OpsPreset']> = {
  createdAt?: RequiredResolverFn<ResolversTypes['DateTime'], ParentType, ContextType>;
  env?: RequiredResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  id?: RequiredResolverFn<ResolversTypes['ID'], ParentType, ContextType>;
  key?: RequiredResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  kubeContext?: RequiredResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  name?: RequiredResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  namespaces?: RequiredResolverFn<Array<ResolversTypes['OpsPresetNamespace']>, ParentType, ContextType>;
  updatedAt?: RequiredResolverFn<ResolversTypes['DateTime'], ParentType, ContextType>;
};

export type OpsPresetAppResolvers<ContextType = CedarGraphQLContext, ParentType extends ResolversParentTypes['OpsPresetApp'] = ResolversParentTypes['OpsPresetApp']> = {
  container: OptArgsResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  name: OptArgsResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  workload: OptArgsResolverFn<ResolversTypes['String'], ParentType, ContextType>;
};

export type OpsPresetAppRelationResolvers<ContextType = CedarGraphQLContext, ParentType extends ResolversParentTypes['OpsPresetApp'] = ResolversParentTypes['OpsPresetApp']> = {
  container?: RequiredResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  name?: RequiredResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  workload?: RequiredResolverFn<ResolversTypes['String'], ParentType, ContextType>;
};

export type OpsPresetNamespaceResolvers<ContextType = CedarGraphQLContext, ParentType extends ResolversParentTypes['OpsPresetNamespace'] = ResolversParentTypes['OpsPresetNamespace']> = {
  apps: OptArgsResolverFn<Array<ResolversTypes['OpsPresetApp']>, ParentType, ContextType>;
  name: OptArgsResolverFn<ResolversTypes['String'], ParentType, ContextType>;
};

export type OpsPresetNamespaceRelationResolvers<ContextType = CedarGraphQLContext, ParentType extends ResolversParentTypes['OpsPresetNamespace'] = ResolversParentTypes['OpsPresetNamespace']> = {
  apps?: RequiredResolverFn<Array<ResolversTypes['OpsPresetApp']>, ParentType, ContextType>;
  name?: RequiredResolverFn<ResolversTypes['String'], ParentType, ContextType>;
};

export type QueryResolvers<ContextType = CedarGraphQLContext, ParentType extends ResolversParentTypes['Query'] = ResolversParentTypes['Query']> = {
  allWorkflowTemplates?: OptArgsResolverFn<Array<ResolversTypes['WorkflowTemplate']>, ParentType, ContextType>;
  automationOutputs?: Resolver<Array<ResolversTypes['AutomationOutputItem']>, ParentType, ContextType, RequireFields<QueryautomationOutputsArgs, 'id'>>;
  automations?: OptArgsResolverFn<Array<ResolversTypes['AutomationItem']>, ParentType, ContextType>;
  calendarWorkspace?: Resolver<ResolversTypes['CalendarWorkspacePayload'], ParentType, ContextType, RequireFields<QuerycalendarWorkspaceArgs, 'from' | 'to'>>;
  capabilityHealth?: OptArgsResolverFn<ResolversTypes['CapabilityHealth'], ParentType, ContextType>;
  cedar?: OptArgsResolverFn<Maybe<ResolversTypes['Cedar']>, ParentType, ContextType>;
  checkCalendarConflicts?: Resolver<Array<ResolversTypes['LocalCalendarEvent']>, ParentType, ContextType, RequireFields<QuerycheckCalendarConflictsArgs, 'endAt' | 'startAt'>>;
  installedMcpServers?: OptArgsResolverFn<Array<ResolversTypes['InstalledMcpServer']>, ParentType, ContextType>;
  installedPlugins?: OptArgsResolverFn<Array<ResolversTypes['InstalledPlugin']>, ParentType, ContextType>;
  installedSkills?: OptArgsResolverFn<Array<ResolversTypes['InstalledSkill']>, ParentType, ContextType>;
  knowledgePublicationTargets?: Resolver<ResolversTypes['KnowledgePublicationTargets'], ParentType, ContextType, Partial<QueryknowledgePublicationTargetsArgs>>;
  knowledgePublications?: Resolver<Array<ResolversTypes['KnowledgePublication']>, ParentType, ContextType, Partial<QueryknowledgePublicationsArgs>>;
  localAgentProjects?: OptArgsResolverFn<Array<ResolversTypes['LocalAgentProject']>, ParentType, ContextType>;
  localDataMaintenance?: OptArgsResolverFn<ResolversTypes['LocalDataMaintenanceInfo'], ParentType, ContextType>;
  localKnowledgeNotes?: Resolver<Array<ResolversTypes['LocalKnowledgeNote']>, ParentType, ContextType, RequireFields<QuerylocalKnowledgeNotesArgs, 'limit'>>;
  opsPresets?: OptArgsResolverFn<Array<ResolversTypes['OpsPreset']>, ParentType, ContextType>;
  probeGitRepository?: Resolver<ResolversTypes['GitRepoProbe'], ParentType, ContextType, RequireFields<QueryprobeGitRepositoryArgs, 'repoPath'>>;
  probeKubeContexts?: OptArgsResolverFn<ResolversTypes['KubeContextProbe'], ParentType, ContextType>;
  projectContentSearch?: Resolver<Array<ResolversTypes['WorkbenchSearchHit']>, ParentType, ContextType, RequireFields<QueryprojectContentSearchArgs, 'query'>>;
  projectDirectoryEntries?: Resolver<Array<ResolversTypes['WorkbenchDirectoryEntry']>, ParentType, ContextType, Partial<QueryprojectDirectoryEntriesArgs>>;
  projectFileContent?: Resolver<ResolversTypes['WorkbenchFileContent'], ParentType, ContextType, RequireFields<QueryprojectFileContentArgs, 'filePath'>>;
  projectGitDiff?: Resolver<ResolversTypes['WorkbenchGitDiff'], ParentType, ContextType, Partial<QueryprojectGitDiffArgs>>;
  projectGitStatus?: Resolver<ResolversTypes['WorkbenchGitStatus'], ParentType, ContextType, Partial<QueryprojectGitStatusArgs>>;
  ragKnowledgeSource?: OptArgsResolverFn<ResolversTypes['RagKnowledgeSource'], ParentType, ContextType>;
  redwood?: OptArgsResolverFn<Maybe<ResolversTypes['Redwood']>, ParentType, ContextType>;
  remoteApp?: Resolver<Maybe<ResolversTypes['RemoteApp']>, ParentType, ContextType, RequireFields<QueryremoteAppArgs, 'id'>>;
  remoteApps?: OptArgsResolverFn<Array<ResolversTypes['RemoteApp']>, ParentType, ContextType>;
  roleEvaluationMessages?: Resolver<Array<ResolversTypes['RoleEvaluationMessage']>, ParentType, ContextType, RequireFields<QueryroleEvaluationMessagesArgs, 'id'>>;
  roleEvaluationReport?: Resolver<ResolversTypes['String'], ParentType, ContextType, RequireFields<QueryroleEvaluationReportArgs, 'id'>>;
  roleEvaluationTools?: OptArgsResolverFn<Array<ResolversTypes['RoleEvaluationTool']>, ParentType, ContextType>;
  roleEvaluations?: Resolver<Array<ResolversTypes['RoleEvaluation']>, ParentType, ContextType, Partial<QueryroleEvaluationsArgs>>;
  runbookReportContent?: Resolver<ResolversTypes['String'], ParentType, ContextType, RequireFields<QueryrunbookReportContentArgs, 'id'>>;
  runbookRuns?: Resolver<Array<ResolversTypes['RunbookRun']>, ParentType, ContextType, Partial<QueryrunbookRunsArgs>>;
  runtimeHealth?: OptArgsResolverFn<ResolversTypes['RuntimeHealth'], ParentType, ContextType>;
  scenarioScheduledDigests?: Resolver<Array<ResolversTypes['ScenarioScheduledDigest']>, ParentType, ContextType, RequireFields<QueryscenarioScheduledDigestsArgs, 'limit'>>;
  scenarioThread?: Resolver<ResolversTypes['ScenarioThread'], ParentType, ContextType, RequireFields<QueryscenarioThreadArgs, 'threadKey'>>;
  scenarioWorkspace?: OptArgsResolverFn<ResolversTypes['ScenarioWorkspaceData'], ParentType, ContextType>;
  siyuanNotebooks?: OptArgsResolverFn<ResolversTypes['SiYuanNotebookList'], ParentType, ContextType>;
  task?: Resolver<Maybe<ResolversTypes['Task']>, ParentType, ContextType, RequireFields<QuerytaskArgs, 'id'>>;
  taskArtifactContent?: Resolver<ResolversTypes['String'], ParentType, ContextType, RequireFields<QuerytaskArtifactContentArgs, 'id'>>;
  taskImageDataUrl?: Resolver<ResolversTypes['String'], ParentType, ContextType, RequireFields<QuerytaskImageDataUrlArgs, 'id'>>;
  taskPlanContent?: Resolver<ResolversTypes['String'], ParentType, ContextType, RequireFields<QuerytaskPlanContentArgs, 'taskId'>>;
  taskPrecheck?: Resolver<ResolversTypes['TaskPrecheck'], ParentType, ContextType, RequireFields<QuerytaskPrecheckArgs, 'id'>>;
  taskPulse?: OptArgsResolverFn<ResolversTypes['TaskPulse'], ParentType, ContextType>;
  taskRun?: Resolver<Maybe<ResolversTypes['TaskRun']>, ParentType, ContextType, RequireFields<QuerytaskRunArgs, 'id'>>;
  taskRunEvidenceContent?: Resolver<ResolversTypes['String'], ParentType, ContextType, RequireFields<QuerytaskRunEvidenceContentArgs, 'path' | 'runId'>>;
  taskRunKnowledge?: Resolver<ResolversTypes['TaskKnowledge'], ParentType, ContextType, RequireFields<QuerytaskRunKnowledgeArgs, 'runId' | 'taskId'>>;
  taskRunLog?: Resolver<ResolversTypes['String'], ParentType, ContextType, RequireFields<QuerytaskRunLogArgs, 'runId'>>;
  taskRunMessages?: Resolver<Array<ResolversTypes['TaskRunMessage']>, ParentType, ContextType, RequireFields<QuerytaskRunMessagesArgs, 'runId'>>;
  taskRunTrace?: Resolver<ResolversTypes['TaskRunTrace'], ParentType, ContextType, RequireFields<QuerytaskRunTraceArgs, 'runId'>>;
  taskRuns?: Resolver<ResolversTypes['TaskRunConnection'], ParentType, ContextType, RequireFields<QuerytaskRunsArgs, 'first' | 'skip'>>;
  taskTemplates?: OptArgsResolverFn<Array<ResolversTypes['TaskTemplate']>, ParentType, ContextType>;
  taskWorktreeDiff?: Resolver<Maybe<ResolversTypes['TaskWorktreeDiff']>, ParentType, ContextType, RequireFields<QuerytaskWorktreeDiffArgs, 'taskId'>>;
  tasks?: Resolver<Array<ResolversTypes['Task']>, ParentType, ContextType, Partial<QuerytasksArgs>>;
  teamRuntimeOverview?: Resolver<ResolversTypes['TeamRuntimeOverview'], ParentType, ContextType, Partial<QueryteamRuntimeOverviewArgs>>;
  teamWeeklyReport?: Resolver<ResolversTypes['TeamWeeklyReport'], ParentType, ContextType, RequireFields<QueryteamWeeklyReportArgs, 'range'>>;
  workflowTemplates?: OptArgsResolverFn<Array<ResolversTypes['WorkflowTemplate']>, ParentType, ContextType>;
  workspaceProjects?: OptArgsResolverFn<Array<ResolversTypes['WorkspaceProject']>, ParentType, ContextType>;
  workspaceSearch?: Resolver<ResolversTypes['WorkspaceSearchResult'], ParentType, ContextType, RequireFields<QueryworkspaceSearchArgs, 'limit' | 'query'>>;
  workspaceStatus?: OptArgsResolverFn<ResolversTypes['WorkspaceStatus'], ParentType, ContextType>;
};

export type QueryRelationResolvers<ContextType = CedarGraphQLContext, ParentType extends ResolversParentTypes['Query'] = ResolversParentTypes['Query']> = {
  allWorkflowTemplates?: RequiredResolverFn<Array<ResolversTypes['WorkflowTemplate']>, ParentType, ContextType>;
  automationOutputs?: RequiredResolverFn<Array<ResolversTypes['AutomationOutputItem']>, ParentType, ContextType, RequireFields<QueryautomationOutputsArgs, 'id'>>;
  automations?: RequiredResolverFn<Array<ResolversTypes['AutomationItem']>, ParentType, ContextType>;
  calendarWorkspace?: RequiredResolverFn<ResolversTypes['CalendarWorkspacePayload'], ParentType, ContextType, RequireFields<QuerycalendarWorkspaceArgs, 'from' | 'to'>>;
  capabilityHealth?: RequiredResolverFn<ResolversTypes['CapabilityHealth'], ParentType, ContextType>;
  cedar?: RequiredResolverFn<Maybe<ResolversTypes['Cedar']>, ParentType, ContextType>;
  checkCalendarConflicts?: RequiredResolverFn<Array<ResolversTypes['LocalCalendarEvent']>, ParentType, ContextType, RequireFields<QuerycheckCalendarConflictsArgs, 'endAt' | 'startAt'>>;
  installedMcpServers?: RequiredResolverFn<Array<ResolversTypes['InstalledMcpServer']>, ParentType, ContextType>;
  installedPlugins?: RequiredResolverFn<Array<ResolversTypes['InstalledPlugin']>, ParentType, ContextType>;
  installedSkills?: RequiredResolverFn<Array<ResolversTypes['InstalledSkill']>, ParentType, ContextType>;
  knowledgePublicationTargets?: RequiredResolverFn<ResolversTypes['KnowledgePublicationTargets'], ParentType, ContextType, Partial<QueryknowledgePublicationTargetsArgs>>;
  knowledgePublications?: RequiredResolverFn<Array<ResolversTypes['KnowledgePublication']>, ParentType, ContextType, Partial<QueryknowledgePublicationsArgs>>;
  localAgentProjects?: RequiredResolverFn<Array<ResolversTypes['LocalAgentProject']>, ParentType, ContextType>;
  localDataMaintenance?: RequiredResolverFn<ResolversTypes['LocalDataMaintenanceInfo'], ParentType, ContextType>;
  localKnowledgeNotes?: RequiredResolverFn<Array<ResolversTypes['LocalKnowledgeNote']>, ParentType, ContextType, RequireFields<QuerylocalKnowledgeNotesArgs, 'limit'>>;
  opsPresets?: RequiredResolverFn<Array<ResolversTypes['OpsPreset']>, ParentType, ContextType>;
  probeGitRepository?: RequiredResolverFn<ResolversTypes['GitRepoProbe'], ParentType, ContextType, RequireFields<QueryprobeGitRepositoryArgs, 'repoPath'>>;
  probeKubeContexts?: RequiredResolverFn<ResolversTypes['KubeContextProbe'], ParentType, ContextType>;
  projectContentSearch?: RequiredResolverFn<Array<ResolversTypes['WorkbenchSearchHit']>, ParentType, ContextType, RequireFields<QueryprojectContentSearchArgs, 'query'>>;
  projectDirectoryEntries?: RequiredResolverFn<Array<ResolversTypes['WorkbenchDirectoryEntry']>, ParentType, ContextType, Partial<QueryprojectDirectoryEntriesArgs>>;
  projectFileContent?: RequiredResolverFn<ResolversTypes['WorkbenchFileContent'], ParentType, ContextType, RequireFields<QueryprojectFileContentArgs, 'filePath'>>;
  projectGitDiff?: RequiredResolverFn<ResolversTypes['WorkbenchGitDiff'], ParentType, ContextType, Partial<QueryprojectGitDiffArgs>>;
  projectGitStatus?: RequiredResolverFn<ResolversTypes['WorkbenchGitStatus'], ParentType, ContextType, Partial<QueryprojectGitStatusArgs>>;
  ragKnowledgeSource?: RequiredResolverFn<ResolversTypes['RagKnowledgeSource'], ParentType, ContextType>;
  redwood?: RequiredResolverFn<Maybe<ResolversTypes['Redwood']>, ParentType, ContextType>;
  remoteApp?: RequiredResolverFn<Maybe<ResolversTypes['RemoteApp']>, ParentType, ContextType, RequireFields<QueryremoteAppArgs, 'id'>>;
  remoteApps?: RequiredResolverFn<Array<ResolversTypes['RemoteApp']>, ParentType, ContextType>;
  roleEvaluationMessages?: RequiredResolverFn<Array<ResolversTypes['RoleEvaluationMessage']>, ParentType, ContextType, RequireFields<QueryroleEvaluationMessagesArgs, 'id'>>;
  roleEvaluationReport?: RequiredResolverFn<ResolversTypes['String'], ParentType, ContextType, RequireFields<QueryroleEvaluationReportArgs, 'id'>>;
  roleEvaluationTools?: RequiredResolverFn<Array<ResolversTypes['RoleEvaluationTool']>, ParentType, ContextType>;
  roleEvaluations?: RequiredResolverFn<Array<ResolversTypes['RoleEvaluation']>, ParentType, ContextType, Partial<QueryroleEvaluationsArgs>>;
  runbookReportContent?: RequiredResolverFn<ResolversTypes['String'], ParentType, ContextType, RequireFields<QueryrunbookReportContentArgs, 'id'>>;
  runbookRuns?: RequiredResolverFn<Array<ResolversTypes['RunbookRun']>, ParentType, ContextType, Partial<QueryrunbookRunsArgs>>;
  runtimeHealth?: RequiredResolverFn<ResolversTypes['RuntimeHealth'], ParentType, ContextType>;
  scenarioScheduledDigests?: RequiredResolverFn<Array<ResolversTypes['ScenarioScheduledDigest']>, ParentType, ContextType, RequireFields<QueryscenarioScheduledDigestsArgs, 'limit'>>;
  scenarioThread?: RequiredResolverFn<ResolversTypes['ScenarioThread'], ParentType, ContextType, RequireFields<QueryscenarioThreadArgs, 'threadKey'>>;
  scenarioWorkspace?: RequiredResolverFn<ResolversTypes['ScenarioWorkspaceData'], ParentType, ContextType>;
  siyuanNotebooks?: RequiredResolverFn<ResolversTypes['SiYuanNotebookList'], ParentType, ContextType>;
  task?: RequiredResolverFn<Maybe<ResolversTypes['Task']>, ParentType, ContextType, RequireFields<QuerytaskArgs, 'id'>>;
  taskArtifactContent?: RequiredResolverFn<ResolversTypes['String'], ParentType, ContextType, RequireFields<QuerytaskArtifactContentArgs, 'id'>>;
  taskImageDataUrl?: RequiredResolverFn<ResolversTypes['String'], ParentType, ContextType, RequireFields<QuerytaskImageDataUrlArgs, 'id'>>;
  taskPlanContent?: RequiredResolverFn<ResolversTypes['String'], ParentType, ContextType, RequireFields<QuerytaskPlanContentArgs, 'taskId'>>;
  taskPrecheck?: RequiredResolverFn<ResolversTypes['TaskPrecheck'], ParentType, ContextType, RequireFields<QuerytaskPrecheckArgs, 'id'>>;
  taskPulse?: RequiredResolverFn<ResolversTypes['TaskPulse'], ParentType, ContextType>;
  taskRun?: RequiredResolverFn<Maybe<ResolversTypes['TaskRun']>, ParentType, ContextType, RequireFields<QuerytaskRunArgs, 'id'>>;
  taskRunEvidenceContent?: RequiredResolverFn<ResolversTypes['String'], ParentType, ContextType, RequireFields<QuerytaskRunEvidenceContentArgs, 'path' | 'runId'>>;
  taskRunKnowledge?: RequiredResolverFn<ResolversTypes['TaskKnowledge'], ParentType, ContextType, RequireFields<QuerytaskRunKnowledgeArgs, 'runId' | 'taskId'>>;
  taskRunLog?: RequiredResolverFn<ResolversTypes['String'], ParentType, ContextType, RequireFields<QuerytaskRunLogArgs, 'runId'>>;
  taskRunMessages?: RequiredResolverFn<Array<ResolversTypes['TaskRunMessage']>, ParentType, ContextType, RequireFields<QuerytaskRunMessagesArgs, 'runId'>>;
  taskRunTrace?: RequiredResolverFn<ResolversTypes['TaskRunTrace'], ParentType, ContextType, RequireFields<QuerytaskRunTraceArgs, 'runId'>>;
  taskRuns?: RequiredResolverFn<ResolversTypes['TaskRunConnection'], ParentType, ContextType, RequireFields<QuerytaskRunsArgs, 'first' | 'skip'>>;
  taskTemplates?: RequiredResolverFn<Array<ResolversTypes['TaskTemplate']>, ParentType, ContextType>;
  taskWorktreeDiff?: RequiredResolverFn<Maybe<ResolversTypes['TaskWorktreeDiff']>, ParentType, ContextType, RequireFields<QuerytaskWorktreeDiffArgs, 'taskId'>>;
  tasks?: RequiredResolverFn<Array<ResolversTypes['Task']>, ParentType, ContextType, Partial<QuerytasksArgs>>;
  teamRuntimeOverview?: RequiredResolverFn<ResolversTypes['TeamRuntimeOverview'], ParentType, ContextType, Partial<QueryteamRuntimeOverviewArgs>>;
  teamWeeklyReport?: RequiredResolverFn<ResolversTypes['TeamWeeklyReport'], ParentType, ContextType, RequireFields<QueryteamWeeklyReportArgs, 'range'>>;
  workflowTemplates?: RequiredResolverFn<Array<ResolversTypes['WorkflowTemplate']>, ParentType, ContextType>;
  workspaceProjects?: RequiredResolverFn<Array<ResolversTypes['WorkspaceProject']>, ParentType, ContextType>;
  workspaceSearch?: RequiredResolverFn<ResolversTypes['WorkspaceSearchResult'], ParentType, ContextType, RequireFields<QueryworkspaceSearchArgs, 'limit' | 'query'>>;
  workspaceStatus?: RequiredResolverFn<ResolversTypes['WorkspaceStatus'], ParentType, ContextType>;
};

export type RagKnowledgeAgentResolvers<ContextType = CedarGraphQLContext, ParentType extends ResolversParentTypes['RagKnowledgeAgent'] = ResolversParentTypes['RagKnowledgeAgent']> = {
  name: OptArgsResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  slug: OptArgsResolverFn<ResolversTypes['String'], ParentType, ContextType>;
};

export type RagKnowledgeAgentRelationResolvers<ContextType = CedarGraphQLContext, ParentType extends ResolversParentTypes['RagKnowledgeAgent'] = ResolversParentTypes['RagKnowledgeAgent']> = {
  name?: RequiredResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  slug?: RequiredResolverFn<ResolversTypes['String'], ParentType, ContextType>;
};

export type RagKnowledgeCheckResolvers<ContextType = CedarGraphQLContext, ParentType extends ResolversParentTypes['RagKnowledgeCheck'] = ResolversParentTypes['RagKnowledgeCheck']> = {
  detail: OptArgsResolverFn<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
  latencyMs: OptArgsResolverFn<Maybe<ResolversTypes['Int']>, ParentType, ContextType>;
  name: OptArgsResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  ok: OptArgsResolverFn<ResolversTypes['Boolean'], ParentType, ContextType>;
};

export type RagKnowledgeCheckRelationResolvers<ContextType = CedarGraphQLContext, ParentType extends ResolversParentTypes['RagKnowledgeCheck'] = ResolversParentTypes['RagKnowledgeCheck']> = {
  detail?: RequiredResolverFn<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
  latencyMs?: RequiredResolverFn<Maybe<ResolversTypes['Int']>, ParentType, ContextType>;
  name?: RequiredResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  ok?: RequiredResolverFn<ResolversTypes['Boolean'], ParentType, ContextType>;
};

export type RagKnowledgeSourceResolvers<ContextType = CedarGraphQLContext, ParentType extends ResolversParentTypes['RagKnowledgeSource'] = ResolversParentTypes['RagKnowledgeSource']> = {
  agentSlugs: OptArgsResolverFn<Array<ResolversTypes['String']>, ParentType, ContextType>;
  availableAgents: OptArgsResolverFn<Array<ResolversTypes['RagKnowledgeAgent']>, ParentType, ContextType>;
  baseUrl: OptArgsResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  configSource: OptArgsResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  enabled: OptArgsResolverFn<ResolversTypes['Boolean'], ParentType, ContextType>;
  hasToken: OptArgsResolverFn<ResolversTypes['Boolean'], ParentType, ContextType>;
  lastTest: OptArgsResolverFn<Maybe<ResolversTypes['RagKnowledgeTest']>, ParentType, ContextType>;
  mode: OptArgsResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  notebooks: OptArgsResolverFn<Array<ResolversTypes['String']>, ParentType, ContextType>;
  pathPrefixes: OptArgsResolverFn<Array<ResolversTypes['String']>, ParentType, ContextType>;
  provider: OptArgsResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  timeoutMs: OptArgsResolverFn<ResolversTypes['Int'], ParentType, ContextType>;
  tokenHint: OptArgsResolverFn<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
  updatedAt: OptArgsResolverFn<Maybe<ResolversTypes['DateTime']>, ParentType, ContextType>;
};

export type RagKnowledgeSourceRelationResolvers<ContextType = CedarGraphQLContext, ParentType extends ResolversParentTypes['RagKnowledgeSource'] = ResolversParentTypes['RagKnowledgeSource']> = {
  agentSlugs?: RequiredResolverFn<Array<ResolversTypes['String']>, ParentType, ContextType>;
  availableAgents?: RequiredResolverFn<Array<ResolversTypes['RagKnowledgeAgent']>, ParentType, ContextType>;
  baseUrl?: RequiredResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  configSource?: RequiredResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  enabled?: RequiredResolverFn<ResolversTypes['Boolean'], ParentType, ContextType>;
  hasToken?: RequiredResolverFn<ResolversTypes['Boolean'], ParentType, ContextType>;
  lastTest?: RequiredResolverFn<Maybe<ResolversTypes['RagKnowledgeTest']>, ParentType, ContextType>;
  mode?: RequiredResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  notebooks?: RequiredResolverFn<Array<ResolversTypes['String']>, ParentType, ContextType>;
  pathPrefixes?: RequiredResolverFn<Array<ResolversTypes['String']>, ParentType, ContextType>;
  provider?: RequiredResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  timeoutMs?: RequiredResolverFn<ResolversTypes['Int'], ParentType, ContextType>;
  tokenHint?: RequiredResolverFn<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
  updatedAt?: RequiredResolverFn<Maybe<ResolversTypes['DateTime']>, ParentType, ContextType>;
};

export type RagKnowledgeTestResolvers<ContextType = CedarGraphQLContext, ParentType extends ResolversParentTypes['RagKnowledgeTest'] = ResolversParentTypes['RagKnowledgeTest']> = {
  at: OptArgsResolverFn<Maybe<ResolversTypes['DateTime']>, ParentType, ContextType>;
  checks: OptArgsResolverFn<Array<ResolversTypes['RagKnowledgeCheck']>, ParentType, ContextType>;
  latencyMs: OptArgsResolverFn<Maybe<ResolversTypes['Int']>, ParentType, ContextType>;
  ok: OptArgsResolverFn<ResolversTypes['Boolean'], ParentType, ContextType>;
};

export type RagKnowledgeTestRelationResolvers<ContextType = CedarGraphQLContext, ParentType extends ResolversParentTypes['RagKnowledgeTest'] = ResolversParentTypes['RagKnowledgeTest']> = {
  at?: RequiredResolverFn<Maybe<ResolversTypes['DateTime']>, ParentType, ContextType>;
  checks?: RequiredResolverFn<Array<ResolversTypes['RagKnowledgeCheck']>, ParentType, ContextType>;
  latencyMs?: RequiredResolverFn<Maybe<ResolversTypes['Int']>, ParentType, ContextType>;
  ok?: RequiredResolverFn<ResolversTypes['Boolean'], ParentType, ContextType>;
};

export type RedwoodResolvers<ContextType = CedarGraphQLContext, ParentType extends ResolversParentTypes['Redwood'] = ResolversParentTypes['Redwood']> = {
  currentUser: OptArgsResolverFn<Maybe<ResolversTypes['JSON']>, ParentType, ContextType>;
  prismaVersion: OptArgsResolverFn<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
  version: OptArgsResolverFn<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
};

export type RedwoodRelationResolvers<ContextType = CedarGraphQLContext, ParentType extends ResolversParentTypes['Redwood'] = ResolversParentTypes['Redwood']> = {
  currentUser?: RequiredResolverFn<Maybe<ResolversTypes['JSON']>, ParentType, ContextType>;
  prismaVersion?: RequiredResolverFn<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
  version?: RequiredResolverFn<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
};

export type RemoteAppResolvers<ContextType = CedarGraphQLContext, ParentType extends ResolversParentTypes['RemoteApp'] = ResolversParentTypes['RemoteApp']> = {
  createdAt: OptArgsResolverFn<ResolversTypes['DateTime'], ParentType, ContextType>;
  icon: OptArgsResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  id: OptArgsResolverFn<ResolversTypes['ID'], ParentType, ContextType>;
  name: OptArgsResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  updatedAt: OptArgsResolverFn<ResolversTypes['DateTime'], ParentType, ContextType>;
  url: OptArgsResolverFn<ResolversTypes['String'], ParentType, ContextType>;
};

export type RemoteAppRelationResolvers<ContextType = CedarGraphQLContext, ParentType extends ResolversParentTypes['RemoteApp'] = ResolversParentTypes['RemoteApp']> = {
  createdAt?: RequiredResolverFn<ResolversTypes['DateTime'], ParentType, ContextType>;
  icon?: RequiredResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  id?: RequiredResolverFn<ResolversTypes['ID'], ParentType, ContextType>;
  name?: RequiredResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  updatedAt?: RequiredResolverFn<ResolversTypes['DateTime'], ParentType, ContextType>;
  url?: RequiredResolverFn<ResolversTypes['String'], ParentType, ContextType>;
};

export type RoleEvaluationResolvers<ContextType = CedarGraphQLContext, ParentType extends ResolversParentTypes['RoleEvaluation'] = ResolversParentTypes['RoleEvaluation']> = {
  agentName: OptArgsResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  agentSlug: OptArgsResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  failureReason: OptArgsResolverFn<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
  finishedAt: OptArgsResolverFn<Maybe<ResolversTypes['DateTime']>, ParentType, ContextType>;
  id: OptArgsResolverFn<ResolversTypes['ID'], ParentType, ContextType>;
  logPath: OptArgsResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  pid: OptArgsResolverFn<Maybe<ResolversTypes['Int']>, ParentType, ContextType>;
  projectKey: OptArgsResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  projectRoot: OptArgsResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  reportPath: OptArgsResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  sessionId: OptArgsResolverFn<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
  startedAt: OptArgsResolverFn<ResolversTypes['DateTime'], ParentType, ContextType>;
  status: OptArgsResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  taskId: OptArgsResolverFn<Maybe<ResolversTypes['ID']>, ParentType, ContextType>;
  tool: OptArgsResolverFn<ResolversTypes['String'], ParentType, ContextType>;
};

export type RoleEvaluationRelationResolvers<ContextType = CedarGraphQLContext, ParentType extends ResolversParentTypes['RoleEvaluation'] = ResolversParentTypes['RoleEvaluation']> = {
  agentName?: RequiredResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  agentSlug?: RequiredResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  failureReason?: RequiredResolverFn<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
  finishedAt?: RequiredResolverFn<Maybe<ResolversTypes['DateTime']>, ParentType, ContextType>;
  id?: RequiredResolverFn<ResolversTypes['ID'], ParentType, ContextType>;
  logPath?: RequiredResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  pid?: RequiredResolverFn<Maybe<ResolversTypes['Int']>, ParentType, ContextType>;
  projectKey?: RequiredResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  projectRoot?: RequiredResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  reportPath?: RequiredResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  sessionId?: RequiredResolverFn<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
  startedAt?: RequiredResolverFn<ResolversTypes['DateTime'], ParentType, ContextType>;
  status?: RequiredResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  taskId?: RequiredResolverFn<Maybe<ResolversTypes['ID']>, ParentType, ContextType>;
  tool?: RequiredResolverFn<ResolversTypes['String'], ParentType, ContextType>;
};

export type RoleEvaluationDispatchResolvers<ContextType = CedarGraphQLContext, ParentType extends ResolversParentTypes['RoleEvaluationDispatch'] = ResolversParentTypes['RoleEvaluationDispatch']> = {
  agentName: OptArgsResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  agentSlug: OptArgsResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  id: OptArgsResolverFn<ResolversTypes['ID'], ParentType, ContextType>;
  logPath: OptArgsResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  pid: OptArgsResolverFn<Maybe<ResolversTypes['Int']>, ParentType, ContextType>;
  projectKey: OptArgsResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  projectRoot: OptArgsResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  prompt: OptArgsResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  reportPath: OptArgsResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  resultPath: OptArgsResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  sessionId: OptArgsResolverFn<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
  startedAt: OptArgsResolverFn<ResolversTypes['DateTime'], ParentType, ContextType>;
  tool: OptArgsResolverFn<ResolversTypes['String'], ParentType, ContextType>;
};

export type RoleEvaluationDispatchRelationResolvers<ContextType = CedarGraphQLContext, ParentType extends ResolversParentTypes['RoleEvaluationDispatch'] = ResolversParentTypes['RoleEvaluationDispatch']> = {
  agentName?: RequiredResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  agentSlug?: RequiredResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  id?: RequiredResolverFn<ResolversTypes['ID'], ParentType, ContextType>;
  logPath?: RequiredResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  pid?: RequiredResolverFn<Maybe<ResolversTypes['Int']>, ParentType, ContextType>;
  projectKey?: RequiredResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  projectRoot?: RequiredResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  prompt?: RequiredResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  reportPath?: RequiredResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  resultPath?: RequiredResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  sessionId?: RequiredResolverFn<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
  startedAt?: RequiredResolverFn<ResolversTypes['DateTime'], ParentType, ContextType>;
  tool?: RequiredResolverFn<ResolversTypes['String'], ParentType, ContextType>;
};

export type RoleEvaluationMessageResolvers<ContextType = CedarGraphQLContext, ParentType extends ResolversParentTypes['RoleEvaluationMessage'] = ResolversParentTypes['RoleEvaluationMessage']> = {
  content: OptArgsResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  createdAt: OptArgsResolverFn<ResolversTypes['DateTime'], ParentType, ContextType>;
  role: OptArgsResolverFn<ResolversTypes['String'], ParentType, ContextType>;
};

export type RoleEvaluationMessageRelationResolvers<ContextType = CedarGraphQLContext, ParentType extends ResolversParentTypes['RoleEvaluationMessage'] = ResolversParentTypes['RoleEvaluationMessage']> = {
  content?: RequiredResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  createdAt?: RequiredResolverFn<ResolversTypes['DateTime'], ParentType, ContextType>;
  role?: RequiredResolverFn<ResolversTypes['String'], ParentType, ContextType>;
};

export type RoleEvaluationToolResolvers<ContextType = CedarGraphQLContext, ParentType extends ResolversParentTypes['RoleEvaluationTool'] = ResolversParentTypes['RoleEvaluationTool']> = {
  available: OptArgsResolverFn<ResolversTypes['Boolean'], ParentType, ContextType>;
  id: OptArgsResolverFn<ResolversTypes['ID'], ParentType, ContextType>;
  name: OptArgsResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  reason: OptArgsResolverFn<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
  version: OptArgsResolverFn<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
};

export type RoleEvaluationToolRelationResolvers<ContextType = CedarGraphQLContext, ParentType extends ResolversParentTypes['RoleEvaluationTool'] = ResolversParentTypes['RoleEvaluationTool']> = {
  available?: RequiredResolverFn<ResolversTypes['Boolean'], ParentType, ContextType>;
  id?: RequiredResolverFn<ResolversTypes['ID'], ParentType, ContextType>;
  name?: RequiredResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  reason?: RequiredResolverFn<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
  version?: RequiredResolverFn<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
};

export type RunAutomationResultResolvers<ContextType = CedarGraphQLContext, ParentType extends ResolversParentTypes['RunAutomationResult'] = ResolversParentTypes['RunAutomationResult']> = {
  runId: OptArgsResolverFn<Maybe<ResolversTypes['ID']>, ParentType, ContextType>;
  taskId: OptArgsResolverFn<Maybe<ResolversTypes['ID']>, ParentType, ContextType>;
  threadKey: OptArgsResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  title: OptArgsResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  tool: OptArgsResolverFn<ResolversTypes['String'], ParentType, ContextType>;
};

export type RunAutomationResultRelationResolvers<ContextType = CedarGraphQLContext, ParentType extends ResolversParentTypes['RunAutomationResult'] = ResolversParentTypes['RunAutomationResult']> = {
  runId?: RequiredResolverFn<Maybe<ResolversTypes['ID']>, ParentType, ContextType>;
  taskId?: RequiredResolverFn<Maybe<ResolversTypes['ID']>, ParentType, ContextType>;
  threadKey?: RequiredResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  title?: RequiredResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  tool?: RequiredResolverFn<ResolversTypes['String'], ParentType, ContextType>;
};

export type RunbookAgentAnalysisResultResolvers<ContextType = CedarGraphQLContext, ParentType extends ResolversParentTypes['RunbookAgentAnalysisResult'] = ResolversParentTypes['RunbookAgentAnalysisResult']> = {
  agentSlug: OptArgsResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  taskId: OptArgsResolverFn<ResolversTypes['ID'], ParentType, ContextType>;
  taskTitle: OptArgsResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  tool: OptArgsResolverFn<ResolversTypes['String'], ParentType, ContextType>;
};

export type RunbookAgentAnalysisResultRelationResolvers<ContextType = CedarGraphQLContext, ParentType extends ResolversParentTypes['RunbookAgentAnalysisResult'] = ResolversParentTypes['RunbookAgentAnalysisResult']> = {
  agentSlug?: RequiredResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  taskId?: RequiredResolverFn<ResolversTypes['ID'], ParentType, ContextType>;
  taskTitle?: RequiredResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  tool?: RequiredResolverFn<ResolversTypes['String'], ParentType, ContextType>;
};

export type RunbookRunResolvers<ContextType = CedarGraphQLContext, ParentType extends ResolversParentTypes['RunbookRun'] = ResolversParentTypes['RunbookRun']> = {
  appName: OptArgsResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  commandPreview: OptArgsResolverFn<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
  container: OptArgsResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  createdAt: OptArgsResolverFn<ResolversTypes['DateTime'], ParentType, ContextType>;
  env: OptArgsResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  error: OptArgsResolverFn<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
  id: OptArgsResolverFn<ResolversTypes['ID'], ParentType, ContextType>;
  kubeContext: OptArgsResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  namespace: OptArgsResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  presetKey: OptArgsResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  presetName: OptArgsResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  previousImage: OptArgsResolverFn<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
  reportPath: OptArgsResolverFn<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
  rollbackCommand: OptArgsResolverFn<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
  scenarioKey: OptArgsResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  status: OptArgsResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  summary: OptArgsResolverFn<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
  targetImage: OptArgsResolverFn<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
  title: OptArgsResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  updatedAt: OptArgsResolverFn<ResolversTypes['DateTime'], ParentType, ContextType>;
  workload: OptArgsResolverFn<ResolversTypes['String'], ParentType, ContextType>;
};

export type RunbookRunRelationResolvers<ContextType = CedarGraphQLContext, ParentType extends ResolversParentTypes['RunbookRun'] = ResolversParentTypes['RunbookRun']> = {
  appName?: RequiredResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  commandPreview?: RequiredResolverFn<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
  container?: RequiredResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  createdAt?: RequiredResolverFn<ResolversTypes['DateTime'], ParentType, ContextType>;
  env?: RequiredResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  error?: RequiredResolverFn<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
  id?: RequiredResolverFn<ResolversTypes['ID'], ParentType, ContextType>;
  kubeContext?: RequiredResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  namespace?: RequiredResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  presetKey?: RequiredResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  presetName?: RequiredResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  previousImage?: RequiredResolverFn<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
  reportPath?: RequiredResolverFn<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
  rollbackCommand?: RequiredResolverFn<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
  scenarioKey?: RequiredResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  status?: RequiredResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  summary?: RequiredResolverFn<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
  targetImage?: RequiredResolverFn<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
  title?: RequiredResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  updatedAt?: RequiredResolverFn<ResolversTypes['DateTime'], ParentType, ContextType>;
  workload?: RequiredResolverFn<ResolversTypes['String'], ParentType, ContextType>;
};

export type RuntimeComponentHealthResolvers<ContextType = CedarGraphQLContext, ParentType extends ResolversParentTypes['RuntimeComponentHealth'] = ResolversParentTypes['RuntimeComponentHealth']> = {
  message: OptArgsResolverFn<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
  status: OptArgsResolverFn<ResolversTypes['String'], ParentType, ContextType>;
};

export type RuntimeComponentHealthRelationResolvers<ContextType = CedarGraphQLContext, ParentType extends ResolversParentTypes['RuntimeComponentHealth'] = ResolversParentTypes['RuntimeComponentHealth']> = {
  message?: RequiredResolverFn<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
  status?: RequiredResolverFn<ResolversTypes['String'], ParentType, ContextType>;
};

export type RuntimeHealthResolvers<ContextType = CedarGraphQLContext, ParentType extends ResolversParentTypes['RuntimeHealth'] = ResolversParentTypes['RuntimeHealth']> = {
  database: OptArgsResolverFn<ResolversTypes['RuntimeComponentHealth'], ParentType, ContextType>;
  realtime: OptArgsResolverFn<ResolversTypes['RuntimeComponentHealth'], ParentType, ContextType>;
  serverTime: OptArgsResolverFn<ResolversTypes['DateTime'], ParentType, ContextType>;
};

export type RuntimeHealthRelationResolvers<ContextType = CedarGraphQLContext, ParentType extends ResolversParentTypes['RuntimeHealth'] = ResolversParentTypes['RuntimeHealth']> = {
  database?: RequiredResolverFn<ResolversTypes['RuntimeComponentHealth'], ParentType, ContextType>;
  realtime?: RequiredResolverFn<ResolversTypes['RuntimeComponentHealth'], ParentType, ContextType>;
  serverTime?: RequiredResolverFn<ResolversTypes['DateTime'], ParentType, ContextType>;
};

export type SaveLocalMcpServerResultResolvers<ContextType = CedarGraphQLContext, ParentType extends ResolversParentTypes['SaveLocalMcpServerResult'] = ResolversParentTypes['SaveLocalMcpServerResult']> = {
  message: OptArgsResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  server: OptArgsResolverFn<ResolversTypes['InstalledMcpServer'], ParentType, ContextType>;
};

export type SaveLocalMcpServerResultRelationResolvers<ContextType = CedarGraphQLContext, ParentType extends ResolversParentTypes['SaveLocalMcpServerResult'] = ResolversParentTypes['SaveLocalMcpServerResult']> = {
  message?: RequiredResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  server?: RequiredResolverFn<ResolversTypes['InstalledMcpServer'], ParentType, ContextType>;
};

export type ScenarioResolvers<ContextType = CedarGraphQLContext, ParentType extends ResolversParentTypes['Scenario'] = ResolversParentTypes['Scenario']> = {
  activeTaskCount: OptArgsResolverFn<ResolversTypes['Int'], ParentType, ContextType>;
  agentSlug: OptArgsResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  builtin: OptArgsResolverFn<ResolversTypes['Boolean'], ParentType, ContextType>;
  createdAt: OptArgsResolverFn<ResolversTypes['DateTime'], ParentType, ContextType>;
  defaultProjectId: OptArgsResolverFn<Maybe<ResolversTypes['ID']>, ParentType, ContextType>;
  defaultTool: OptArgsResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  description: OptArgsResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  greeting: OptArgsResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  icon: OptArgsResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  id: OptArgsResolverFn<ResolversTypes['ID'], ParentType, ContextType>;
  key: OptArgsResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  kind: OptArgsResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  lastActivityAt: OptArgsResolverFn<Maybe<ResolversTypes['DateTime']>, ParentType, ContextType>;
  lastMessagePreview: OptArgsResolverFn<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
  lastReplyAt: OptArgsResolverFn<Maybe<ResolversTypes['DateTime']>, ParentType, ContextType>;
  name: OptArgsResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  placeholder: OptArgsResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  quickActions: OptArgsResolverFn<Array<ResolversTypes['ScenarioQuickAction']>, ParentType, ContextType>;
  readOnly: OptArgsResolverFn<ResolversTypes['Boolean'], ParentType, ContextType>;
  runningTaskCount: OptArgsResolverFn<ResolversTypes['Int'], ParentType, ContextType>;
  sortOrder: OptArgsResolverFn<ResolversTypes['Int'], ParentType, ContextType>;
  systemPrompt: OptArgsResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  templateConfig: OptArgsResolverFn<ResolversTypes['ScenarioTemplateConfig'], ParentType, ContextType>;
  updatedAt: OptArgsResolverFn<ResolversTypes['DateTime'], ParentType, ContextType>;
  workflowTemplateKey: OptArgsResolverFn<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
};

export type ScenarioRelationResolvers<ContextType = CedarGraphQLContext, ParentType extends ResolversParentTypes['Scenario'] = ResolversParentTypes['Scenario']> = {
  activeTaskCount?: RequiredResolverFn<ResolversTypes['Int'], ParentType, ContextType>;
  agentSlug?: RequiredResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  builtin?: RequiredResolverFn<ResolversTypes['Boolean'], ParentType, ContextType>;
  createdAt?: RequiredResolverFn<ResolversTypes['DateTime'], ParentType, ContextType>;
  defaultProjectId?: RequiredResolverFn<Maybe<ResolversTypes['ID']>, ParentType, ContextType>;
  defaultTool?: RequiredResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  description?: RequiredResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  greeting?: RequiredResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  icon?: RequiredResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  id?: RequiredResolverFn<ResolversTypes['ID'], ParentType, ContextType>;
  key?: RequiredResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  kind?: RequiredResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  lastActivityAt?: RequiredResolverFn<Maybe<ResolversTypes['DateTime']>, ParentType, ContextType>;
  lastMessagePreview?: RequiredResolverFn<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
  lastReplyAt?: RequiredResolverFn<Maybe<ResolversTypes['DateTime']>, ParentType, ContextType>;
  name?: RequiredResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  placeholder?: RequiredResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  quickActions?: RequiredResolverFn<Array<ResolversTypes['ScenarioQuickAction']>, ParentType, ContextType>;
  readOnly?: RequiredResolverFn<ResolversTypes['Boolean'], ParentType, ContextType>;
  runningTaskCount?: RequiredResolverFn<ResolversTypes['Int'], ParentType, ContextType>;
  sortOrder?: RequiredResolverFn<ResolversTypes['Int'], ParentType, ContextType>;
  systemPrompt?: RequiredResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  templateConfig?: RequiredResolverFn<ResolversTypes['ScenarioTemplateConfig'], ParentType, ContextType>;
  updatedAt?: RequiredResolverFn<ResolversTypes['DateTime'], ParentType, ContextType>;
  workflowTemplateKey?: RequiredResolverFn<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
};

export type ScenarioChainStepResolvers<ContextType = CedarGraphQLContext, ParentType extends ResolversParentTypes['ScenarioChainStep'] = ResolversParentTypes['ScenarioChainStep']> = {
  agentSlug: OptArgsResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  goal: OptArgsResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  name: OptArgsResolverFn<ResolversTypes['String'], ParentType, ContextType>;
};

export type ScenarioChainStepRelationResolvers<ContextType = CedarGraphQLContext, ParentType extends ResolversParentTypes['ScenarioChainStep'] = ResolversParentTypes['ScenarioChainStep']> = {
  agentSlug?: RequiredResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  goal?: RequiredResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  name?: RequiredResolverFn<ResolversTypes['String'], ParentType, ContextType>;
};

export type ScenarioMessageResolvers<ContextType = CedarGraphQLContext, ParentType extends ResolversParentTypes['ScenarioMessage'] = ResolversParentTypes['ScenarioMessage']> = {
  actionLabel: OptArgsResolverFn<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
  agentSlug: OptArgsResolverFn<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
  content: OptArgsResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  createdAt: OptArgsResolverFn<ResolversTypes['DateTime'], ParentType, ContextType>;
  id: OptArgsResolverFn<ResolversTypes['ID'], ParentType, ContextType>;
  role: OptArgsResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  runbookRunId: OptArgsResolverFn<Maybe<ResolversTypes['ID']>, ParentType, ContextType>;
  scenarioId: OptArgsResolverFn<Maybe<ResolversTypes['ID']>, ParentType, ContextType>;
  source: OptArgsResolverFn<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
  task: OptArgsResolverFn<Maybe<ResolversTypes['ScenarioTaskSummary']>, ParentType, ContextType>;
  taskId: OptArgsResolverFn<Maybe<ResolversTypes['ID']>, ParentType, ContextType>;
  threadKey: OptArgsResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  tool: OptArgsResolverFn<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
};

export type ScenarioMessageRelationResolvers<ContextType = CedarGraphQLContext, ParentType extends ResolversParentTypes['ScenarioMessage'] = ResolversParentTypes['ScenarioMessage']> = {
  actionLabel?: RequiredResolverFn<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
  agentSlug?: RequiredResolverFn<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
  content?: RequiredResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  createdAt?: RequiredResolverFn<ResolversTypes['DateTime'], ParentType, ContextType>;
  id?: RequiredResolverFn<ResolversTypes['ID'], ParentType, ContextType>;
  role?: RequiredResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  runbookRunId?: RequiredResolverFn<Maybe<ResolversTypes['ID']>, ParentType, ContextType>;
  scenarioId?: RequiredResolverFn<Maybe<ResolversTypes['ID']>, ParentType, ContextType>;
  source?: RequiredResolverFn<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
  task?: RequiredResolverFn<Maybe<ResolversTypes['ScenarioTaskSummary']>, ParentType, ContextType>;
  taskId?: RequiredResolverFn<Maybe<ResolversTypes['ID']>, ParentType, ContextType>;
  threadKey?: RequiredResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  tool?: RequiredResolverFn<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
};

export type ScenarioParameterResolvers<ContextType = CedarGraphQLContext, ParentType extends ResolversParentTypes['ScenarioParameter'] = ResolversParentTypes['ScenarioParameter']> = {
  defaultValue: OptArgsResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  key: OptArgsResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  label: OptArgsResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  options: OptArgsResolverFn<Array<ResolversTypes['String']>, ParentType, ContextType>;
  placeholder: OptArgsResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  required: OptArgsResolverFn<ResolversTypes['Boolean'], ParentType, ContextType>;
  type: OptArgsResolverFn<ResolversTypes['String'], ParentType, ContextType>;
};

export type ScenarioParameterRelationResolvers<ContextType = CedarGraphQLContext, ParentType extends ResolversParentTypes['ScenarioParameter'] = ResolversParentTypes['ScenarioParameter']> = {
  defaultValue?: RequiredResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  key?: RequiredResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  label?: RequiredResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  options?: RequiredResolverFn<Array<ResolversTypes['String']>, ParentType, ContextType>;
  placeholder?: RequiredResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  required?: RequiredResolverFn<ResolversTypes['Boolean'], ParentType, ContextType>;
  type?: RequiredResolverFn<ResolversTypes['String'], ParentType, ContextType>;
};

export type ScenarioProjectThreadResolvers<ContextType = CedarGraphQLContext, ParentType extends ResolversParentTypes['ScenarioProjectThread'] = ResolversParentTypes['ScenarioProjectThread']> = {
  activeTaskCount: OptArgsResolverFn<ResolversTypes['Int'], ParentType, ContextType>;
  defaultBranch: OptArgsResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  gitValid: OptArgsResolverFn<ResolversTypes['Boolean'], ParentType, ContextType>;
  lastActivityAt: OptArgsResolverFn<Maybe<ResolversTypes['DateTime']>, ParentType, ContextType>;
  lastMessagePreview: OptArgsResolverFn<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
  nativePositions: OptArgsResolverFn<Maybe<ResolversTypes['JSON']>, ParentType, ContextType>;
  platforms: OptArgsResolverFn<Array<ResolversTypes['String']>, ParentType, ContextType>;
  projectId: OptArgsResolverFn<ResolversTypes['ID'], ParentType, ContextType>;
  projectKey: OptArgsResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  projectName: OptArgsResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  rootPath: OptArgsResolverFn<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
  threadKey: OptArgsResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  threads: OptArgsResolverFn<Array<ResolversTypes['ScenarioThreadItem']>, ParentType, ContextType>;
};

export type ScenarioProjectThreadRelationResolvers<ContextType = CedarGraphQLContext, ParentType extends ResolversParentTypes['ScenarioProjectThread'] = ResolversParentTypes['ScenarioProjectThread']> = {
  activeTaskCount?: RequiredResolverFn<ResolversTypes['Int'], ParentType, ContextType>;
  defaultBranch?: RequiredResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  gitValid?: RequiredResolverFn<ResolversTypes['Boolean'], ParentType, ContextType>;
  lastActivityAt?: RequiredResolverFn<Maybe<ResolversTypes['DateTime']>, ParentType, ContextType>;
  lastMessagePreview?: RequiredResolverFn<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
  nativePositions?: RequiredResolverFn<Maybe<ResolversTypes['JSON']>, ParentType, ContextType>;
  platforms?: RequiredResolverFn<Array<ResolversTypes['String']>, ParentType, ContextType>;
  projectId?: RequiredResolverFn<ResolversTypes['ID'], ParentType, ContextType>;
  projectKey?: RequiredResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  projectName?: RequiredResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  rootPath?: RequiredResolverFn<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
  threadKey?: RequiredResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  threads?: RequiredResolverFn<Array<ResolversTypes['ScenarioThreadItem']>, ParentType, ContextType>;
};

export type ScenarioQuickActionResolvers<ContextType = CedarGraphQLContext, ParentType extends ResolversParentTypes['ScenarioQuickAction'] = ResolversParentTypes['ScenarioQuickAction']> = {
  id: OptArgsResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  kind: OptArgsResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  label: OptArgsResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  prompt: OptArgsResolverFn<ResolversTypes['String'], ParentType, ContextType>;
};

export type ScenarioQuickActionRelationResolvers<ContextType = CedarGraphQLContext, ParentType extends ResolversParentTypes['ScenarioQuickAction'] = ResolversParentTypes['ScenarioQuickAction']> = {
  id?: RequiredResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  kind?: RequiredResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  label?: RequiredResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  prompt?: RequiredResolverFn<ResolversTypes['String'], ParentType, ContextType>;
};

export type ScenarioScheduleResolvers<ContextType = CedarGraphQLContext, ParentType extends ResolversParentTypes['ScenarioSchedule'] = ResolversParentTypes['ScenarioSchedule']> = {
  enabled: OptArgsResolverFn<ResolversTypes['Boolean'], ParentType, ContextType>;
  fallbackTool: OptArgsResolverFn<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
  frequency: OptArgsResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  hour: OptArgsResolverFn<ResolversTypes['Int'], ParentType, ContextType>;
  intervalHours: OptArgsResolverFn<ResolversTypes['Int'], ParentType, ContextType>;
  lastFallbackKey: OptArgsResolverFn<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
  lastRunAt: OptArgsResolverFn<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
  lastRunKey: OptArgsResolverFn<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
  minute: OptArgsResolverFn<ResolversTypes['Int'], ParentType, ContextType>;
  prompt: OptArgsResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  skills: OptArgsResolverFn<Array<ResolversTypes['String']>, ParentType, ContextType>;
  weekday: OptArgsResolverFn<ResolversTypes['Int'], ParentType, ContextType>;
  weekdays: OptArgsResolverFn<Array<ResolversTypes['Int']>, ParentType, ContextType>;
};

export type ScenarioScheduleRelationResolvers<ContextType = CedarGraphQLContext, ParentType extends ResolversParentTypes['ScenarioSchedule'] = ResolversParentTypes['ScenarioSchedule']> = {
  enabled?: RequiredResolverFn<ResolversTypes['Boolean'], ParentType, ContextType>;
  fallbackTool?: RequiredResolverFn<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
  frequency?: RequiredResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  hour?: RequiredResolverFn<ResolversTypes['Int'], ParentType, ContextType>;
  intervalHours?: RequiredResolverFn<ResolversTypes['Int'], ParentType, ContextType>;
  lastFallbackKey?: RequiredResolverFn<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
  lastRunAt?: RequiredResolverFn<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
  lastRunKey?: RequiredResolverFn<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
  minute?: RequiredResolverFn<ResolversTypes['Int'], ParentType, ContextType>;
  prompt?: RequiredResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  skills?: RequiredResolverFn<Array<ResolversTypes['String']>, ParentType, ContextType>;
  weekday?: RequiredResolverFn<ResolversTypes['Int'], ParentType, ContextType>;
  weekdays?: RequiredResolverFn<Array<ResolversTypes['Int']>, ParentType, ContextType>;
};

export type ScenarioScheduledDigestResolvers<ContextType = CedarGraphQLContext, ParentType extends ResolversParentTypes['ScenarioScheduledDigest'] = ResolversParentTypes['ScenarioScheduledDigest']> = {
  actionLabel: OptArgsResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  agentSlug: OptArgsResolverFn<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
  createdAt: OptArgsResolverFn<ResolversTypes['DateTime'], ParentType, ContextType>;
  id: OptArgsResolverFn<ResolversTypes['ID'], ParentType, ContextType>;
  latestRunId: OptArgsResolverFn<Maybe<ResolversTypes['ID']>, ParentType, ContextType>;
  projectName: OptArgsResolverFn<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
  scenarioName: OptArgsResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  status: OptArgsResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  summary: OptArgsResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  taskId: OptArgsResolverFn<Maybe<ResolversTypes['ID']>, ParentType, ContextType>;
  threadKey: OptArgsResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  title: OptArgsResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  tool: OptArgsResolverFn<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
  updatedAt: OptArgsResolverFn<ResolversTypes['DateTime'], ParentType, ContextType>;
};

export type ScenarioScheduledDigestRelationResolvers<ContextType = CedarGraphQLContext, ParentType extends ResolversParentTypes['ScenarioScheduledDigest'] = ResolversParentTypes['ScenarioScheduledDigest']> = {
  actionLabel?: RequiredResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  agentSlug?: RequiredResolverFn<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
  createdAt?: RequiredResolverFn<ResolversTypes['DateTime'], ParentType, ContextType>;
  id?: RequiredResolverFn<ResolversTypes['ID'], ParentType, ContextType>;
  latestRunId?: RequiredResolverFn<Maybe<ResolversTypes['ID']>, ParentType, ContextType>;
  projectName?: RequiredResolverFn<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
  scenarioName?: RequiredResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  status?: RequiredResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  summary?: RequiredResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  taskId?: RequiredResolverFn<Maybe<ResolversTypes['ID']>, ParentType, ContextType>;
  threadKey?: RequiredResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  title?: RequiredResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  tool?: RequiredResolverFn<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
  updatedAt?: RequiredResolverFn<ResolversTypes['DateTime'], ParentType, ContextType>;
};

export type ScenarioTaskSummaryResolvers<ContextType = CedarGraphQLContext, ParentType extends ResolversParentTypes['ScenarioTaskSummary'] = ResolversParentTypes['ScenarioTaskSummary']> = {
  agentSlug: OptArgsResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  artifactCount: OptArgsResolverFn<ResolversTypes['Int'], ParentType, ContextType>;
  id: OptArgsResolverFn<ResolversTypes['ID'], ParentType, ContextType>;
  latestActivity: OptArgsResolverFn<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
  latestOutput: OptArgsResolverFn<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
  latestRunExternalReference: OptArgsResolverFn<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
  latestRunId: OptArgsResolverFn<Maybe<ResolversTypes['ID']>, ParentType, ContextType>;
  latestRunPlatform: OptArgsResolverFn<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
  latestRunStatus: OptArgsResolverFn<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
  latestSummary: OptArgsResolverFn<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
  mode: OptArgsResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  projectId: OptArgsResolverFn<Maybe<ResolversTypes['ID']>, ParentType, ContextType>;
  projectName: OptArgsResolverFn<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
  readOnly: OptArgsResolverFn<ResolversTypes['Boolean'], ParentType, ContextType>;
  status: OptArgsResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  title: OptArgsResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  updatedAt: OptArgsResolverFn<ResolversTypes['DateTime'], ParentType, ContextType>;
  workflowTemplateKey: OptArgsResolverFn<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
};

export type ScenarioTaskSummaryRelationResolvers<ContextType = CedarGraphQLContext, ParentType extends ResolversParentTypes['ScenarioTaskSummary'] = ResolversParentTypes['ScenarioTaskSummary']> = {
  agentSlug?: RequiredResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  artifactCount?: RequiredResolverFn<ResolversTypes['Int'], ParentType, ContextType>;
  id?: RequiredResolverFn<ResolversTypes['ID'], ParentType, ContextType>;
  latestActivity?: RequiredResolverFn<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
  latestOutput?: RequiredResolverFn<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
  latestRunExternalReference?: RequiredResolverFn<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
  latestRunId?: RequiredResolverFn<Maybe<ResolversTypes['ID']>, ParentType, ContextType>;
  latestRunPlatform?: RequiredResolverFn<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
  latestRunStatus?: RequiredResolverFn<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
  latestSummary?: RequiredResolverFn<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
  mode?: RequiredResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  projectId?: RequiredResolverFn<Maybe<ResolversTypes['ID']>, ParentType, ContextType>;
  projectName?: RequiredResolverFn<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
  readOnly?: RequiredResolverFn<ResolversTypes['Boolean'], ParentType, ContextType>;
  status?: RequiredResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  title?: RequiredResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  updatedAt?: RequiredResolverFn<ResolversTypes['DateTime'], ParentType, ContextType>;
  workflowTemplateKey?: RequiredResolverFn<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
};

export type ScenarioTemplateConfigResolvers<ContextType = CedarGraphQLContext, ParentType extends ResolversParentTypes['ScenarioTemplateConfig'] = ResolversParentTypes['ScenarioTemplateConfig']> = {
  agentChain: OptArgsResolverFn<Array<ResolversTypes['ScenarioChainStep']>, ParentType, ContextType>;
  confirmNotice: OptArgsResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  guardrailMode: OptArgsResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  parameters: OptArgsResolverFn<Array<ResolversTypes['ScenarioParameter']>, ParentType, ContextType>;
  schedule: OptArgsResolverFn<Maybe<ResolversTypes['ScenarioSchedule']>, ParentType, ContextType>;
};

export type ScenarioTemplateConfigRelationResolvers<ContextType = CedarGraphQLContext, ParentType extends ResolversParentTypes['ScenarioTemplateConfig'] = ResolversParentTypes['ScenarioTemplateConfig']> = {
  agentChain?: RequiredResolverFn<Array<ResolversTypes['ScenarioChainStep']>, ParentType, ContextType>;
  confirmNotice?: RequiredResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  guardrailMode?: RequiredResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  parameters?: RequiredResolverFn<Array<ResolversTypes['ScenarioParameter']>, ParentType, ContextType>;
  schedule?: RequiredResolverFn<Maybe<ResolversTypes['ScenarioSchedule']>, ParentType, ContextType>;
};

export type ScenarioThreadResolvers<ContextType = CedarGraphQLContext, ParentType extends ResolversParentTypes['ScenarioThread'] = ResolversParentTypes['ScenarioThread']> = {
  greeting: OptArgsResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  messages: OptArgsResolverFn<Array<ResolversTypes['ScenarioMessage']>, ParentType, ContextType>;
  placeholder: OptArgsResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  projectId: OptArgsResolverFn<Maybe<ResolversTypes['ID']>, ParentType, ContextType>;
  projectName: OptArgsResolverFn<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
  scenario: OptArgsResolverFn<Maybe<ResolversTypes['Scenario']>, ParentType, ContextType>;
  subtitle: OptArgsResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  tasks: OptArgsResolverFn<Array<ResolversTypes['ScenarioTaskSummary']>, ParentType, ContextType>;
  threadKey: OptArgsResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  title: OptArgsResolverFn<ResolversTypes['String'], ParentType, ContextType>;
};

export type ScenarioThreadRelationResolvers<ContextType = CedarGraphQLContext, ParentType extends ResolversParentTypes['ScenarioThread'] = ResolversParentTypes['ScenarioThread']> = {
  greeting?: RequiredResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  messages?: RequiredResolverFn<Array<ResolversTypes['ScenarioMessage']>, ParentType, ContextType>;
  placeholder?: RequiredResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  projectId?: RequiredResolverFn<Maybe<ResolversTypes['ID']>, ParentType, ContextType>;
  projectName?: RequiredResolverFn<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
  scenario?: RequiredResolverFn<Maybe<ResolversTypes['Scenario']>, ParentType, ContextType>;
  subtitle?: RequiredResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  tasks?: RequiredResolverFn<Array<ResolversTypes['ScenarioTaskSummary']>, ParentType, ContextType>;
  threadKey?: RequiredResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  title?: RequiredResolverFn<ResolversTypes['String'], ParentType, ContextType>;
};

export type ScenarioThreadItemResolvers<ContextType = CedarGraphQLContext, ParentType extends ResolversParentTypes['ScenarioThreadItem'] = ResolversParentTypes['ScenarioThreadItem']> = {
  activeTaskCount: OptArgsResolverFn<ResolversTypes['Int'], ParentType, ContextType>;
  lastActivityAt: OptArgsResolverFn<Maybe<ResolversTypes['DateTime']>, ParentType, ContextType>;
  lastMessagePreview: OptArgsResolverFn<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
  lastReplyAt: OptArgsResolverFn<Maybe<ResolversTypes['DateTime']>, ParentType, ContextType>;
  messageCount: OptArgsResolverFn<ResolversTypes['Int'], ParentType, ContextType>;
  nativeOrder: OptArgsResolverFn<Maybe<ResolversTypes['Int']>, ParentType, ContextType>;
  platform: OptArgsResolverFn<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
  projectId: OptArgsResolverFn<Maybe<ResolversTypes['ID']>, ParentType, ContextType>;
  runId: OptArgsResolverFn<Maybe<ResolversTypes['ID']>, ParentType, ContextType>;
  runningTaskCount: OptArgsResolverFn<ResolversTypes['Int'], ParentType, ContextType>;
  source: OptArgsResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  status: OptArgsResolverFn<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
  taskId: OptArgsResolverFn<Maybe<ResolversTypes['ID']>, ParentType, ContextType>;
  threadKey: OptArgsResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  title: OptArgsResolverFn<ResolversTypes['String'], ParentType, ContextType>;
};

export type ScenarioThreadItemRelationResolvers<ContextType = CedarGraphQLContext, ParentType extends ResolversParentTypes['ScenarioThreadItem'] = ResolversParentTypes['ScenarioThreadItem']> = {
  activeTaskCount?: RequiredResolverFn<ResolversTypes['Int'], ParentType, ContextType>;
  lastActivityAt?: RequiredResolverFn<Maybe<ResolversTypes['DateTime']>, ParentType, ContextType>;
  lastMessagePreview?: RequiredResolverFn<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
  lastReplyAt?: RequiredResolverFn<Maybe<ResolversTypes['DateTime']>, ParentType, ContextType>;
  messageCount?: RequiredResolverFn<ResolversTypes['Int'], ParentType, ContextType>;
  nativeOrder?: RequiredResolverFn<Maybe<ResolversTypes['Int']>, ParentType, ContextType>;
  platform?: RequiredResolverFn<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
  projectId?: RequiredResolverFn<Maybe<ResolversTypes['ID']>, ParentType, ContextType>;
  runId?: RequiredResolverFn<Maybe<ResolversTypes['ID']>, ParentType, ContextType>;
  runningTaskCount?: RequiredResolverFn<ResolversTypes['Int'], ParentType, ContextType>;
  source?: RequiredResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  status?: RequiredResolverFn<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
  taskId?: RequiredResolverFn<Maybe<ResolversTypes['ID']>, ParentType, ContextType>;
  threadKey?: RequiredResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  title?: RequiredResolverFn<ResolversTypes['String'], ParentType, ContextType>;
};

export type ScenarioWorkspaceDataResolvers<ContextType = CedarGraphQLContext, ParentType extends ResolversParentTypes['ScenarioWorkspaceData'] = ResolversParentTypes['ScenarioWorkspaceData']> = {
  projectThreads: OptArgsResolverFn<Array<ResolversTypes['ScenarioProjectThread']>, ParentType, ContextType>;
  scenarios: OptArgsResolverFn<Array<ResolversTypes['Scenario']>, ParentType, ContextType>;
  standaloneThreads: OptArgsResolverFn<Array<ResolversTypes['ScenarioThreadItem']>, ParentType, ContextType>;
};

export type ScenarioWorkspaceDataRelationResolvers<ContextType = CedarGraphQLContext, ParentType extends ResolversParentTypes['ScenarioWorkspaceData'] = ResolversParentTypes['ScenarioWorkspaceData']> = {
  projectThreads?: RequiredResolverFn<Array<ResolversTypes['ScenarioProjectThread']>, ParentType, ContextType>;
  scenarios?: RequiredResolverFn<Array<ResolversTypes['Scenario']>, ParentType, ContextType>;
  standaloneThreads?: RequiredResolverFn<Array<ResolversTypes['ScenarioThreadItem']>, ParentType, ContextType>;
};

export type SiYuanNotebookResolvers<ContextType = CedarGraphQLContext, ParentType extends ResolversParentTypes['SiYuanNotebook'] = ResolversParentTypes['SiYuanNotebook']> = {
  closed: OptArgsResolverFn<ResolversTypes['Boolean'], ParentType, ContextType>;
  id: OptArgsResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  name: OptArgsResolverFn<ResolversTypes['String'], ParentType, ContextType>;
};

export type SiYuanNotebookRelationResolvers<ContextType = CedarGraphQLContext, ParentType extends ResolversParentTypes['SiYuanNotebook'] = ResolversParentTypes['SiYuanNotebook']> = {
  closed?: RequiredResolverFn<ResolversTypes['Boolean'], ParentType, ContextType>;
  id?: RequiredResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  name?: RequiredResolverFn<ResolversTypes['String'], ParentType, ContextType>;
};

export type SiYuanNotebookListResolvers<ContextType = CedarGraphQLContext, ParentType extends ResolversParentTypes['SiYuanNotebookList'] = ResolversParentTypes['SiYuanNotebookList']> = {
  error: OptArgsResolverFn<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
  notebooks: OptArgsResolverFn<Array<ResolversTypes['SiYuanNotebook']>, ParentType, ContextType>;
  ok: OptArgsResolverFn<ResolversTypes['Boolean'], ParentType, ContextType>;
};

export type SiYuanNotebookListRelationResolvers<ContextType = CedarGraphQLContext, ParentType extends ResolversParentTypes['SiYuanNotebookList'] = ResolversParentTypes['SiYuanNotebookList']> = {
  error?: RequiredResolverFn<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
  notebooks?: RequiredResolverFn<Array<ResolversTypes['SiYuanNotebook']>, ParentType, ContextType>;
  ok?: RequiredResolverFn<ResolversTypes['Boolean'], ParentType, ContextType>;
};

export type SubscriptionResolvers<ContextType = CedarGraphQLContext, ParentType extends ResolversParentTypes['Subscription'] = ResolversParentTypes['Subscription']> = {
  taskRunChanged?: SubscriptionResolver<ResolversTypes['TaskRun'], "taskRunChanged", ParentType, ContextType, RequireFields<SubscriptiontaskRunChangedArgs, 'taskRunId'>>;
  taskRunsChanged?: SubscriptionResolver<ResolversTypes['TaskRun'], "taskRunsChanged", ParentType, ContextType>;
};

export type SubscriptionRelationResolvers<ContextType = CedarGraphQLContext, ParentType extends ResolversParentTypes['Subscription'] = ResolversParentTypes['Subscription']> = {
  taskRunChanged?: SubscriptionResolver<ResolversTypes['TaskRun'], "taskRunChanged", ParentType, ContextType, RequireFields<SubscriptiontaskRunChangedArgs, 'taskRunId'>>;
  taskRunsChanged?: SubscriptionResolver<ResolversTypes['TaskRun'], "taskRunsChanged", ParentType, ContextType>;
};

export type TaskResolvers<ContextType = CedarGraphQLContext, ParentType extends ResolversParentTypes['Task'] = ResolversParentTypes['Task']> = {
  acceptance: OptArgsResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  agentSlug: OptArgsResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  archivedAt: OptArgsResolverFn<Maybe<ResolversTypes['DateTime']>, ParentType, ContextType>;
  artifacts: OptArgsResolverFn<Array<ResolversTypes['TaskArtifact']>, ParentType, ContextType>;
  baseBranch: OptArgsResolverFn<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
  baseCommit: OptArgsResolverFn<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
  blocker: OptArgsResolverFn<Maybe<ResolversTypes['TaskEnvironmentBlock']>, ParentType, ContextType>;
  branchName: OptArgsResolverFn<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
  brief: OptArgsResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  completedAt: OptArgsResolverFn<Maybe<ResolversTypes['DateTime']>, ParentType, ContextType>;
  confirmation: OptArgsResolverFn<Maybe<ResolversTypes['TaskConfirmation']>, ParentType, ContextType>;
  createdAt: OptArgsResolverFn<ResolversTypes['DateTime'], ParentType, ContextType>;
  dueAt: OptArgsResolverFn<Maybe<ResolversTypes['DateTime']>, ParentType, ContextType>;
  id: OptArgsResolverFn<ResolversTypes['ID'], ParentType, ContextType>;
  isolationMode: OptArgsResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  mergedAt: OptArgsResolverFn<Maybe<ResolversTypes['DateTime']>, ParentType, ContextType>;
  mergedCommit: OptArgsResolverFn<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
  mode: OptArgsResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  planNote: OptArgsResolverFn<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
  planPath: OptArgsResolverFn<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
  priority: OptArgsResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  projectId: OptArgsResolverFn<Maybe<ResolversTypes['ID']>, ParentType, ContextType>;
  projectName: OptArgsResolverFn<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
  readOnly: OptArgsResolverFn<ResolversTypes['Boolean'], ParentType, ContextType>;
  requiresConfirmation: OptArgsResolverFn<ResolversTypes['Boolean'], ParentType, ContextType>;
  reviewNote: OptArgsResolverFn<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
  reviewedAt: OptArgsResolverFn<Maybe<ResolversTypes['DateTime']>, ParentType, ContextType>;
  runs: OptArgsResolverFn<Array<ResolversTypes['TaskRun']>, ParentType, ContextType>;
  status: OptArgsResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  title: OptArgsResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  updatedAt: OptArgsResolverFn<ResolversTypes['DateTime'], ParentType, ContextType>;
  useKnowledge: OptArgsResolverFn<ResolversTypes['Boolean'], ParentType, ContextType>;
  workflow: OptArgsResolverFn<Maybe<ResolversTypes['TaskWorkflow']>, ParentType, ContextType>;
  worktreePath: OptArgsResolverFn<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
  worktreeStatus: OptArgsResolverFn<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
};

export type TaskRelationResolvers<ContextType = CedarGraphQLContext, ParentType extends ResolversParentTypes['Task'] = ResolversParentTypes['Task']> = {
  acceptance?: RequiredResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  agentSlug?: RequiredResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  archivedAt?: RequiredResolverFn<Maybe<ResolversTypes['DateTime']>, ParentType, ContextType>;
  artifacts?: RequiredResolverFn<Array<ResolversTypes['TaskArtifact']>, ParentType, ContextType>;
  baseBranch?: RequiredResolverFn<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
  baseCommit?: RequiredResolverFn<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
  blocker?: RequiredResolverFn<Maybe<ResolversTypes['TaskEnvironmentBlock']>, ParentType, ContextType>;
  branchName?: RequiredResolverFn<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
  brief?: RequiredResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  completedAt?: RequiredResolverFn<Maybe<ResolversTypes['DateTime']>, ParentType, ContextType>;
  confirmation?: RequiredResolverFn<Maybe<ResolversTypes['TaskConfirmation']>, ParentType, ContextType>;
  createdAt?: RequiredResolverFn<ResolversTypes['DateTime'], ParentType, ContextType>;
  dueAt?: RequiredResolverFn<Maybe<ResolversTypes['DateTime']>, ParentType, ContextType>;
  id?: RequiredResolverFn<ResolversTypes['ID'], ParentType, ContextType>;
  isolationMode?: RequiredResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  mergedAt?: RequiredResolverFn<Maybe<ResolversTypes['DateTime']>, ParentType, ContextType>;
  mergedCommit?: RequiredResolverFn<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
  mode?: RequiredResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  planNote?: RequiredResolverFn<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
  planPath?: RequiredResolverFn<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
  priority?: RequiredResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  projectId?: RequiredResolverFn<Maybe<ResolversTypes['ID']>, ParentType, ContextType>;
  projectName?: RequiredResolverFn<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
  readOnly?: RequiredResolverFn<ResolversTypes['Boolean'], ParentType, ContextType>;
  requiresConfirmation?: RequiredResolverFn<ResolversTypes['Boolean'], ParentType, ContextType>;
  reviewNote?: RequiredResolverFn<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
  reviewedAt?: RequiredResolverFn<Maybe<ResolversTypes['DateTime']>, ParentType, ContextType>;
  runs?: RequiredResolverFn<Array<ResolversTypes['TaskRun']>, ParentType, ContextType>;
  status?: RequiredResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  title?: RequiredResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  updatedAt?: RequiredResolverFn<ResolversTypes['DateTime'], ParentType, ContextType>;
  useKnowledge?: RequiredResolverFn<ResolversTypes['Boolean'], ParentType, ContextType>;
  workflow?: RequiredResolverFn<Maybe<ResolversTypes['TaskWorkflow']>, ParentType, ContextType>;
  worktreePath?: RequiredResolverFn<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
  worktreeStatus?: RequiredResolverFn<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
};

export type TaskArtifactResolvers<ContextType = CedarGraphQLContext, ParentType extends ResolversParentTypes['TaskArtifact'] = ResolversParentTypes['TaskArtifact']> = {
  availability: OptArgsResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  createdAt: OptArgsResolverFn<ResolversTypes['DateTime'], ParentType, ContextType>;
  id: OptArgsResolverFn<ResolversTypes['ID'], ParentType, ContextType>;
  kind: OptArgsResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  label: OptArgsResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  lastRunId: OptArgsResolverFn<Maybe<ResolversTypes['ID']>, ParentType, ContextType>;
  path: OptArgsResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  projectName: OptArgsResolverFn<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
  source: OptArgsResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  storageScope: OptArgsResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  taskId: OptArgsResolverFn<ResolversTypes['ID'], ParentType, ContextType>;
};

export type TaskArtifactRelationResolvers<ContextType = CedarGraphQLContext, ParentType extends ResolversParentTypes['TaskArtifact'] = ResolversParentTypes['TaskArtifact']> = {
  availability?: RequiredResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  createdAt?: RequiredResolverFn<ResolversTypes['DateTime'], ParentType, ContextType>;
  id?: RequiredResolverFn<ResolversTypes['ID'], ParentType, ContextType>;
  kind?: RequiredResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  label?: RequiredResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  lastRunId?: RequiredResolverFn<Maybe<ResolversTypes['ID']>, ParentType, ContextType>;
  path?: RequiredResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  projectName?: RequiredResolverFn<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
  source?: RequiredResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  storageScope?: RequiredResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  taskId?: RequiredResolverFn<ResolversTypes['ID'], ParentType, ContextType>;
};

export type TaskConfirmationResolvers<ContextType = CedarGraphQLContext, ParentType extends ResolversParentTypes['TaskConfirmation'] = ResolversParentTypes['TaskConfirmation']> = {
  prompt: OptArgsResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  runId: OptArgsResolverFn<ResolversTypes['ID'], ParentType, ContextType>;
};

export type TaskConfirmationRelationResolvers<ContextType = CedarGraphQLContext, ParentType extends ResolversParentTypes['TaskConfirmation'] = ResolversParentTypes['TaskConfirmation']> = {
  prompt?: RequiredResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  runId?: RequiredResolverFn<ResolversTypes['ID'], ParentType, ContextType>;
};

export type TaskEnvironmentResolvers<ContextType = CedarGraphQLContext, ParentType extends ResolversParentTypes['TaskEnvironment'] = ResolversParentTypes['TaskEnvironment']> = {
  checks: OptArgsResolverFn<Array<ResolversTypes['TaskEnvironmentCheck']>, ParentType, ContextType>;
  ready: OptArgsResolverFn<ResolversTypes['Boolean'], ParentType, ContextType>;
};

export type TaskEnvironmentRelationResolvers<ContextType = CedarGraphQLContext, ParentType extends ResolversParentTypes['TaskEnvironment'] = ResolversParentTypes['TaskEnvironment']> = {
  checks?: RequiredResolverFn<Array<ResolversTypes['TaskEnvironmentCheck']>, ParentType, ContextType>;
  ready?: RequiredResolverFn<ResolversTypes['Boolean'], ParentType, ContextType>;
};

export type TaskEnvironmentBlockResolvers<ContextType = CedarGraphQLContext, ParentType extends ResolversParentTypes['TaskEnvironmentBlock'] = ResolversParentTypes['TaskEnvironmentBlock']> = {
  prompt: OptArgsResolverFn<ResolversTypes['String'], ParentType, ContextType>;
};

export type TaskEnvironmentBlockRelationResolvers<ContextType = CedarGraphQLContext, ParentType extends ResolversParentTypes['TaskEnvironmentBlock'] = ResolversParentTypes['TaskEnvironmentBlock']> = {
  prompt?: RequiredResolverFn<ResolversTypes['String'], ParentType, ContextType>;
};

export type TaskEnvironmentCheckResolvers<ContextType = CedarGraphQLContext, ParentType extends ResolversParentTypes['TaskEnvironmentCheck'] = ResolversParentTypes['TaskEnvironmentCheck']> = {
  detail: OptArgsResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  key: OptArgsResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  label: OptArgsResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  remedy: OptArgsResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  status: OptArgsResolverFn<ResolversTypes['String'], ParentType, ContextType>;
};

export type TaskEnvironmentCheckRelationResolvers<ContextType = CedarGraphQLContext, ParentType extends ResolversParentTypes['TaskEnvironmentCheck'] = ResolversParentTypes['TaskEnvironmentCheck']> = {
  detail?: RequiredResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  key?: RequiredResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  label?: RequiredResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  remedy?: RequiredResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  status?: RequiredResolverFn<ResolversTypes['String'], ParentType, ContextType>;
};

export type TaskEventResolvers<ContextType = CedarGraphQLContext, ParentType extends ResolversParentTypes['TaskEvent'] = ResolversParentTypes['TaskEvent']> = {
  agent: OptArgsResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  cachedTokens: OptArgsResolverFn<Maybe<ResolversTypes['Int']>, ParentType, ContextType>;
  createdAt: OptArgsResolverFn<ResolversTypes['DateTime'], ParentType, ContextType>;
  eventType: OptArgsResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  evidence: OptArgsResolverFn<Maybe<ResolversTypes['JSON']>, ParentType, ContextType>;
  id: OptArgsResolverFn<ResolversTypes['ID'], ParentType, ContextType>;
  idempotencyKey: OptArgsResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  inputTokens: OptArgsResolverFn<Maybe<ResolversTypes['Int']>, ParentType, ContextType>;
  modelId: OptArgsResolverFn<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
  outputTokens: OptArgsResolverFn<Maybe<ResolversTypes['Int']>, ParentType, ContextType>;
  sequence: OptArgsResolverFn<ResolversTypes['Int'], ParentType, ContextType>;
  skills: OptArgsResolverFn<Array<ResolversTypes['String']>, ParentType, ContextType>;
  stage: OptArgsResolverFn<ResolversTypes['TaskRunStage'], ParentType, ContextType>;
  status: OptArgsResolverFn<Maybe<ResolversTypes['TaskRunStatus']>, ParentType, ContextType>;
  summary: OptArgsResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  taskRunId: OptArgsResolverFn<ResolversTypes['ID'], ParentType, ContextType>;
};

export type TaskEventRelationResolvers<ContextType = CedarGraphQLContext, ParentType extends ResolversParentTypes['TaskEvent'] = ResolversParentTypes['TaskEvent']> = {
  agent?: RequiredResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  cachedTokens?: RequiredResolverFn<Maybe<ResolversTypes['Int']>, ParentType, ContextType>;
  createdAt?: RequiredResolverFn<ResolversTypes['DateTime'], ParentType, ContextType>;
  eventType?: RequiredResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  evidence?: RequiredResolverFn<Maybe<ResolversTypes['JSON']>, ParentType, ContextType>;
  id?: RequiredResolverFn<ResolversTypes['ID'], ParentType, ContextType>;
  idempotencyKey?: RequiredResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  inputTokens?: RequiredResolverFn<Maybe<ResolversTypes['Int']>, ParentType, ContextType>;
  modelId?: RequiredResolverFn<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
  outputTokens?: RequiredResolverFn<Maybe<ResolversTypes['Int']>, ParentType, ContextType>;
  sequence?: RequiredResolverFn<ResolversTypes['Int'], ParentType, ContextType>;
  skills?: RequiredResolverFn<Array<ResolversTypes['String']>, ParentType, ContextType>;
  stage?: RequiredResolverFn<ResolversTypes['TaskRunStage'], ParentType, ContextType>;
  status?: RequiredResolverFn<Maybe<ResolversTypes['TaskRunStatus']>, ParentType, ContextType>;
  summary?: RequiredResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  taskRunId?: RequiredResolverFn<ResolversTypes['ID'], ParentType, ContextType>;
};

export type TaskImageResolvers<ContextType = CedarGraphQLContext, ParentType extends ResolversParentTypes['TaskImage'] = ResolversParentTypes['TaskImage']> = {
  bytes: OptArgsResolverFn<ResolversTypes['Int'], ParentType, ContextType>;
  createdAt: OptArgsResolverFn<ResolversTypes['DateTime'], ParentType, ContextType>;
  id: OptArgsResolverFn<ResolversTypes['ID'], ParentType, ContextType>;
  label: OptArgsResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  mime: OptArgsResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  path: OptArgsResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  url: OptArgsResolverFn<ResolversTypes['String'], ParentType, ContextType>;
};

export type TaskImageRelationResolvers<ContextType = CedarGraphQLContext, ParentType extends ResolversParentTypes['TaskImage'] = ResolversParentTypes['TaskImage']> = {
  bytes?: RequiredResolverFn<ResolversTypes['Int'], ParentType, ContextType>;
  createdAt?: RequiredResolverFn<ResolversTypes['DateTime'], ParentType, ContextType>;
  id?: RequiredResolverFn<ResolversTypes['ID'], ParentType, ContextType>;
  label?: RequiredResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  mime?: RequiredResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  path?: RequiredResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  url?: RequiredResolverFn<ResolversTypes['String'], ParentType, ContextType>;
};

export type TaskKnowledgeResolvers<ContextType = CedarGraphQLContext, ParentType extends ResolversParentTypes['TaskKnowledge'] = ResolversParentTypes['TaskKnowledge']> = {
  answerAvailable: OptArgsResolverFn<ResolversTypes['Boolean'], ParentType, ContextType>;
  elapsedMs: OptArgsResolverFn<Maybe<ResolversTypes['Int']>, ParentType, ContextType>;
  filteredOut: OptArgsResolverFn<ResolversTypes['Int'], ParentType, ContextType>;
  mode: OptArgsResolverFn<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
  sources: OptArgsResolverFn<Array<ResolversTypes['TaskKnowledgeSource']>, ParentType, ContextType>;
  status: OptArgsResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  unknownCitations: OptArgsResolverFn<Array<ResolversTypes['String']>, ParentType, ContextType>;
};

export type TaskKnowledgeRelationResolvers<ContextType = CedarGraphQLContext, ParentType extends ResolversParentTypes['TaskKnowledge'] = ResolversParentTypes['TaskKnowledge']> = {
  answerAvailable?: RequiredResolverFn<ResolversTypes['Boolean'], ParentType, ContextType>;
  elapsedMs?: RequiredResolverFn<Maybe<ResolversTypes['Int']>, ParentType, ContextType>;
  filteredOut?: RequiredResolverFn<ResolversTypes['Int'], ParentType, ContextType>;
  mode?: RequiredResolverFn<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
  sources?: RequiredResolverFn<Array<ResolversTypes['TaskKnowledgeSource']>, ParentType, ContextType>;
  status?: RequiredResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  unknownCitations?: RequiredResolverFn<Array<ResolversTypes['String']>, ParentType, ContextType>;
};

export type TaskKnowledgeSourceResolvers<ContextType = CedarGraphQLContext, ParentType extends ResolversParentTypes['TaskKnowledgeSource'] = ResolversParentTypes['TaskKnowledgeSource']> = {
  blockId: OptArgsResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  citation: OptArgsResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  citationStatus: OptArgsResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  content: OptArgsResolverFn<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
  contentHash: OptArgsResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  documentId: OptArgsResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  documentPath: OptArgsResolverFn<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
  retrievedAt: OptArgsResolverFn<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
  sourceUri: OptArgsResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  title: OptArgsResolverFn<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
};

export type TaskKnowledgeSourceRelationResolvers<ContextType = CedarGraphQLContext, ParentType extends ResolversParentTypes['TaskKnowledgeSource'] = ResolversParentTypes['TaskKnowledgeSource']> = {
  blockId?: RequiredResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  citation?: RequiredResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  citationStatus?: RequiredResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  content?: RequiredResolverFn<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
  contentHash?: RequiredResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  documentId?: RequiredResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  documentPath?: RequiredResolverFn<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
  retrievedAt?: RequiredResolverFn<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
  sourceUri?: RequiredResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  title?: RequiredResolverFn<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
};

export type TaskPrecheckResolvers<ContextType = CedarGraphQLContext, ParentType extends ResolversParentTypes['TaskPrecheck'] = ResolversParentTypes['TaskPrecheck']> = {
  environment: OptArgsResolverFn<ResolversTypes['TaskEnvironment'], ParentType, ContextType>;
  expectedPaths: OptArgsResolverFn<Array<ResolversTypes['String']>, ParentType, ContextType>;
  warnings: OptArgsResolverFn<Array<ResolversTypes['String']>, ParentType, ContextType>;
};

export type TaskPrecheckRelationResolvers<ContextType = CedarGraphQLContext, ParentType extends ResolversParentTypes['TaskPrecheck'] = ResolversParentTypes['TaskPrecheck']> = {
  environment?: RequiredResolverFn<ResolversTypes['TaskEnvironment'], ParentType, ContextType>;
  expectedPaths?: RequiredResolverFn<Array<ResolversTypes['String']>, ParentType, ContextType>;
  warnings?: RequiredResolverFn<Array<ResolversTypes['String']>, ParentType, ContextType>;
};

export type TaskPulseResolvers<ContextType = CedarGraphQLContext, ParentType extends ResolversParentTypes['TaskPulse'] = ResolversParentTypes['TaskPulse']> = {
  awaitingReview: OptArgsResolverFn<ResolversTypes['Int'], ParentType, ContextType>;
  completedToday: OptArgsResolverFn<ResolversTypes['Int'], ParentType, ContextType>;
  failedToday: OptArgsResolverFn<ResolversTypes['Int'], ParentType, ContextType>;
  queued: OptArgsResolverFn<ResolversTypes['Int'], ParentType, ContextType>;
  running: OptArgsResolverFn<ResolversTypes['Int'], ParentType, ContextType>;
};

export type TaskPulseRelationResolvers<ContextType = CedarGraphQLContext, ParentType extends ResolversParentTypes['TaskPulse'] = ResolversParentTypes['TaskPulse']> = {
  awaitingReview?: RequiredResolverFn<ResolversTypes['Int'], ParentType, ContextType>;
  completedToday?: RequiredResolverFn<ResolversTypes['Int'], ParentType, ContextType>;
  failedToday?: RequiredResolverFn<ResolversTypes['Int'], ParentType, ContextType>;
  queued?: RequiredResolverFn<ResolversTypes['Int'], ParentType, ContextType>;
  running?: RequiredResolverFn<ResolversTypes['Int'], ParentType, ContextType>;
};

export type TaskRunResolvers<ContextType = CedarGraphQLContext, ParentType extends ResolversParentTypes['TaskRun'] = ResolversParentTypes['TaskRun']> = {
  cachedTokens: OptArgsResolverFn<Maybe<ResolversTypes['Int']>, ParentType, ContextType>;
  completedAt: OptArgsResolverFn<Maybe<ResolversTypes['DateTime']>, ParentType, ContextType>;
  continuationStatus: OptArgsResolverFn<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
  currentStage: OptArgsResolverFn<ResolversTypes['TaskRunStage'], ParentType, ContextType>;
  dirtyAtDispatch: OptArgsResolverFn<ResolversTypes['Boolean'], ParentType, ContextType>;
  events: OptArgsResolverFn<Array<ResolversTypes['TaskEvent']>, ParentType, ContextType>;
  externalReference: OptArgsResolverFn<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
  id: OptArgsResolverFn<ResolversTypes['ID'], ParentType, ContextType>;
  inputTokens: OptArgsResolverFn<Maybe<ResolversTypes['Int']>, ParentType, ContextType>;
  logPath: OptArgsResolverFn<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
  mode: OptArgsResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  outputTokens: OptArgsResolverFn<Maybe<ResolversTypes['Int']>, ParentType, ContextType>;
  platform: OptArgsResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  primaryAgent: OptArgsResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  projectKey: OptArgsResolverFn<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
  projectName: OptArgsResolverFn<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
  startedAt: OptArgsResolverFn<ResolversTypes['DateTime'], ParentType, ContextType>;
  status: OptArgsResolverFn<ResolversTypes['TaskRunStatus'], ParentType, ContextType>;
  summary: OptArgsResolverFn<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
  task: OptArgsResolverFn<Maybe<ResolversTypes['Task']>, ParentType, ContextType>;
  taskId: OptArgsResolverFn<Maybe<ResolversTypes['ID']>, ParentType, ContextType>;
  threadTotalTokens: OptArgsResolverFn<Maybe<ResolversTypes['Int']>, ParentType, ContextType>;
  threadTurnCount: OptArgsResolverFn<Maybe<ResolversTypes['Int']>, ParentType, ContextType>;
  title: OptArgsResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  updatedAt: OptArgsResolverFn<ResolversTypes['DateTime'], ParentType, ContextType>;
  version: OptArgsResolverFn<ResolversTypes['Int'], ParentType, ContextType>;
};

export type TaskRunRelationResolvers<ContextType = CedarGraphQLContext, ParentType extends ResolversParentTypes['TaskRun'] = ResolversParentTypes['TaskRun']> = {
  cachedTokens?: RequiredResolverFn<Maybe<ResolversTypes['Int']>, ParentType, ContextType>;
  completedAt?: RequiredResolverFn<Maybe<ResolversTypes['DateTime']>, ParentType, ContextType>;
  continuationStatus?: RequiredResolverFn<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
  currentStage?: RequiredResolverFn<ResolversTypes['TaskRunStage'], ParentType, ContextType>;
  dirtyAtDispatch?: RequiredResolverFn<ResolversTypes['Boolean'], ParentType, ContextType>;
  events?: RequiredResolverFn<Array<ResolversTypes['TaskEvent']>, ParentType, ContextType>;
  externalReference?: RequiredResolverFn<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
  id?: RequiredResolverFn<ResolversTypes['ID'], ParentType, ContextType>;
  inputTokens?: RequiredResolverFn<Maybe<ResolversTypes['Int']>, ParentType, ContextType>;
  logPath?: RequiredResolverFn<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
  mode?: RequiredResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  outputTokens?: RequiredResolverFn<Maybe<ResolversTypes['Int']>, ParentType, ContextType>;
  platform?: RequiredResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  primaryAgent?: RequiredResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  projectKey?: RequiredResolverFn<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
  projectName?: RequiredResolverFn<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
  startedAt?: RequiredResolverFn<ResolversTypes['DateTime'], ParentType, ContextType>;
  status?: RequiredResolverFn<ResolversTypes['TaskRunStatus'], ParentType, ContextType>;
  summary?: RequiredResolverFn<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
  task?: RequiredResolverFn<Maybe<ResolversTypes['Task']>, ParentType, ContextType>;
  taskId?: RequiredResolverFn<Maybe<ResolversTypes['ID']>, ParentType, ContextType>;
  threadTotalTokens?: RequiredResolverFn<Maybe<ResolversTypes['Int']>, ParentType, ContextType>;
  threadTurnCount?: RequiredResolverFn<Maybe<ResolversTypes['Int']>, ParentType, ContextType>;
  title?: RequiredResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  updatedAt?: RequiredResolverFn<ResolversTypes['DateTime'], ParentType, ContextType>;
  version?: RequiredResolverFn<ResolversTypes['Int'], ParentType, ContextType>;
};

export type TaskRunConnectionResolvers<ContextType = CedarGraphQLContext, ParentType extends ResolversParentTypes['TaskRunConnection'] = ResolversParentTypes['TaskRunConnection']> = {
  edges: OptArgsResolverFn<Array<ResolversTypes['TaskRunEdge']>, ParentType, ContextType>;
  pageInfo: OptArgsResolverFn<ResolversTypes['TaskRunPageInfo'], ParentType, ContextType>;
  platformCounts: OptArgsResolverFn<Array<ResolversTypes['TaskRunFacetCount']>, ParentType, ContextType>;
  projectCounts: OptArgsResolverFn<Array<ResolversTypes['TaskRunFacetCount']>, ParentType, ContextType>;
  statusCounts: OptArgsResolverFn<Array<ResolversTypes['TaskRunStatusCount']>, ParentType, ContextType>;
  totalCount: OptArgsResolverFn<ResolversTypes['Int'], ParentType, ContextType>;
};

export type TaskRunConnectionRelationResolvers<ContextType = CedarGraphQLContext, ParentType extends ResolversParentTypes['TaskRunConnection'] = ResolversParentTypes['TaskRunConnection']> = {
  edges?: RequiredResolverFn<Array<ResolversTypes['TaskRunEdge']>, ParentType, ContextType>;
  pageInfo?: RequiredResolverFn<ResolversTypes['TaskRunPageInfo'], ParentType, ContextType>;
  platformCounts?: RequiredResolverFn<Array<ResolversTypes['TaskRunFacetCount']>, ParentType, ContextType>;
  projectCounts?: RequiredResolverFn<Array<ResolversTypes['TaskRunFacetCount']>, ParentType, ContextType>;
  statusCounts?: RequiredResolverFn<Array<ResolversTypes['TaskRunStatusCount']>, ParentType, ContextType>;
  totalCount?: RequiredResolverFn<ResolversTypes['Int'], ParentType, ContextType>;
};

export type TaskRunEdgeResolvers<ContextType = CedarGraphQLContext, ParentType extends ResolversParentTypes['TaskRunEdge'] = ResolversParentTypes['TaskRunEdge']> = {
  cursor: OptArgsResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  node: OptArgsResolverFn<ResolversTypes['TaskRun'], ParentType, ContextType>;
};

export type TaskRunEdgeRelationResolvers<ContextType = CedarGraphQLContext, ParentType extends ResolversParentTypes['TaskRunEdge'] = ResolversParentTypes['TaskRunEdge']> = {
  cursor?: RequiredResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  node?: RequiredResolverFn<ResolversTypes['TaskRun'], ParentType, ContextType>;
};

export type TaskRunFacetCountResolvers<ContextType = CedarGraphQLContext, ParentType extends ResolversParentTypes['TaskRunFacetCount'] = ResolversParentTypes['TaskRunFacetCount']> = {
  count: OptArgsResolverFn<ResolversTypes['Int'], ParentType, ContextType>;
  key: OptArgsResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  label: OptArgsResolverFn<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
  runningCount: OptArgsResolverFn<ResolversTypes['Int'], ParentType, ContextType>;
};

export type TaskRunFacetCountRelationResolvers<ContextType = CedarGraphQLContext, ParentType extends ResolversParentTypes['TaskRunFacetCount'] = ResolversParentTypes['TaskRunFacetCount']> = {
  count?: RequiredResolverFn<ResolversTypes['Int'], ParentType, ContextType>;
  key?: RequiredResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  label?: RequiredResolverFn<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
  runningCount?: RequiredResolverFn<ResolversTypes['Int'], ParentType, ContextType>;
};

export type TaskRunMessageResolvers<ContextType = CedarGraphQLContext, ParentType extends ResolversParentTypes['TaskRunMessage'] = ResolversParentTypes['TaskRunMessage']> = {
  content: OptArgsResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  createdAt: OptArgsResolverFn<ResolversTypes['DateTime'], ParentType, ContextType>;
  role: OptArgsResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  step: OptArgsResolverFn<Maybe<ResolversTypes['Int']>, ParentType, ContextType>;
};

export type TaskRunMessageRelationResolvers<ContextType = CedarGraphQLContext, ParentType extends ResolversParentTypes['TaskRunMessage'] = ResolversParentTypes['TaskRunMessage']> = {
  content?: RequiredResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  createdAt?: RequiredResolverFn<ResolversTypes['DateTime'], ParentType, ContextType>;
  role?: RequiredResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  step?: RequiredResolverFn<Maybe<ResolversTypes['Int']>, ParentType, ContextType>;
};

export type TaskRunPageInfoResolvers<ContextType = CedarGraphQLContext, ParentType extends ResolversParentTypes['TaskRunPageInfo'] = ResolversParentTypes['TaskRunPageInfo']> = {
  endCursor: OptArgsResolverFn<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
  hasNextPage: OptArgsResolverFn<ResolversTypes['Boolean'], ParentType, ContextType>;
};

export type TaskRunPageInfoRelationResolvers<ContextType = CedarGraphQLContext, ParentType extends ResolversParentTypes['TaskRunPageInfo'] = ResolversParentTypes['TaskRunPageInfo']> = {
  endCursor?: RequiredResolverFn<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
  hasNextPage?: RequiredResolverFn<ResolversTypes['Boolean'], ParentType, ContextType>;
};

export type TaskRunStatusCountResolvers<ContextType = CedarGraphQLContext, ParentType extends ResolversParentTypes['TaskRunStatusCount'] = ResolversParentTypes['TaskRunStatusCount']> = {
  count: OptArgsResolverFn<ResolversTypes['Int'], ParentType, ContextType>;
  status: OptArgsResolverFn<ResolversTypes['TaskRunStatus'], ParentType, ContextType>;
};

export type TaskRunStatusCountRelationResolvers<ContextType = CedarGraphQLContext, ParentType extends ResolversParentTypes['TaskRunStatusCount'] = ResolversParentTypes['TaskRunStatusCount']> = {
  count?: RequiredResolverFn<ResolversTypes['Int'], ParentType, ContextType>;
  status?: RequiredResolverFn<ResolversTypes['TaskRunStatus'], ParentType, ContextType>;
};

export type TaskRunToolResolvers<ContextType = CedarGraphQLContext, ParentType extends ResolversParentTypes['TaskRunTool'] = ResolversParentTypes['TaskRunTool']> = {
  createdAt: OptArgsResolverFn<ResolversTypes['DateTime'], ParentType, ContextType>;
  detail: OptArgsResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  name: OptArgsResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  redacted: OptArgsResolverFn<ResolversTypes['Boolean'], ParentType, ContextType>;
  result: OptArgsResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  resultTruncated: OptArgsResolverFn<ResolversTypes['Boolean'], ParentType, ContextType>;
  step: OptArgsResolverFn<Maybe<ResolversTypes['Int']>, ParentType, ContextType>;
};

export type TaskRunToolRelationResolvers<ContextType = CedarGraphQLContext, ParentType extends ResolversParentTypes['TaskRunTool'] = ResolversParentTypes['TaskRunTool']> = {
  createdAt?: RequiredResolverFn<ResolversTypes['DateTime'], ParentType, ContextType>;
  detail?: RequiredResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  name?: RequiredResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  redacted?: RequiredResolverFn<ResolversTypes['Boolean'], ParentType, ContextType>;
  result?: RequiredResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  resultTruncated?: RequiredResolverFn<ResolversTypes['Boolean'], ParentType, ContextType>;
  step?: RequiredResolverFn<Maybe<ResolversTypes['Int']>, ParentType, ContextType>;
};

export type TaskRunTraceResolvers<ContextType = CedarGraphQLContext, ParentType extends ResolversParentTypes['TaskRunTrace'] = ResolversParentTypes['TaskRunTrace']> = {
  messages: OptArgsResolverFn<Array<ResolversTypes['TaskRunMessage']>, ParentType, ContextType>;
  source: OptArgsResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  tools: OptArgsResolverFn<Array<ResolversTypes['TaskRunTool']>, ParentType, ContextType>;
  truncated: OptArgsResolverFn<ResolversTypes['Boolean'], ParentType, ContextType>;
  turn: OptArgsResolverFn<Maybe<ResolversTypes['Int']>, ParentType, ContextType>;
};

export type TaskRunTraceRelationResolvers<ContextType = CedarGraphQLContext, ParentType extends ResolversParentTypes['TaskRunTrace'] = ResolversParentTypes['TaskRunTrace']> = {
  messages?: RequiredResolverFn<Array<ResolversTypes['TaskRunMessage']>, ParentType, ContextType>;
  source?: RequiredResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  tools?: RequiredResolverFn<Array<ResolversTypes['TaskRunTool']>, ParentType, ContextType>;
  truncated?: RequiredResolverFn<ResolversTypes['Boolean'], ParentType, ContextType>;
  turn?: RequiredResolverFn<Maybe<ResolversTypes['Int']>, ParentType, ContextType>;
};

export type TaskTemplateResolvers<ContextType = CedarGraphQLContext, ParentType extends ResolversParentTypes['TaskTemplate'] = ResolversParentTypes['TaskTemplate']> = {
  acceptance: OptArgsResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  agentSlug: OptArgsResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  brief: OptArgsResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  createdAt: OptArgsResolverFn<ResolversTypes['DateTime'], ParentType, ContextType>;
  id: OptArgsResolverFn<ResolversTypes['ID'], ParentType, ContextType>;
  name: OptArgsResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  priority: OptArgsResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  readOnly: OptArgsResolverFn<ResolversTypes['Boolean'], ParentType, ContextType>;
  title: OptArgsResolverFn<ResolversTypes['String'], ParentType, ContextType>;
};

export type TaskTemplateRelationResolvers<ContextType = CedarGraphQLContext, ParentType extends ResolversParentTypes['TaskTemplate'] = ResolversParentTypes['TaskTemplate']> = {
  acceptance?: RequiredResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  agentSlug?: RequiredResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  brief?: RequiredResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  createdAt?: RequiredResolverFn<ResolversTypes['DateTime'], ParentType, ContextType>;
  id?: RequiredResolverFn<ResolversTypes['ID'], ParentType, ContextType>;
  name?: RequiredResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  priority?: RequiredResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  readOnly?: RequiredResolverFn<ResolversTypes['Boolean'], ParentType, ContextType>;
  title?: RequiredResolverFn<ResolversTypes['String'], ParentType, ContextType>;
};

export type TaskTickerHealthResolvers<ContextType = CedarGraphQLContext, ParentType extends ResolversParentTypes['TaskTickerHealth'] = ResolversParentTypes['TaskTickerHealth']> = {
  errorCount: OptArgsResolverFn<ResolversTypes['Int'], ParentType, ContextType>;
  lastError: OptArgsResolverFn<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
  lastRunAt: OptArgsResolverFn<Maybe<ResolversTypes['DateTime']>, ParentType, ContextType>;
  lastSuccessAt: OptArgsResolverFn<Maybe<ResolversTypes['DateTime']>, ParentType, ContextType>;
  runCount: OptArgsResolverFn<ResolversTypes['Int'], ParentType, ContextType>;
  startedAt: OptArgsResolverFn<Maybe<ResolversTypes['DateTime']>, ParentType, ContextType>;
  status: OptArgsResolverFn<ResolversTypes['String'], ParentType, ContextType>;
};

export type TaskTickerHealthRelationResolvers<ContextType = CedarGraphQLContext, ParentType extends ResolversParentTypes['TaskTickerHealth'] = ResolversParentTypes['TaskTickerHealth']> = {
  errorCount?: RequiredResolverFn<ResolversTypes['Int'], ParentType, ContextType>;
  lastError?: RequiredResolverFn<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
  lastRunAt?: RequiredResolverFn<Maybe<ResolversTypes['DateTime']>, ParentType, ContextType>;
  lastSuccessAt?: RequiredResolverFn<Maybe<ResolversTypes['DateTime']>, ParentType, ContextType>;
  runCount?: RequiredResolverFn<ResolversTypes['Int'], ParentType, ContextType>;
  startedAt?: RequiredResolverFn<Maybe<ResolversTypes['DateTime']>, ParentType, ContextType>;
  status?: RequiredResolverFn<ResolversTypes['String'], ParentType, ContextType>;
};

export type TaskWorkflowResolvers<ContextType = CedarGraphQLContext, ParentType extends ResolversParentTypes['TaskWorkflow'] = ResolversParentTypes['TaskWorkflow']> = {
  currentStep: OptArgsResolverFn<ResolversTypes['Int'], ParentType, ContextType>;
  definition: OptArgsResolverFn<Maybe<ResolversTypes['JSON']>, ParentType, ContextType>;
  id: OptArgsResolverFn<ResolversTypes['ID'], ParentType, ContextType>;
  input: OptArgsResolverFn<ResolversTypes['JSON'], ParentType, ContextType>;
  note: OptArgsResolverFn<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
  publicationId: OptArgsResolverFn<Maybe<ResolversTypes['ID']>, ParentType, ContextType>;
  reworkCount: OptArgsResolverFn<ResolversTypes['Int'], ParentType, ContextType>;
  runId: OptArgsResolverFn<Maybe<ResolversTypes['ID']>, ParentType, ContextType>;
  status: OptArgsResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  steps: OptArgsResolverFn<Array<ResolversTypes['WorkflowStep']>, ParentType, ContextType>;
  taskId: OptArgsResolverFn<ResolversTypes['ID'], ParentType, ContextType>;
  templateKey: OptArgsResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  templateVersion: OptArgsResolverFn<ResolversTypes['Int'], ParentType, ContextType>;
  version: OptArgsResolverFn<ResolversTypes['Int'], ParentType, ContextType>;
};

export type TaskWorkflowRelationResolvers<ContextType = CedarGraphQLContext, ParentType extends ResolversParentTypes['TaskWorkflow'] = ResolversParentTypes['TaskWorkflow']> = {
  currentStep?: RequiredResolverFn<ResolversTypes['Int'], ParentType, ContextType>;
  definition?: RequiredResolverFn<Maybe<ResolversTypes['JSON']>, ParentType, ContextType>;
  id?: RequiredResolverFn<ResolversTypes['ID'], ParentType, ContextType>;
  input?: RequiredResolverFn<ResolversTypes['JSON'], ParentType, ContextType>;
  note?: RequiredResolverFn<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
  publicationId?: RequiredResolverFn<Maybe<ResolversTypes['ID']>, ParentType, ContextType>;
  reworkCount?: RequiredResolverFn<ResolversTypes['Int'], ParentType, ContextType>;
  runId?: RequiredResolverFn<Maybe<ResolversTypes['ID']>, ParentType, ContextType>;
  status?: RequiredResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  steps?: RequiredResolverFn<Array<ResolversTypes['WorkflowStep']>, ParentType, ContextType>;
  taskId?: RequiredResolverFn<ResolversTypes['ID'], ParentType, ContextType>;
  templateKey?: RequiredResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  templateVersion?: RequiredResolverFn<ResolversTypes['Int'], ParentType, ContextType>;
  version?: RequiredResolverFn<ResolversTypes['Int'], ParentType, ContextType>;
};

export type TaskWorktreeDiffResolvers<ContextType = CedarGraphQLContext, ParentType extends ResolversParentTypes['TaskWorktreeDiff'] = ResolversParentTypes['TaskWorktreeDiff']> = {
  baseBranch: OptArgsResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  baseCommit: OptArgsResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  branchName: OptArgsResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  files: OptArgsResolverFn<Array<ResolversTypes['TaskWorktreeDiffFile']>, ParentType, ContextType>;
  projectName: OptArgsResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  repoPath: OptArgsResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  taskId: OptArgsResolverFn<ResolversTypes['ID'], ParentType, ContextType>;
  totalAdded: OptArgsResolverFn<ResolversTypes['Int'], ParentType, ContextType>;
  totalFiles: OptArgsResolverFn<ResolversTypes['Int'], ParentType, ContextType>;
  totalRemoved: OptArgsResolverFn<ResolversTypes['Int'], ParentType, ContextType>;
  worktreePath: OptArgsResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  worktreeStatus: OptArgsResolverFn<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
};

export type TaskWorktreeDiffRelationResolvers<ContextType = CedarGraphQLContext, ParentType extends ResolversParentTypes['TaskWorktreeDiff'] = ResolversParentTypes['TaskWorktreeDiff']> = {
  baseBranch?: RequiredResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  baseCommit?: RequiredResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  branchName?: RequiredResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  files?: RequiredResolverFn<Array<ResolversTypes['TaskWorktreeDiffFile']>, ParentType, ContextType>;
  projectName?: RequiredResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  repoPath?: RequiredResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  taskId?: RequiredResolverFn<ResolversTypes['ID'], ParentType, ContextType>;
  totalAdded?: RequiredResolverFn<ResolversTypes['Int'], ParentType, ContextType>;
  totalFiles?: RequiredResolverFn<ResolversTypes['Int'], ParentType, ContextType>;
  totalRemoved?: RequiredResolverFn<ResolversTypes['Int'], ParentType, ContextType>;
  worktreePath?: RequiredResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  worktreeStatus?: RequiredResolverFn<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
};

export type TaskWorktreeDiffFileResolvers<ContextType = CedarGraphQLContext, ParentType extends ResolversParentTypes['TaskWorktreeDiffFile'] = ResolversParentTypes['TaskWorktreeDiffFile']> = {
  added: OptArgsResolverFn<ResolversTypes['Int'], ParentType, ContextType>;
  isBinary: OptArgsResolverFn<ResolversTypes['Boolean'], ParentType, ContextType>;
  patch: OptArgsResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  path: OptArgsResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  removed: OptArgsResolverFn<ResolversTypes['Int'], ParentType, ContextType>;
  status: OptArgsResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  truncated: OptArgsResolverFn<ResolversTypes['Boolean'], ParentType, ContextType>;
};

export type TaskWorktreeDiffFileRelationResolvers<ContextType = CedarGraphQLContext, ParentType extends ResolversParentTypes['TaskWorktreeDiffFile'] = ResolversParentTypes['TaskWorktreeDiffFile']> = {
  added?: RequiredResolverFn<ResolversTypes['Int'], ParentType, ContextType>;
  isBinary?: RequiredResolverFn<ResolversTypes['Boolean'], ParentType, ContextType>;
  patch?: RequiredResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  path?: RequiredResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  removed?: RequiredResolverFn<ResolversTypes['Int'], ParentType, ContextType>;
  status?: RequiredResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  truncated?: RequiredResolverFn<ResolversTypes['Boolean'], ParentType, ContextType>;
};

export type TeamDeliveryStatResolvers<ContextType = CedarGraphQLContext, ParentType extends ResolversParentTypes['TeamDeliveryStat'] = ResolversParentTypes['TeamDeliveryStat']> = {
  added: OptArgsResolverFn<ResolversTypes['Int'], ParentType, ContextType>;
  byDirectory: OptArgsResolverFn<Array<ResolversTypes['DeliveryDirectoryStat']>, ParentType, ContextType>;
  byProject: OptArgsResolverFn<Array<ResolversTypes['DeliveryProjectStat']>, ParentType, ContextType>;
  coveredRuns: OptArgsResolverFn<ResolversTypes['Int'], ParentType, ContextType>;
  files: OptArgsResolverFn<ResolversTypes['Int'], ParentType, ContextType>;
  removed: OptArgsResolverFn<ResolversTypes['Int'], ParentType, ContextType>;
  totalRuns: OptArgsResolverFn<ResolversTypes['Int'], ParentType, ContextType>;
  uncategorized: OptArgsResolverFn<ResolversTypes['DeliveryStat'], ParentType, ContextType>;
};

export type TeamDeliveryStatRelationResolvers<ContextType = CedarGraphQLContext, ParentType extends ResolversParentTypes['TeamDeliveryStat'] = ResolversParentTypes['TeamDeliveryStat']> = {
  added?: RequiredResolverFn<ResolversTypes['Int'], ParentType, ContextType>;
  byDirectory?: RequiredResolverFn<Array<ResolversTypes['DeliveryDirectoryStat']>, ParentType, ContextType>;
  byProject?: RequiredResolverFn<Array<ResolversTypes['DeliveryProjectStat']>, ParentType, ContextType>;
  coveredRuns?: RequiredResolverFn<ResolversTypes['Int'], ParentType, ContextType>;
  files?: RequiredResolverFn<ResolversTypes['Int'], ParentType, ContextType>;
  removed?: RequiredResolverFn<ResolversTypes['Int'], ParentType, ContextType>;
  totalRuns?: RequiredResolverFn<ResolversTypes['Int'], ParentType, ContextType>;
  uncategorized?: RequiredResolverFn<ResolversTypes['DeliveryStat'], ParentType, ContextType>;
};

export type TeamRuntimeOverviewResolvers<ContextType = CedarGraphQLContext, ParentType extends ResolversParentTypes['TeamRuntimeOverview'] = ResolversParentTypes['TeamRuntimeOverview']> = {
  activeTasks: OptArgsResolverFn<Array<ResolversTypes['ActiveTaskRun']>, ParentType, ContextType>;
  agents: OptArgsResolverFn<Array<ResolversTypes['AgentRuntimeMetric']>, ParentType, ContextType>;
  cachedTokenCoverage: OptArgsResolverFn<ResolversTypes['RuntimeMetricCoverage'], ParentType, ContextType>;
  cachedTokens: OptArgsResolverFn<ResolversTypes['Float'], ParentType, ContextType>;
  inputTokenCoverage: OptArgsResolverFn<ResolversTypes['RuntimeMetricCoverage'], ParentType, ContextType>;
  inputTokens: OptArgsResolverFn<ResolversTypes['Float'], ParentType, ContextType>;
  outputTokenCoverage: OptArgsResolverFn<ResolversTypes['RuntimeMetricCoverage'], ParentType, ContextType>;
  outputTokens: OptArgsResolverFn<ResolversTypes['Float'], ParentType, ContextType>;
  queuedCount: OptArgsResolverFn<ResolversTypes['Int'], ParentType, ContextType>;
  runningCount: OptArgsResolverFn<ResolversTypes['Int'], ParentType, ContextType>;
  totalTaskCount: OptArgsResolverFn<ResolversTypes['Int'], ParentType, ContextType>;
  totalTokenCoverage: OptArgsResolverFn<ResolversTypes['RuntimeMetricCoverage'], ParentType, ContextType>;
  totalTokens: OptArgsResolverFn<ResolversTypes['Float'], ParentType, ContextType>;
  totalWorkCount: OptArgsResolverFn<ResolversTypes['Int'], ParentType, ContextType>;
  trackedWorkCount: OptArgsResolverFn<ResolversTypes['Int'], ParentType, ContextType>;
  waitingCount: OptArgsResolverFn<ResolversTypes['Int'], ParentType, ContextType>;
};

export type TeamRuntimeOverviewRelationResolvers<ContextType = CedarGraphQLContext, ParentType extends ResolversParentTypes['TeamRuntimeOverview'] = ResolversParentTypes['TeamRuntimeOverview']> = {
  activeTasks?: RequiredResolverFn<Array<ResolversTypes['ActiveTaskRun']>, ParentType, ContextType>;
  agents?: RequiredResolverFn<Array<ResolversTypes['AgentRuntimeMetric']>, ParentType, ContextType>;
  cachedTokenCoverage?: RequiredResolverFn<ResolversTypes['RuntimeMetricCoverage'], ParentType, ContextType>;
  cachedTokens?: RequiredResolverFn<ResolversTypes['Float'], ParentType, ContextType>;
  inputTokenCoverage?: RequiredResolverFn<ResolversTypes['RuntimeMetricCoverage'], ParentType, ContextType>;
  inputTokens?: RequiredResolverFn<ResolversTypes['Float'], ParentType, ContextType>;
  outputTokenCoverage?: RequiredResolverFn<ResolversTypes['RuntimeMetricCoverage'], ParentType, ContextType>;
  outputTokens?: RequiredResolverFn<ResolversTypes['Float'], ParentType, ContextType>;
  queuedCount?: RequiredResolverFn<ResolversTypes['Int'], ParentType, ContextType>;
  runningCount?: RequiredResolverFn<ResolversTypes['Int'], ParentType, ContextType>;
  totalTaskCount?: RequiredResolverFn<ResolversTypes['Int'], ParentType, ContextType>;
  totalTokenCoverage?: RequiredResolverFn<ResolversTypes['RuntimeMetricCoverage'], ParentType, ContextType>;
  totalTokens?: RequiredResolverFn<ResolversTypes['Float'], ParentType, ContextType>;
  totalWorkCount?: RequiredResolverFn<ResolversTypes['Int'], ParentType, ContextType>;
  trackedWorkCount?: RequiredResolverFn<ResolversTypes['Int'], ParentType, ContextType>;
  waitingCount?: RequiredResolverFn<ResolversTypes['Int'], ParentType, ContextType>;
};

export type TeamWeeklyReportResolvers<ContextType = CedarGraphQLContext, ParentType extends ResolversParentTypes['TeamWeeklyReport'] = ResolversParentTypes['TeamWeeklyReport']> = {
  byPlatform: OptArgsResolverFn<Array<ResolversTypes['WeeklyBreakdownStat']>, ParentType, ContextType>;
  byProject: OptArgsResolverFn<Array<ResolversTypes['WeeklyBreakdownStat']>, ParentType, ContextType>;
  cachedTokens: OptArgsResolverFn<ResolversTypes['Float'], ParentType, ContextType>;
  cancelledTasks: OptArgsResolverFn<ResolversTypes['Int'], ParentType, ContextType>;
  completed: OptArgsResolverFn<Array<ResolversTypes['WeeklyTaskItem']>, ParentType, ContextType>;
  completedTasks: OptArgsResolverFn<ResolversTypes['Int'], ParentType, ContextType>;
  contributions: OptArgsResolverFn<Array<ResolversTypes['WeeklyAgentContribution']>, ParentType, ContextType>;
  dailyTrend: OptArgsResolverFn<Array<ResolversTypes['WeeklyDailyTrend']>, ParentType, ContextType>;
  delivery: OptArgsResolverFn<ResolversTypes['TeamDeliveryStat'], ParentType, ContextType>;
  failedTasks: OptArgsResolverFn<ResolversTypes['Int'], ParentType, ContextType>;
  failures: OptArgsResolverFn<Array<ResolversTypes['WeeklyTaskItem']>, ParentType, ContextType>;
  from: OptArgsResolverFn<ResolversTypes['DateTime'], ParentType, ContextType>;
  generatedAt: OptArgsResolverFn<ResolversTypes['DateTime'], ParentType, ContextType>;
  headline: OptArgsResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  inputTokens: OptArgsResolverFn<ResolversTypes['Float'], ParentType, ContextType>;
  outputTokens: OptArgsResolverFn<ResolversTypes['Float'], ParentType, ContextType>;
  pending: OptArgsResolverFn<Array<ResolversTypes['WeeklyTaskItem']>, ParentType, ContextType>;
  pendingTasks: OptArgsResolverFn<ResolversTypes['Int'], ParentType, ContextType>;
  to: OptArgsResolverFn<ResolversTypes['DateTime'], ParentType, ContextType>;
  totalTasks: OptArgsResolverFn<ResolversTypes['Int'], ParentType, ContextType>;
  totalTokenCoverage: OptArgsResolverFn<ResolversTypes['RuntimeMetricCoverage'], ParentType, ContextType>;
  totalTokens: OptArgsResolverFn<ResolversTypes['Float'], ParentType, ContextType>;
};

export type TeamWeeklyReportRelationResolvers<ContextType = CedarGraphQLContext, ParentType extends ResolversParentTypes['TeamWeeklyReport'] = ResolversParentTypes['TeamWeeklyReport']> = {
  byPlatform?: RequiredResolverFn<Array<ResolversTypes['WeeklyBreakdownStat']>, ParentType, ContextType>;
  byProject?: RequiredResolverFn<Array<ResolversTypes['WeeklyBreakdownStat']>, ParentType, ContextType>;
  cachedTokens?: RequiredResolverFn<ResolversTypes['Float'], ParentType, ContextType>;
  cancelledTasks?: RequiredResolverFn<ResolversTypes['Int'], ParentType, ContextType>;
  completed?: RequiredResolverFn<Array<ResolversTypes['WeeklyTaskItem']>, ParentType, ContextType>;
  completedTasks?: RequiredResolverFn<ResolversTypes['Int'], ParentType, ContextType>;
  contributions?: RequiredResolverFn<Array<ResolversTypes['WeeklyAgentContribution']>, ParentType, ContextType>;
  dailyTrend?: RequiredResolverFn<Array<ResolversTypes['WeeklyDailyTrend']>, ParentType, ContextType>;
  delivery?: RequiredResolverFn<ResolversTypes['TeamDeliveryStat'], ParentType, ContextType>;
  failedTasks?: RequiredResolverFn<ResolversTypes['Int'], ParentType, ContextType>;
  failures?: RequiredResolverFn<Array<ResolversTypes['WeeklyTaskItem']>, ParentType, ContextType>;
  from?: RequiredResolverFn<ResolversTypes['DateTime'], ParentType, ContextType>;
  generatedAt?: RequiredResolverFn<ResolversTypes['DateTime'], ParentType, ContextType>;
  headline?: RequiredResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  inputTokens?: RequiredResolverFn<ResolversTypes['Float'], ParentType, ContextType>;
  outputTokens?: RequiredResolverFn<ResolversTypes['Float'], ParentType, ContextType>;
  pending?: RequiredResolverFn<Array<ResolversTypes['WeeklyTaskItem']>, ParentType, ContextType>;
  pendingTasks?: RequiredResolverFn<ResolversTypes['Int'], ParentType, ContextType>;
  to?: RequiredResolverFn<ResolversTypes['DateTime'], ParentType, ContextType>;
  totalTasks?: RequiredResolverFn<ResolversTypes['Int'], ParentType, ContextType>;
  totalTokenCoverage?: RequiredResolverFn<ResolversTypes['RuntimeMetricCoverage'], ParentType, ContextType>;
  totalTokens?: RequiredResolverFn<ResolversTypes['Float'], ParentType, ContextType>;
};

export type TestLocalMcpServerResultResolvers<ContextType = CedarGraphQLContext, ParentType extends ResolversParentTypes['TestLocalMcpServerResult'] = ResolversParentTypes['TestLocalMcpServerResult']> = {
  detail: OptArgsResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  latencyMs: OptArgsResolverFn<ResolversTypes['Int'], ParentType, ContextType>;
  ok: OptArgsResolverFn<ResolversTypes['Boolean'], ParentType, ContextType>;
  summary: OptArgsResolverFn<ResolversTypes['String'], ParentType, ContextType>;
};

export type TestLocalMcpServerResultRelationResolvers<ContextType = CedarGraphQLContext, ParentType extends ResolversParentTypes['TestLocalMcpServerResult'] = ResolversParentTypes['TestLocalMcpServerResult']> = {
  detail?: RequiredResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  latencyMs?: RequiredResolverFn<ResolversTypes['Int'], ParentType, ContextType>;
  ok?: RequiredResolverFn<ResolversTypes['Boolean'], ParentType, ContextType>;
  summary?: RequiredResolverFn<ResolversTypes['String'], ParentType, ContextType>;
};

export interface TimeScalarConfig extends GraphQLScalarTypeConfig<ResolversTypes['Time'], any> {
  name: 'Time';
}

export type UpdateInstalledSkillResultResolvers<ContextType = CedarGraphQLContext, ParentType extends ResolversParentTypes['UpdateInstalledSkillResult'] = ResolversParentTypes['UpdateInstalledSkillResult']> = {
  message: OptArgsResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  skill: OptArgsResolverFn<ResolversTypes['InstalledSkill'], ParentType, ContextType>;
};

export type UpdateInstalledSkillResultRelationResolvers<ContextType = CedarGraphQLContext, ParentType extends ResolversParentTypes['UpdateInstalledSkillResult'] = ResolversParentTypes['UpdateInstalledSkillResult']> = {
  message?: RequiredResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  skill?: RequiredResolverFn<ResolversTypes['InstalledSkill'], ParentType, ContextType>;
};

export type WeeklyAgentContributionResolvers<ContextType = CedarGraphQLContext, ParentType extends ResolversParentTypes['WeeklyAgentContribution'] = ResolversParentTypes['WeeklyAgentContribution']> = {
  agent: OptArgsResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  tokenCoverage: OptArgsResolverFn<ResolversTypes['RuntimeMetricCoverage'], ParentType, ContextType>;
  totalTokens: OptArgsResolverFn<ResolversTypes['Float'], ParentType, ContextType>;
  trackedWorkCount: OptArgsResolverFn<ResolversTypes['Int'], ParentType, ContextType>;
  workCount: OptArgsResolverFn<ResolversTypes['Int'], ParentType, ContextType>;
};

export type WeeklyAgentContributionRelationResolvers<ContextType = CedarGraphQLContext, ParentType extends ResolversParentTypes['WeeklyAgentContribution'] = ResolversParentTypes['WeeklyAgentContribution']> = {
  agent?: RequiredResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  tokenCoverage?: RequiredResolverFn<ResolversTypes['RuntimeMetricCoverage'], ParentType, ContextType>;
  totalTokens?: RequiredResolverFn<ResolversTypes['Float'], ParentType, ContextType>;
  trackedWorkCount?: RequiredResolverFn<ResolversTypes['Int'], ParentType, ContextType>;
  workCount?: RequiredResolverFn<ResolversTypes['Int'], ParentType, ContextType>;
};

export type WeeklyBreakdownStatResolvers<ContextType = CedarGraphQLContext, ParentType extends ResolversParentTypes['WeeklyBreakdownStat'] = ResolversParentTypes['WeeklyBreakdownStat']> = {
  avgTurnsPerThread: OptArgsResolverFn<ResolversTypes['Float'], ParentType, ContextType>;
  completedCount: OptArgsResolverFn<ResolversTypes['Int'], ParentType, ContextType>;
  failedCount: OptArgsResolverFn<ResolversTypes['Int'], ParentType, ContextType>;
  key: OptArgsResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  label: OptArgsResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  threadCount: OptArgsResolverFn<ResolversTypes['Int'], ParentType, ContextType>;
  totalTokens: OptArgsResolverFn<ResolversTypes['Float'], ParentType, ContextType>;
  turnCount: OptArgsResolverFn<ResolversTypes['Int'], ParentType, ContextType>;
};

export type WeeklyBreakdownStatRelationResolvers<ContextType = CedarGraphQLContext, ParentType extends ResolversParentTypes['WeeklyBreakdownStat'] = ResolversParentTypes['WeeklyBreakdownStat']> = {
  avgTurnsPerThread?: RequiredResolverFn<ResolversTypes['Float'], ParentType, ContextType>;
  completedCount?: RequiredResolverFn<ResolversTypes['Int'], ParentType, ContextType>;
  failedCount?: RequiredResolverFn<ResolversTypes['Int'], ParentType, ContextType>;
  key?: RequiredResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  label?: RequiredResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  threadCount?: RequiredResolverFn<ResolversTypes['Int'], ParentType, ContextType>;
  totalTokens?: RequiredResolverFn<ResolversTypes['Float'], ParentType, ContextType>;
  turnCount?: RequiredResolverFn<ResolversTypes['Int'], ParentType, ContextType>;
};

export type WeeklyDailyTrendResolvers<ContextType = CedarGraphQLContext, ParentType extends ResolversParentTypes['WeeklyDailyTrend'] = ResolversParentTypes['WeeklyDailyTrend']> = {
  date: OptArgsResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  threadCount: OptArgsResolverFn<ResolversTypes['Int'], ParentType, ContextType>;
  totalTokens: OptArgsResolverFn<ResolversTypes['Float'], ParentType, ContextType>;
  turnCount: OptArgsResolverFn<ResolversTypes['Int'], ParentType, ContextType>;
};

export type WeeklyDailyTrendRelationResolvers<ContextType = CedarGraphQLContext, ParentType extends ResolversParentTypes['WeeklyDailyTrend'] = ResolversParentTypes['WeeklyDailyTrend']> = {
  date?: RequiredResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  threadCount?: RequiredResolverFn<ResolversTypes['Int'], ParentType, ContextType>;
  totalTokens?: RequiredResolverFn<ResolversTypes['Float'], ParentType, ContextType>;
  turnCount?: RequiredResolverFn<ResolversTypes['Int'], ParentType, ContextType>;
};

export type WeeklyTaskItemResolvers<ContextType = CedarGraphQLContext, ParentType extends ResolversParentTypes['WeeklyTaskItem'] = ResolversParentTypes['WeeklyTaskItem']> = {
  currentStage: OptArgsResolverFn<ResolversTypes['TaskRunStage'], ParentType, ContextType>;
  id: OptArgsResolverFn<ResolversTypes['ID'], ParentType, ContextType>;
  primaryAgent: OptArgsResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  status: OptArgsResolverFn<ResolversTypes['TaskRunStatus'], ParentType, ContextType>;
  summary: OptArgsResolverFn<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
  title: OptArgsResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  updatedAt: OptArgsResolverFn<ResolversTypes['DateTime'], ParentType, ContextType>;
};

export type WeeklyTaskItemRelationResolvers<ContextType = CedarGraphQLContext, ParentType extends ResolversParentTypes['WeeklyTaskItem'] = ResolversParentTypes['WeeklyTaskItem']> = {
  currentStage?: RequiredResolverFn<ResolversTypes['TaskRunStage'], ParentType, ContextType>;
  id?: RequiredResolverFn<ResolversTypes['ID'], ParentType, ContextType>;
  primaryAgent?: RequiredResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  status?: RequiredResolverFn<ResolversTypes['TaskRunStatus'], ParentType, ContextType>;
  summary?: RequiredResolverFn<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
  title?: RequiredResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  updatedAt?: RequiredResolverFn<ResolversTypes['DateTime'], ParentType, ContextType>;
};

export type WorkbenchCommandResultResolvers<ContextType = CedarGraphQLContext, ParentType extends ResolversParentTypes['WorkbenchCommandResult'] = ResolversParentTypes['WorkbenchCommandResult']> = {
  command: OptArgsResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  cwd: OptArgsResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  durationMs: OptArgsResolverFn<ResolversTypes['Int'], ParentType, ContextType>;
  exitCode: OptArgsResolverFn<Maybe<ResolversTypes['Int']>, ParentType, ContextType>;
  reason: OptArgsResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  riskLevel: OptArgsResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  status: OptArgsResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  stderr: OptArgsResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  stdout: OptArgsResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  truncated: OptArgsResolverFn<ResolversTypes['Boolean'], ParentType, ContextType>;
};

export type WorkbenchCommandResultRelationResolvers<ContextType = CedarGraphQLContext, ParentType extends ResolversParentTypes['WorkbenchCommandResult'] = ResolversParentTypes['WorkbenchCommandResult']> = {
  command?: RequiredResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  cwd?: RequiredResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  durationMs?: RequiredResolverFn<ResolversTypes['Int'], ParentType, ContextType>;
  exitCode?: RequiredResolverFn<Maybe<ResolversTypes['Int']>, ParentType, ContextType>;
  reason?: RequiredResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  riskLevel?: RequiredResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  status?: RequiredResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  stderr?: RequiredResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  stdout?: RequiredResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  truncated?: RequiredResolverFn<ResolversTypes['Boolean'], ParentType, ContextType>;
};

export type WorkbenchCommitResultResolvers<ContextType = CedarGraphQLContext, ParentType extends ResolversParentTypes['WorkbenchCommitResult'] = ResolversParentTypes['WorkbenchCommitResult']> = {
  hash: OptArgsResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  shortHash: OptArgsResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  summary: OptArgsResolverFn<ResolversTypes['String'], ParentType, ContextType>;
};

export type WorkbenchCommitResultRelationResolvers<ContextType = CedarGraphQLContext, ParentType extends ResolversParentTypes['WorkbenchCommitResult'] = ResolversParentTypes['WorkbenchCommitResult']> = {
  hash?: RequiredResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  shortHash?: RequiredResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  summary?: RequiredResolverFn<ResolversTypes['String'], ParentType, ContextType>;
};

export type WorkbenchDirectoryEntryResolvers<ContextType = CedarGraphQLContext, ParentType extends ResolversParentTypes['WorkbenchDirectoryEntry'] = ResolversParentTypes['WorkbenchDirectoryEntry']> = {
  gitStatus: OptArgsResolverFn<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
  kind: OptArgsResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  name: OptArgsResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  path: OptArgsResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  sensitive: OptArgsResolverFn<ResolversTypes['Boolean'], ParentType, ContextType>;
  size: OptArgsResolverFn<Maybe<ResolversTypes['Int']>, ParentType, ContextType>;
};

export type WorkbenchDirectoryEntryRelationResolvers<ContextType = CedarGraphQLContext, ParentType extends ResolversParentTypes['WorkbenchDirectoryEntry'] = ResolversParentTypes['WorkbenchDirectoryEntry']> = {
  gitStatus?: RequiredResolverFn<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
  kind?: RequiredResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  name?: RequiredResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  path?: RequiredResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  sensitive?: RequiredResolverFn<ResolversTypes['Boolean'], ParentType, ContextType>;
  size?: RequiredResolverFn<Maybe<ResolversTypes['Int']>, ParentType, ContextType>;
};

export type WorkbenchFileContentResolvers<ContextType = CedarGraphQLContext, ParentType extends ResolversParentTypes['WorkbenchFileContent'] = ResolversParentTypes['WorkbenchFileContent']> = {
  absolutePath: OptArgsResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  binary: OptArgsResolverFn<ResolversTypes['Boolean'], ParentType, ContextType>;
  content: OptArgsResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  language: OptArgsResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  lineCount: OptArgsResolverFn<ResolversTypes['Int'], ParentType, ContextType>;
  name: OptArgsResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  path: OptArgsResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  size: OptArgsResolverFn<ResolversTypes['Int'], ParentType, ContextType>;
  truncated: OptArgsResolverFn<ResolversTypes['Boolean'], ParentType, ContextType>;
};

export type WorkbenchFileContentRelationResolvers<ContextType = CedarGraphQLContext, ParentType extends ResolversParentTypes['WorkbenchFileContent'] = ResolversParentTypes['WorkbenchFileContent']> = {
  absolutePath?: RequiredResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  binary?: RequiredResolverFn<ResolversTypes['Boolean'], ParentType, ContextType>;
  content?: RequiredResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  language?: RequiredResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  lineCount?: RequiredResolverFn<ResolversTypes['Int'], ParentType, ContextType>;
  name?: RequiredResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  path?: RequiredResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  size?: RequiredResolverFn<ResolversTypes['Int'], ParentType, ContextType>;
  truncated?: RequiredResolverFn<ResolversTypes['Boolean'], ParentType, ContextType>;
};

export type WorkbenchGitCommitResolvers<ContextType = CedarGraphQLContext, ParentType extends ResolversParentTypes['WorkbenchGitCommit'] = ResolversParentTypes['WorkbenchGitCommit']> = {
  author: OptArgsResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  date: OptArgsResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  hash: OptArgsResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  shortHash: OptArgsResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  subject: OptArgsResolverFn<ResolversTypes['String'], ParentType, ContextType>;
};

export type WorkbenchGitCommitRelationResolvers<ContextType = CedarGraphQLContext, ParentType extends ResolversParentTypes['WorkbenchGitCommit'] = ResolversParentTypes['WorkbenchGitCommit']> = {
  author?: RequiredResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  date?: RequiredResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  hash?: RequiredResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  shortHash?: RequiredResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  subject?: RequiredResolverFn<ResolversTypes['String'], ParentType, ContextType>;
};

export type WorkbenchGitDiffResolvers<ContextType = CedarGraphQLContext, ParentType extends ResolversParentTypes['WorkbenchGitDiff'] = ResolversParentTypes['WorkbenchGitDiff']> = {
  added: OptArgsResolverFn<ResolversTypes['Int'], ParentType, ContextType>;
  diff: OptArgsResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  removed: OptArgsResolverFn<ResolversTypes['Int'], ParentType, ContextType>;
  title: OptArgsResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  truncated: OptArgsResolverFn<ResolversTypes['Boolean'], ParentType, ContextType>;
};

export type WorkbenchGitDiffRelationResolvers<ContextType = CedarGraphQLContext, ParentType extends ResolversParentTypes['WorkbenchGitDiff'] = ResolversParentTypes['WorkbenchGitDiff']> = {
  added?: RequiredResolverFn<ResolversTypes['Int'], ParentType, ContextType>;
  diff?: RequiredResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  removed?: RequiredResolverFn<ResolversTypes['Int'], ParentType, ContextType>;
  title?: RequiredResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  truncated?: RequiredResolverFn<ResolversTypes['Boolean'], ParentType, ContextType>;
};

export type WorkbenchGitFileResolvers<ContextType = CedarGraphQLContext, ParentType extends ResolversParentTypes['WorkbenchGitFile'] = ResolversParentTypes['WorkbenchGitFile']> = {
  indexStatus: OptArgsResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  path: OptArgsResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  staged: OptArgsResolverFn<ResolversTypes['Boolean'], ParentType, ContextType>;
  untracked: OptArgsResolverFn<ResolversTypes['Boolean'], ParentType, ContextType>;
  worktreeStatus: OptArgsResolverFn<ResolversTypes['String'], ParentType, ContextType>;
};

export type WorkbenchGitFileRelationResolvers<ContextType = CedarGraphQLContext, ParentType extends ResolversParentTypes['WorkbenchGitFile'] = ResolversParentTypes['WorkbenchGitFile']> = {
  indexStatus?: RequiredResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  path?: RequiredResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  staged?: RequiredResolverFn<ResolversTypes['Boolean'], ParentType, ContextType>;
  untracked?: RequiredResolverFn<ResolversTypes['Boolean'], ParentType, ContextType>;
  worktreeStatus?: RequiredResolverFn<ResolversTypes['String'], ParentType, ContextType>;
};

export type WorkbenchGitStatusResolvers<ContextType = CedarGraphQLContext, ParentType extends ResolversParentTypes['WorkbenchGitStatus'] = ResolversParentTypes['WorkbenchGitStatus']> = {
  ahead: OptArgsResolverFn<ResolversTypes['Int'], ParentType, ContextType>;
  behind: OptArgsResolverFn<ResolversTypes['Int'], ParentType, ContextType>;
  branch: OptArgsResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  commits: OptArgsResolverFn<Array<ResolversTypes['WorkbenchGitCommit']>, ParentType, ContextType>;
  error: OptArgsResolverFn<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
  files: OptArgsResolverFn<Array<ResolversTypes['WorkbenchGitFile']>, ParentType, ContextType>;
  valid: OptArgsResolverFn<ResolversTypes['Boolean'], ParentType, ContextType>;
};

export type WorkbenchGitStatusRelationResolvers<ContextType = CedarGraphQLContext, ParentType extends ResolversParentTypes['WorkbenchGitStatus'] = ResolversParentTypes['WorkbenchGitStatus']> = {
  ahead?: RequiredResolverFn<ResolversTypes['Int'], ParentType, ContextType>;
  behind?: RequiredResolverFn<ResolversTypes['Int'], ParentType, ContextType>;
  branch?: RequiredResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  commits?: RequiredResolverFn<Array<ResolversTypes['WorkbenchGitCommit']>, ParentType, ContextType>;
  error?: RequiredResolverFn<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
  files?: RequiredResolverFn<Array<ResolversTypes['WorkbenchGitFile']>, ParentType, ContextType>;
  valid?: RequiredResolverFn<ResolversTypes['Boolean'], ParentType, ContextType>;
};

export type WorkbenchSearchHitResolvers<ContextType = CedarGraphQLContext, ParentType extends ResolversParentTypes['WorkbenchSearchHit'] = ResolversParentTypes['WorkbenchSearchHit']> = {
  line: OptArgsResolverFn<ResolversTypes['Int'], ParentType, ContextType>;
  name: OptArgsResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  path: OptArgsResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  text: OptArgsResolverFn<ResolversTypes['String'], ParentType, ContextType>;
};

export type WorkbenchSearchHitRelationResolvers<ContextType = CedarGraphQLContext, ParentType extends ResolversParentTypes['WorkbenchSearchHit'] = ResolversParentTypes['WorkbenchSearchHit']> = {
  line?: RequiredResolverFn<ResolversTypes['Int'], ParentType, ContextType>;
  name?: RequiredResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  path?: RequiredResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  text?: RequiredResolverFn<ResolversTypes['String'], ParentType, ContextType>;
};

export type WorkflowAttemptResolvers<ContextType = CedarGraphQLContext, ParentType extends ResolversParentTypes['WorkflowAttempt'] = ResolversParentTypes['WorkflowAttempt']> = {
  artifactId: OptArgsResolverFn<Maybe<ResolversTypes['ID']>, ParentType, ContextType>;
  cachedTokens: OptArgsResolverFn<Maybe<ResolversTypes['Int']>, ParentType, ContextType>;
  contentHash: OptArgsResolverFn<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
  error: OptArgsResolverFn<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
  finishedAt: OptArgsResolverFn<Maybe<ResolversTypes['DateTime']>, ParentType, ContextType>;
  id: OptArgsResolverFn<ResolversTypes['ID'], ParentType, ContextType>;
  inputTokens: OptArgsResolverFn<Maybe<ResolversTypes['Int']>, ParentType, ContextType>;
  logPath: OptArgsResolverFn<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
  number: OptArgsResolverFn<ResolversTypes['Int'], ParentType, ContextType>;
  output: OptArgsResolverFn<Maybe<ResolversTypes['JSON']>, ParentType, ContextType>;
  outputTokens: OptArgsResolverFn<Maybe<ResolversTypes['Int']>, ParentType, ContextType>;
  sessionId: OptArgsResolverFn<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
  startedAt: OptArgsResolverFn<ResolversTypes['DateTime'], ParentType, ContextType>;
  status: OptArgsResolverFn<ResolversTypes['String'], ParentType, ContextType>;
};

export type WorkflowAttemptRelationResolvers<ContextType = CedarGraphQLContext, ParentType extends ResolversParentTypes['WorkflowAttempt'] = ResolversParentTypes['WorkflowAttempt']> = {
  artifactId?: RequiredResolverFn<Maybe<ResolversTypes['ID']>, ParentType, ContextType>;
  cachedTokens?: RequiredResolverFn<Maybe<ResolversTypes['Int']>, ParentType, ContextType>;
  contentHash?: RequiredResolverFn<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
  error?: RequiredResolverFn<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
  finishedAt?: RequiredResolverFn<Maybe<ResolversTypes['DateTime']>, ParentType, ContextType>;
  id?: RequiredResolverFn<ResolversTypes['ID'], ParentType, ContextType>;
  inputTokens?: RequiredResolverFn<Maybe<ResolversTypes['Int']>, ParentType, ContextType>;
  logPath?: RequiredResolverFn<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
  number?: RequiredResolverFn<ResolversTypes['Int'], ParentType, ContextType>;
  output?: RequiredResolverFn<Maybe<ResolversTypes['JSON']>, ParentType, ContextType>;
  outputTokens?: RequiredResolverFn<Maybe<ResolversTypes['Int']>, ParentType, ContextType>;
  sessionId?: RequiredResolverFn<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
  startedAt?: RequiredResolverFn<ResolversTypes['DateTime'], ParentType, ContextType>;
  status?: RequiredResolverFn<ResolversTypes['String'], ParentType, ContextType>;
};

export type WorkflowStepResolvers<ContextType = CedarGraphQLContext, ParentType extends ResolversParentTypes['WorkflowStep'] = ResolversParentTypes['WorkflowStep']> = {
  agentSlug: OptArgsResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  attemptCount: OptArgsResolverFn<ResolversTypes['Int'], ParentType, ContextType>;
  attempts: OptArgsResolverFn<Array<ResolversTypes['WorkflowAttempt']>, ParentType, ContextType>;
  id: OptArgsResolverFn<ResolversTypes['ID'], ParentType, ContextType>;
  key: OptArgsResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  kind: OptArgsResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  name: OptArgsResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  ordinal: OptArgsResolverFn<ResolversTypes['Int'], ParentType, ContextType>;
  status: OptArgsResolverFn<ResolversTypes['String'], ParentType, ContextType>;
};

export type WorkflowStepRelationResolvers<ContextType = CedarGraphQLContext, ParentType extends ResolversParentTypes['WorkflowStep'] = ResolversParentTypes['WorkflowStep']> = {
  agentSlug?: RequiredResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  attemptCount?: RequiredResolverFn<ResolversTypes['Int'], ParentType, ContextType>;
  attempts?: RequiredResolverFn<Array<ResolversTypes['WorkflowAttempt']>, ParentType, ContextType>;
  id?: RequiredResolverFn<ResolversTypes['ID'], ParentType, ContextType>;
  key?: RequiredResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  kind?: RequiredResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  name?: RequiredResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  ordinal?: RequiredResolverFn<ResolversTypes['Int'], ParentType, ContextType>;
  status?: RequiredResolverFn<ResolversTypes['String'], ParentType, ContextType>;
};

export type WorkflowTemplateResolvers<ContextType = CedarGraphQLContext, ParentType extends ResolversParentTypes['WorkflowTemplate'] = ResolversParentTypes['WorkflowTemplate']> = {
  alias: OptArgsResolverFn<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
  builtin: OptArgsResolverFn<Maybe<ResolversTypes['Boolean']>, ParentType, ContextType>;
  defaultTool: OptArgsResolverFn<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
  description: OptArgsResolverFn<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
  enabled: OptArgsResolverFn<Maybe<ResolversTypes['Boolean']>, ParentType, ContextType>;
  key: OptArgsResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  name: OptArgsResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  readOnly: OptArgsResolverFn<Maybe<ResolversTypes['Boolean']>, ParentType, ContextType>;
  steps: OptArgsResolverFn<Array<ResolversTypes['WorkflowTemplateStep']>, ParentType, ContextType>;
  version: OptArgsResolverFn<ResolversTypes['Int'], ParentType, ContextType>;
};

export type WorkflowTemplateRelationResolvers<ContextType = CedarGraphQLContext, ParentType extends ResolversParentTypes['WorkflowTemplate'] = ResolversParentTypes['WorkflowTemplate']> = {
  alias?: RequiredResolverFn<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
  builtin?: RequiredResolverFn<Maybe<ResolversTypes['Boolean']>, ParentType, ContextType>;
  defaultTool?: RequiredResolverFn<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
  description?: RequiredResolverFn<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
  enabled?: RequiredResolverFn<Maybe<ResolversTypes['Boolean']>, ParentType, ContextType>;
  key?: RequiredResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  name?: RequiredResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  readOnly?: RequiredResolverFn<Maybe<ResolversTypes['Boolean']>, ParentType, ContextType>;
  steps?: RequiredResolverFn<Array<ResolversTypes['WorkflowTemplateStep']>, ParentType, ContextType>;
  version?: RequiredResolverFn<ResolversTypes['Int'], ParentType, ContextType>;
};

export type WorkflowTemplateStepResolvers<ContextType = CedarGraphQLContext, ParentType extends ResolversParentTypes['WorkflowTemplateStep'] = ResolversParentTypes['WorkflowTemplateStep']> = {
  agentSlug: OptArgsResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  inputFrom: OptArgsResolverFn<Maybe<Array<ResolversTypes['String']>>, ParentType, ContextType>;
  key: OptArgsResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  kind: OptArgsResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  name: OptArgsResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  prompt: OptArgsResolverFn<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
};

export type WorkflowTemplateStepRelationResolvers<ContextType = CedarGraphQLContext, ParentType extends ResolversParentTypes['WorkflowTemplateStep'] = ResolversParentTypes['WorkflowTemplateStep']> = {
  agentSlug?: RequiredResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  inputFrom?: RequiredResolverFn<Maybe<Array<ResolversTypes['String']>>, ParentType, ContextType>;
  key?: RequiredResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  kind?: RequiredResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  name?: RequiredResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  prompt?: RequiredResolverFn<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
};

export type WorkspaceProjectResolvers<ContextType = CedarGraphQLContext, ParentType extends ResolversParentTypes['WorkspaceProject'] = ResolversParentTypes['WorkspaceProject']> = {
  activeWorktreeCount: OptArgsResolverFn<ResolversTypes['Int'], ParentType, ContextType>;
  branches: OptArgsResolverFn<Array<ResolversTypes['String']>, ParentType, ContextType>;
  changedCount: OptArgsResolverFn<ResolversTypes['Int'], ParentType, ContextType>;
  createdAt: OptArgsResolverFn<ResolversTypes['DateTime'], ParentType, ContextType>;
  currentBranch: OptArgsResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  defaultBranch: OptArgsResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  dirty: OptArgsResolverFn<ResolversTypes['Boolean'], ParentType, ContextType>;
  gitError: OptArgsResolverFn<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
  gitValid: OptArgsResolverFn<ResolversTypes['Boolean'], ParentType, ContextType>;
  id: OptArgsResolverFn<ResolversTypes['ID'], ParentType, ContextType>;
  isBuiltin: OptArgsResolverFn<ResolversTypes['Boolean'], ParentType, ContextType>;
  key: OptArgsResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  name: OptArgsResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  repoPath: OptArgsResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  symlinkPaths: OptArgsResolverFn<Array<ResolversTypes['String']>, ParentType, ContextType>;
  updatedAt: OptArgsResolverFn<ResolversTypes['DateTime'], ParentType, ContextType>;
};

export type WorkspaceProjectRelationResolvers<ContextType = CedarGraphQLContext, ParentType extends ResolversParentTypes['WorkspaceProject'] = ResolversParentTypes['WorkspaceProject']> = {
  activeWorktreeCount?: RequiredResolverFn<ResolversTypes['Int'], ParentType, ContextType>;
  branches?: RequiredResolverFn<Array<ResolversTypes['String']>, ParentType, ContextType>;
  changedCount?: RequiredResolverFn<ResolversTypes['Int'], ParentType, ContextType>;
  createdAt?: RequiredResolverFn<ResolversTypes['DateTime'], ParentType, ContextType>;
  currentBranch?: RequiredResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  defaultBranch?: RequiredResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  dirty?: RequiredResolverFn<ResolversTypes['Boolean'], ParentType, ContextType>;
  gitError?: RequiredResolverFn<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
  gitValid?: RequiredResolverFn<ResolversTypes['Boolean'], ParentType, ContextType>;
  id?: RequiredResolverFn<ResolversTypes['ID'], ParentType, ContextType>;
  isBuiltin?: RequiredResolverFn<ResolversTypes['Boolean'], ParentType, ContextType>;
  key?: RequiredResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  name?: RequiredResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  repoPath?: RequiredResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  symlinkPaths?: RequiredResolverFn<Array<ResolversTypes['String']>, ParentType, ContextType>;
  updatedAt?: RequiredResolverFn<ResolversTypes['DateTime'], ParentType, ContextType>;
};

export type WorkspaceSearchArtifactHitResolvers<ContextType = CedarGraphQLContext, ParentType extends ResolversParentTypes['WorkspaceSearchArtifactHit'] = ResolversParentTypes['WorkspaceSearchArtifactHit']> = {
  createdAt: OptArgsResolverFn<ResolversTypes['DateTime'], ParentType, ContextType>;
  id: OptArgsResolverFn<ResolversTypes['ID'], ParentType, ContextType>;
  kind: OptArgsResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  label: OptArgsResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  path: OptArgsResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  taskId: OptArgsResolverFn<ResolversTypes['ID'], ParentType, ContextType>;
};

export type WorkspaceSearchArtifactHitRelationResolvers<ContextType = CedarGraphQLContext, ParentType extends ResolversParentTypes['WorkspaceSearchArtifactHit'] = ResolversParentTypes['WorkspaceSearchArtifactHit']> = {
  createdAt?: RequiredResolverFn<ResolversTypes['DateTime'], ParentType, ContextType>;
  id?: RequiredResolverFn<ResolversTypes['ID'], ParentType, ContextType>;
  kind?: RequiredResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  label?: RequiredResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  path?: RequiredResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  taskId?: RequiredResolverFn<ResolversTypes['ID'], ParentType, ContextType>;
};

export type WorkspaceSearchKnowledgeHitResolvers<ContextType = CedarGraphQLContext, ParentType extends ResolversParentTypes['WorkspaceSearchKnowledgeHit'] = ResolversParentTypes['WorkspaceSearchKnowledgeHit']> = {
  content: OptArgsResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  createdAt: OptArgsResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  excerpt: OptArgsResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  id: OptArgsResolverFn<ResolversTypes['ID'], ParentType, ContextType>;
  path: OptArgsResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  projectKey: OptArgsResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  tags: OptArgsResolverFn<Array<ResolversTypes['String']>, ParentType, ContextType>;
  title: OptArgsResolverFn<ResolversTypes['String'], ParentType, ContextType>;
};

export type WorkspaceSearchKnowledgeHitRelationResolvers<ContextType = CedarGraphQLContext, ParentType extends ResolversParentTypes['WorkspaceSearchKnowledgeHit'] = ResolversParentTypes['WorkspaceSearchKnowledgeHit']> = {
  content?: RequiredResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  createdAt?: RequiredResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  excerpt?: RequiredResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  id?: RequiredResolverFn<ResolversTypes['ID'], ParentType, ContextType>;
  path?: RequiredResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  projectKey?: RequiredResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  tags?: RequiredResolverFn<Array<ResolversTypes['String']>, ParentType, ContextType>;
  title?: RequiredResolverFn<ResolversTypes['String'], ParentType, ContextType>;
};

export type WorkspaceSearchMessageHitResolvers<ContextType = CedarGraphQLContext, ParentType extends ResolversParentTypes['WorkspaceSearchMessageHit'] = ResolversParentTypes['WorkspaceSearchMessageHit']> = {
  createdAt: OptArgsResolverFn<ResolversTypes['DateTime'], ParentType, ContextType>;
  id: OptArgsResolverFn<ResolversTypes['ID'], ParentType, ContextType>;
  role: OptArgsResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  snippet: OptArgsResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  threadKey: OptArgsResolverFn<ResolversTypes['String'], ParentType, ContextType>;
};

export type WorkspaceSearchMessageHitRelationResolvers<ContextType = CedarGraphQLContext, ParentType extends ResolversParentTypes['WorkspaceSearchMessageHit'] = ResolversParentTypes['WorkspaceSearchMessageHit']> = {
  createdAt?: RequiredResolverFn<ResolversTypes['DateTime'], ParentType, ContextType>;
  id?: RequiredResolverFn<ResolversTypes['ID'], ParentType, ContextType>;
  role?: RequiredResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  snippet?: RequiredResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  threadKey?: RequiredResolverFn<ResolversTypes['String'], ParentType, ContextType>;
};

export type WorkspaceSearchResultResolvers<ContextType = CedarGraphQLContext, ParentType extends ResolversParentTypes['WorkspaceSearchResult'] = ResolversParentTypes['WorkspaceSearchResult']> = {
  artifacts: OptArgsResolverFn<Array<ResolversTypes['WorkspaceSearchArtifactHit']>, ParentType, ContextType>;
  knowledge: OptArgsResolverFn<Array<ResolversTypes['WorkspaceSearchKnowledgeHit']>, ParentType, ContextType>;
  messages: OptArgsResolverFn<Array<ResolversTypes['WorkspaceSearchMessageHit']>, ParentType, ContextType>;
  runs: OptArgsResolverFn<Array<ResolversTypes['WorkspaceSearchRunHit']>, ParentType, ContextType>;
};

export type WorkspaceSearchResultRelationResolvers<ContextType = CedarGraphQLContext, ParentType extends ResolversParentTypes['WorkspaceSearchResult'] = ResolversParentTypes['WorkspaceSearchResult']> = {
  artifacts?: RequiredResolverFn<Array<ResolversTypes['WorkspaceSearchArtifactHit']>, ParentType, ContextType>;
  knowledge?: RequiredResolverFn<Array<ResolversTypes['WorkspaceSearchKnowledgeHit']>, ParentType, ContextType>;
  messages?: RequiredResolverFn<Array<ResolversTypes['WorkspaceSearchMessageHit']>, ParentType, ContextType>;
  runs?: RequiredResolverFn<Array<ResolversTypes['WorkspaceSearchRunHit']>, ParentType, ContextType>;
};

export type WorkspaceSearchRunHitResolvers<ContextType = CedarGraphQLContext, ParentType extends ResolversParentTypes['WorkspaceSearchRunHit'] = ResolversParentTypes['WorkspaceSearchRunHit']> = {
  id: OptArgsResolverFn<ResolversTypes['ID'], ParentType, ContextType>;
  platform: OptArgsResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  primaryAgent: OptArgsResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  projectName: OptArgsResolverFn<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
  status: OptArgsResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  summary: OptArgsResolverFn<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
  title: OptArgsResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  updatedAt: OptArgsResolverFn<ResolversTypes['DateTime'], ParentType, ContextType>;
};

export type WorkspaceSearchRunHitRelationResolvers<ContextType = CedarGraphQLContext, ParentType extends ResolversParentTypes['WorkspaceSearchRunHit'] = ResolversParentTypes['WorkspaceSearchRunHit']> = {
  id?: RequiredResolverFn<ResolversTypes['ID'], ParentType, ContextType>;
  platform?: RequiredResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  primaryAgent?: RequiredResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  projectName?: RequiredResolverFn<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
  status?: RequiredResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  summary?: RequiredResolverFn<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
  title?: RequiredResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  updatedAt?: RequiredResolverFn<ResolversTypes['DateTime'], ParentType, ContextType>;
};

export type WorkspaceStatusResolvers<ContextType = CedarGraphQLContext, ParentType extends ResolversParentTypes['WorkspaceStatus'] = ResolversParentTypes['WorkspaceStatus']> = {
  artifactsRoot: OptArgsResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  changedCount: OptArgsResolverFn<ResolversTypes['Int'], ParentType, ContextType>;
  dirty: OptArgsResolverFn<ResolversTypes['Boolean'], ParentType, ContextType>;
};

export type WorkspaceStatusRelationResolvers<ContextType = CedarGraphQLContext, ParentType extends ResolversParentTypes['WorkspaceStatus'] = ResolversParentTypes['WorkspaceStatus']> = {
  artifactsRoot?: RequiredResolverFn<ResolversTypes['String'], ParentType, ContextType>;
  changedCount?: RequiredResolverFn<ResolversTypes['Int'], ParentType, ContextType>;
  dirty?: RequiredResolverFn<ResolversTypes['Boolean'], ParentType, ContextType>;
};

export type Resolvers<ContextType = CedarGraphQLContext> = {
  ActiveTaskRun: ActiveTaskRunResolvers<ContextType>;
  AgentCapabilityHealth: AgentCapabilityHealthResolvers<ContextType>;
  AgentRuntimeMetric: AgentRuntimeMetricResolvers<ContextType>;
  AppendTaskEventResult: AppendTaskEventResultResolvers<ContextType>;
  AutomationItem: AutomationItemResolvers<ContextType>;
  AutomationOutputItem: AutomationOutputItemResolvers<ContextType>;
  AutomationSchedule: AutomationScheduleResolvers<ContextType>;
  BigInt: GraphQLScalarType;
  Byte: GraphQLScalarType;
  CalendarBindingSummary: CalendarBindingSummaryResolvers<ContextType>;
  CalendarBridgeStatus: CalendarBridgeStatusResolvers<ContextType>;
  CalendarDelegationResult: CalendarDelegationResultResolvers<ContextType>;
  CalendarTodoItem: CalendarTodoItemResolvers<ContextType>;
  CalendarWorkspacePayload: CalendarWorkspacePayloadResolvers<ContextType>;
  CapabilityApplyResult: CapabilityApplyResultResolvers<ContextType>;
  CapabilityCliCheck: CapabilityCliCheckResolvers<ContextType>;
  CapabilityFixItem: CapabilityFixItemResolvers<ContextType>;
  CapabilityFixPlan: CapabilityFixPlanResolvers<ContextType>;
  CapabilityFixResult: CapabilityFixResultResolvers<ContextType>;
  CapabilityFixStep: CapabilityFixStepResolvers<ContextType>;
  CapabilityHealth: CapabilityHealthResolvers<ContextType>;
  CapabilityPlatformReport: CapabilityPlatformReportResolvers<ContextType>;
  CapabilitySkillCheck: CapabilitySkillCheckResolvers<ContextType>;
  CapabilitySummary: CapabilitySummaryResolvers<ContextType>;
  CapabilityToolCheck: CapabilityToolCheckResolvers<ContextType>;
  Cedar: CedarResolvers<ContextType>;
  CleanupLegacySyncedMessagesResult: CleanupLegacySyncedMessagesResultResolvers<ContextType>;
  Date: GraphQLScalarType;
  DateTime: GraphQLScalarType;
  DeleteLocalMcpServerResult: DeleteLocalMcpServerResultResolvers<ContextType>;
  DeliveryDirectoryStat: DeliveryDirectoryStatResolvers<ContextType>;
  DeliveryProjectStat: DeliveryProjectStatResolvers<ContextType>;
  DeliveryStat: DeliveryStatResolvers<ContextType>;
  File: GraphQLScalarType;
  FreeTimeSlot: FreeTimeSlotResolvers<ContextType>;
  GitRepoProbe: GitRepoProbeResolvers<ContextType>;
  InstalledMcpKeyValue: InstalledMcpKeyValueResolvers<ContextType>;
  InstalledMcpServer: InstalledMcpServerResolvers<ContextType>;
  InstalledPlugin: InstalledPluginResolvers<ContextType>;
  InstalledSkill: InstalledSkillResolvers<ContextType>;
  JSON: GraphQLScalarType;
  JSONObject: GraphQLScalarType;
  KnowledgePublication: KnowledgePublicationResolvers<ContextType>;
  KnowledgePublicationTargets: KnowledgePublicationTargetsResolvers<ContextType>;
  KubeContextProbe: KubeContextProbeResolvers<ContextType>;
  LocalAgentProject: LocalAgentProjectResolvers<ContextType>;
  LocalCalendar: LocalCalendarResolvers<ContextType>;
  LocalCalendarEvent: LocalCalendarEventResolvers<ContextType>;
  LocalDataMaintenanceInfo: LocalDataMaintenanceInfoResolvers<ContextType>;
  LocalKnowledgeNote: LocalKnowledgeNoteResolvers<ContextType>;
  Mutation: MutationResolvers<ContextType>;
  OpsPreset: OpsPresetResolvers<ContextType>;
  OpsPresetApp: OpsPresetAppResolvers<ContextType>;
  OpsPresetNamespace: OpsPresetNamespaceResolvers<ContextType>;
  Query: QueryResolvers<ContextType>;
  RagKnowledgeAgent: RagKnowledgeAgentResolvers<ContextType>;
  RagKnowledgeCheck: RagKnowledgeCheckResolvers<ContextType>;
  RagKnowledgeSource: RagKnowledgeSourceResolvers<ContextType>;
  RagKnowledgeTest: RagKnowledgeTestResolvers<ContextType>;
  Redwood: RedwoodResolvers<ContextType>;
  RemoteApp: RemoteAppResolvers<ContextType>;
  RoleEvaluation: RoleEvaluationResolvers<ContextType>;
  RoleEvaluationDispatch: RoleEvaluationDispatchResolvers<ContextType>;
  RoleEvaluationMessage: RoleEvaluationMessageResolvers<ContextType>;
  RoleEvaluationTool: RoleEvaluationToolResolvers<ContextType>;
  RunAutomationResult: RunAutomationResultResolvers<ContextType>;
  RunbookAgentAnalysisResult: RunbookAgentAnalysisResultResolvers<ContextType>;
  RunbookRun: RunbookRunResolvers<ContextType>;
  RuntimeComponentHealth: RuntimeComponentHealthResolvers<ContextType>;
  RuntimeHealth: RuntimeHealthResolvers<ContextType>;
  SaveLocalMcpServerResult: SaveLocalMcpServerResultResolvers<ContextType>;
  Scenario: ScenarioResolvers<ContextType>;
  ScenarioChainStep: ScenarioChainStepResolvers<ContextType>;
  ScenarioMessage: ScenarioMessageResolvers<ContextType>;
  ScenarioParameter: ScenarioParameterResolvers<ContextType>;
  ScenarioProjectThread: ScenarioProjectThreadResolvers<ContextType>;
  ScenarioQuickAction: ScenarioQuickActionResolvers<ContextType>;
  ScenarioSchedule: ScenarioScheduleResolvers<ContextType>;
  ScenarioScheduledDigest: ScenarioScheduledDigestResolvers<ContextType>;
  ScenarioTaskSummary: ScenarioTaskSummaryResolvers<ContextType>;
  ScenarioTemplateConfig: ScenarioTemplateConfigResolvers<ContextType>;
  ScenarioThread: ScenarioThreadResolvers<ContextType>;
  ScenarioThreadItem: ScenarioThreadItemResolvers<ContextType>;
  ScenarioWorkspaceData: ScenarioWorkspaceDataResolvers<ContextType>;
  SiYuanNotebook: SiYuanNotebookResolvers<ContextType>;
  SiYuanNotebookList: SiYuanNotebookListResolvers<ContextType>;
  Subscription: SubscriptionResolvers<ContextType>;
  Task: TaskResolvers<ContextType>;
  TaskArtifact: TaskArtifactResolvers<ContextType>;
  TaskConfirmation: TaskConfirmationResolvers<ContextType>;
  TaskEnvironment: TaskEnvironmentResolvers<ContextType>;
  TaskEnvironmentBlock: TaskEnvironmentBlockResolvers<ContextType>;
  TaskEnvironmentCheck: TaskEnvironmentCheckResolvers<ContextType>;
  TaskEvent: TaskEventResolvers<ContextType>;
  TaskImage: TaskImageResolvers<ContextType>;
  TaskKnowledge: TaskKnowledgeResolvers<ContextType>;
  TaskKnowledgeSource: TaskKnowledgeSourceResolvers<ContextType>;
  TaskPrecheck: TaskPrecheckResolvers<ContextType>;
  TaskPulse: TaskPulseResolvers<ContextType>;
  TaskRun: TaskRunResolvers<ContextType>;
  TaskRunConnection: TaskRunConnectionResolvers<ContextType>;
  TaskRunEdge: TaskRunEdgeResolvers<ContextType>;
  TaskRunFacetCount: TaskRunFacetCountResolvers<ContextType>;
  TaskRunMessage: TaskRunMessageResolvers<ContextType>;
  TaskRunPageInfo: TaskRunPageInfoResolvers<ContextType>;
  TaskRunStatusCount: TaskRunStatusCountResolvers<ContextType>;
  TaskRunTool: TaskRunToolResolvers<ContextType>;
  TaskRunTrace: TaskRunTraceResolvers<ContextType>;
  TaskTemplate: TaskTemplateResolvers<ContextType>;
  TaskTickerHealth: TaskTickerHealthResolvers<ContextType>;
  TaskWorkflow: TaskWorkflowResolvers<ContextType>;
  TaskWorktreeDiff: TaskWorktreeDiffResolvers<ContextType>;
  TaskWorktreeDiffFile: TaskWorktreeDiffFileResolvers<ContextType>;
  TeamDeliveryStat: TeamDeliveryStatResolvers<ContextType>;
  TeamRuntimeOverview: TeamRuntimeOverviewResolvers<ContextType>;
  TeamWeeklyReport: TeamWeeklyReportResolvers<ContextType>;
  TestLocalMcpServerResult: TestLocalMcpServerResultResolvers<ContextType>;
  Time: GraphQLScalarType;
  UpdateInstalledSkillResult: UpdateInstalledSkillResultResolvers<ContextType>;
  WeeklyAgentContribution: WeeklyAgentContributionResolvers<ContextType>;
  WeeklyBreakdownStat: WeeklyBreakdownStatResolvers<ContextType>;
  WeeklyDailyTrend: WeeklyDailyTrendResolvers<ContextType>;
  WeeklyTaskItem: WeeklyTaskItemResolvers<ContextType>;
  WorkbenchCommandResult: WorkbenchCommandResultResolvers<ContextType>;
  WorkbenchCommitResult: WorkbenchCommitResultResolvers<ContextType>;
  WorkbenchDirectoryEntry: WorkbenchDirectoryEntryResolvers<ContextType>;
  WorkbenchFileContent: WorkbenchFileContentResolvers<ContextType>;
  WorkbenchGitCommit: WorkbenchGitCommitResolvers<ContextType>;
  WorkbenchGitDiff: WorkbenchGitDiffResolvers<ContextType>;
  WorkbenchGitFile: WorkbenchGitFileResolvers<ContextType>;
  WorkbenchGitStatus: WorkbenchGitStatusResolvers<ContextType>;
  WorkbenchSearchHit: WorkbenchSearchHitResolvers<ContextType>;
  WorkflowAttempt: WorkflowAttemptResolvers<ContextType>;
  WorkflowStep: WorkflowStepResolvers<ContextType>;
  WorkflowTemplate: WorkflowTemplateResolvers<ContextType>;
  WorkflowTemplateStep: WorkflowTemplateStepResolvers<ContextType>;
  WorkspaceProject: WorkspaceProjectResolvers<ContextType>;
  WorkspaceSearchArtifactHit: WorkspaceSearchArtifactHitResolvers<ContextType>;
  WorkspaceSearchKnowledgeHit: WorkspaceSearchKnowledgeHitResolvers<ContextType>;
  WorkspaceSearchMessageHit: WorkspaceSearchMessageHitResolvers<ContextType>;
  WorkspaceSearchResult: WorkspaceSearchResultResolvers<ContextType>;
  WorkspaceSearchRunHit: WorkspaceSearchRunHitResolvers<ContextType>;
  WorkspaceStatus: WorkspaceStatusResolvers<ContextType>;
};

export type DirectiveResolvers<ContextType = CedarGraphQLContext> = {
  requireAuth: requireAuthDirectiveResolver<any, any, ContextType>;
  requireRuntimeWriter: requireRuntimeWriterDirectiveResolver<any, any, ContextType>;
  requireSessionOrRuntimeWriter: requireSessionOrRuntimeWriterDirectiveResolver<any, any, ContextType>;
  requireSessionOrTeamReader: requireSessionOrTeamReaderDirectiveResolver<any, any, ContextType>;
  skipAuth: skipAuthDirectiveResolver<any, any, ContextType>;
};
