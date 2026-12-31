import { Prisma } from "$api/src/lib/db"
export type Maybe<T> = T | null;
export type InputMaybe<T> = Maybe<T>;
export type Exact<T extends { [key: string]: unknown }> = { [K in keyof T]: T[K] };
export type MakeOptional<T, K extends keyof T> = Omit<T, K> & { [SubKey in K]?: Maybe<T[SubKey]> };
export type MakeMaybe<T, K extends keyof T> = Omit<T, K> & { [SubKey in K]: Maybe<T[SubKey]> };
export type MakeEmpty<T extends { [key: string]: unknown }, K extends keyof T> = { [_ in K]?: never };
export type Incremental<T> = T | { [P in keyof T]?: P extends ' $fragmentName' | '__typename' ? T[P] : never };
/** All built-in and custom scalars, mapped to their actual values */
export type Scalars = {
  ID: { input: string; output: string; }
  String: { input: string; output: string; }
  Boolean: { input: boolean; output: boolean; }
  Int: { input: number; output: number; }
  Float: { input: number; output: number; }
  BigInt: { input: number; output: number; }
  Byte: { input: Uint8Array; output: Uint8Array; }
  Date: { input: string; output: string; }
  DateTime: { input: string; output: string; }
  File: { input: File; output: File; }
  JSON: { input: Prisma.JsonValue; output: Prisma.JsonValue; }
  JSONObject: { input: Prisma.JsonObject; output: Prisma.JsonObject; }
  Time: { input: string; output: string; }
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
  name: Scalars['String']['output'];
  placeholder: Scalars['String']['output'];
  quickActions: Array<ScenarioQuickAction>;
  readOnly: Scalars['Boolean']['output'];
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
  messageCount: Scalars['Int']['output'];
  nativeOrder?: Maybe<Scalars['Int']['output']>;
  platform?: Maybe<Scalars['String']['output']>;
  projectId?: Maybe<Scalars['ID']['output']>;
  runId?: Maybe<Scalars['ID']['output']>;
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

export type ActionCenterApprovePlanVariables = Exact<{
  id: Scalars['ID']['input'];
  tool?: InputMaybe<Scalars['String']['input']>;
  planPath: Scalars['String']['input'];
}>;


export type ActionCenterApprovePlan = { __typename?: 'Mutation', executeTaskPlan: { __typename?: 'Task', id: string, status: string } };

export type ActionCenterReviewTaskVariables = Exact<{
  id: Scalars['ID']['input'];
  decision: Scalars['String']['input'];
  note?: InputMaybe<Scalars['String']['input']>;
}>;


export type ActionCenterReviewTask = { __typename?: 'Mutation', reviewTask: { __typename?: 'Task', id: string, status: string } };

export type ActionCenterRefreshRunVariables = Exact<{
  runId: Scalars['ID']['input'];
}>;


export type ActionCenterRefreshRun = { __typename?: 'Mutation', refreshRun: { __typename?: 'TaskRun', id: string, status: TaskRunStatus } };

export type ActionCenterArchiveTaskVariables = Exact<{
  id: Scalars['ID']['input'];
}>;


export type ActionCenterArchiveTask = { __typename?: 'Mutation', archiveTask: { __typename?: 'Task', id: string, archivedAt?: string | null } };

export type ActionCenterArchiveTasksVariables = Exact<{
  ids: Array<Scalars['ID']['input']> | Scalars['ID']['input'];
}>;


export type ActionCenterArchiveTasks = { __typename?: 'Mutation', archiveTasks: Array<{ __typename?: 'Task', id: string, archivedAt?: string | null }> };

export type ActionCenterRunAutomationVariables = Exact<{
  id: Scalars['ID']['input'];
  tool?: InputMaybe<Scalars['String']['input']>;
}>;


export type ActionCenterRunAutomation = { __typename?: 'Mutation', runAutomationNow: { __typename?: 'RunAutomationResult', taskId?: string | null, runId?: string | null, threadKey: string, title: string, tool: string } };

export type ActionCenterDispatchTaskVariables = Exact<{
  id: Scalars['ID']['input'];
  tool?: InputMaybe<Scalars['String']['input']>;
}>;


export type ActionCenterDispatchTask = { __typename?: 'Mutation', dispatchTask: { __typename?: 'Task', id: string, status: string } };

export type AutomationOutputsVariables = Exact<{
  id: Scalars['ID']['input'];
  limit?: InputMaybe<Scalars['Int']['input']>;
}>;


export type AutomationOutputs = { __typename?: 'Query', automationOutputs: Array<{ __typename?: 'AutomationOutputItem', id: string, title: string, preview: string, content: string, status: string, origin: string, tool: string, createdAt: string, threadKey?: string | null, runId?: string | null, taskId?: string | null }> };

export type SaveAutomationVariables = Exact<{
  input: SaveAutomationInput;
}>;


export type SaveAutomation = { __typename?: 'Mutation', saveAutomation: { __typename?: 'AutomationItem', id: string, name: string, enabled: boolean, status: string } };

export type ToggleAutomationVariables = Exact<{
  id: Scalars['ID']['input'];
  enabled: Scalars['Boolean']['input'];
}>;


export type ToggleAutomation = { __typename?: 'Mutation', toggleAutomation: { __typename?: 'AutomationItem', id: string, enabled: boolean, status: string } };

export type DeleteAutomationVariables = Exact<{
  id: Scalars['ID']['input'];
}>;


export type DeleteAutomation = { __typename?: 'Mutation', deleteAutomation: boolean };

export type RunAutomationNowVariables = Exact<{
  id: Scalars['ID']['input'];
  tool?: InputMaybe<Scalars['String']['input']>;
}>;


export type RunAutomationNow = { __typename?: 'Mutation', runAutomationNow: { __typename?: 'RunAutomationResult', taskId?: string | null, runId?: string | null, threadKey: string, title: string, tool: string } };

export type CalendarWorkspaceDataVariables = Exact<{
  from: Scalars['DateTime']['input'];
  to: Scalars['DateTime']['input'];
  calendarId?: InputMaybe<Scalars['String']['input']>;
}>;


export type CalendarWorkspaceData = { __typename?: 'Query', calendarWorkspace: { __typename?: 'CalendarWorkspacePayload', status: { __typename?: 'CalendarBridgeStatus', available: boolean, permission: string, error?: string | null }, calendars: Array<{ __typename?: 'LocalCalendar', id: string, title: string, source: string, colorHex: string, writable: boolean, isDefault: boolean }>, events: Array<{ __typename?: 'LocalCalendarEvent', id: string, externalId: string, title: string, startAt: string, endAt: string, allDay: boolean, location: string, notes: string, calendarId: string, calendarTitle: string, calendarColorHex: string, writable: boolean, binding?: { __typename?: 'CalendarBindingSummary', id: string, eventId: string, bindingMode: string, agentSlug: string, tool: string, prompt: string, linkedTaskId?: string | null, linkedTaskStatus?: string | null, linkedTaskTitle?: string | null } | null }>, todos: Array<{ __typename?: 'CalendarTodoItem', id: string, title: string, notes: string, category: string, status: string, priority: string, estimatedMinutes: number, dueAt?: string | null, projectId?: string | null, projectName?: string | null, calendarEventId?: string | null, calendarId?: string | null, calendarTitle?: string | null, scheduledStartAt?: string | null, scheduledEndAt?: string | null, linkedTaskId?: string | null, linkedTaskStatus?: string | null, linkedTaskTitle?: string | null, autoDispatchScenarioKey?: string | null, createdAt: string, updatedAt: string }>, freeSlots: Array<{ __typename?: 'FreeTimeSlot', startAt: string, endAt: string, durationMinutes: number }> }, workspaceProjects: Array<{ __typename?: 'WorkspaceProject', id: string, name: string }>, localAgentProjects: Array<{ __typename?: 'LocalAgentProject', id: string, key: string, name: string, rootPath?: string | null, platforms: Array<string> }>, scenarioWorkspace: { __typename?: 'ScenarioWorkspaceData', scenarios: Array<{ __typename?: 'Scenario', key: string, name: string, readOnly: boolean, templateConfig: { __typename?: 'ScenarioTemplateConfig', guardrailMode: string } }> }, automations: Array<{ __typename?: 'AutomationItem', id: string, source: string, editable: boolean, scenarioId?: string | null, scenarioKey?: string | null, threadKey?: string | null, name: string, description: string, tool: string, agentSlug: string, projectId?: string | null, projectName?: string | null, readOnly: boolean, fallbackTool?: string | null, skills: Array<string>, prompt: string, status: string, enabled: boolean, lastRunAt?: string | null, lastRunStatus?: string | null, lastRunId?: string | null, lastTaskId?: string | null, targetThreadId?: string | null, cwdPath?: string | null, configPath?: string | null, updatedAt?: string | null, schedule: { __typename?: 'AutomationSchedule', kind: string, hour?: number | null, minute?: number | null, weekday?: number | null, weekdays: Array<number>, intervalHours?: number | null, timezone?: string | null, rawExpression: string, summary: string } }> };

export type CreateCalendarEventVariables = Exact<{
  input: CreateCalendarEventInput;
}>;


export type CreateCalendarEvent = { __typename?: 'Mutation', createCalendarEvent: { __typename?: 'LocalCalendarEvent', id: string, title: string } };

export type UpdateCalendarEventVariables = Exact<{
  input: UpdateCalendarEventInput;
}>;


export type UpdateCalendarEvent = { __typename?: 'Mutation', updateCalendarEvent: { __typename?: 'LocalCalendarEvent', id: string, title: string } };

export type DeleteCalendarEventVariables = Exact<{
  id: Scalars['String']['input'];
}>;


export type DeleteCalendarEvent = { __typename?: 'Mutation', deleteCalendarEvent: boolean };

export type CreateCalendarTodoVariables = Exact<{
  input: CreateCalendarTodoInput;
}>;


export type CreateCalendarTodo = { __typename?: 'Mutation', createCalendarTodo: { __typename?: 'CalendarTodoItem', id: string, title: string, category: string } };

export type UpdateCalendarTodoVariables = Exact<{
  input: UpdateCalendarTodoInput;
}>;


export type UpdateCalendarTodo = { __typename?: 'Mutation', updateCalendarTodo: { __typename?: 'CalendarTodoItem', id: string, status: string, category: string } };

export type DeleteCalendarTodoVariables = Exact<{
  id: Scalars['ID']['input'];
}>;


export type DeleteCalendarTodo = { __typename?: 'Mutation', deleteCalendarTodo: boolean };

export type DelegateCalendarItemVariables = Exact<{
  input: DelegateCalendarItemInput;
}>;


export type DelegateCalendarItem = { __typename?: 'Mutation', delegateCalendarItem: { __typename?: 'CalendarDelegationResult', taskId: string, taskTitle: string, agentSlug: string, tool: string } };

export type RequestCalendarAccessVariables = Exact<{ [key: string]: never; }>;


export type RequestCalendarAccess = { __typename?: 'Mutation', requestCalendarAccess: { __typename?: 'CalendarBridgeStatus', available: boolean, permission: string, error?: string | null } };

export type OpenCalendarPrivacySettingsVariables = Exact<{ [key: string]: never; }>;


export type OpenCalendarPrivacySettings = { __typename?: 'Mutation', openCalendarPrivacySettings: boolean };

export type CapabilityFixPlanVariables = Exact<{
  agentSlug: Scalars['String']['input'];
}>;


export type CapabilityFixPlan = { __typename?: 'Mutation', capabilityFixPlan: { __typename?: 'CapabilityFixPlan', agentSlug: string, agentName: string, items: Array<{ __typename?: 'CapabilityFixItem', kind: string, name: string, severity: string, title: string, canApply: boolean, blockedReason?: string | null, source?: string | null, linkPath?: string | null, steps: Array<{ __typename?: 'CapabilityFixStep', title: string, detail?: string | null }> }> } };

export type CapabilityApplyFixesVariables = Exact<{
  agentSlug: Scalars['String']['input'];
}>;


export type CapabilityApplyFixes = { __typename?: 'Mutation', capabilityApplyFixes: { __typename?: 'CapabilityApplyResult', agentSlug: string, applied: Array<{ __typename?: 'CapabilityFixResult', skill: string, ok: boolean, changed: boolean, message: string }> } };

export type CapabilityHealthCenterVariables = Exact<{ [key: string]: never; }>;


export type CapabilityHealthCenter = { __typename?: 'Query', capabilityHealth: { __typename?: 'CapabilityHealth', generatedAt: string, cli: Array<{ __typename?: 'CapabilityCliCheck', id: string, name: string, status: string, path: string, message: string }>, reports: Array<{ __typename?: 'CapabilityPlatformReport', platform: string, generatedAt: string, summary: { __typename?: 'CapabilitySummary', total: number, complete: number, partial: number, notInstalled: number, unbound: number }, agents: Array<{ __typename?: 'AgentCapabilityHealth', slug: string, name: string, status: string, platformSupported: boolean, agentInstalled: boolean, missingRequiredSkills: Array<string>, missingOptionalSkills: Array<string>, missingRequiredTools: Array<string>, unboundRequiredSkills: Array<string>, suggestions: Array<string> }> }> }, runtimeHealth: { __typename?: 'RuntimeHealth', serverTime: string, database: { __typename?: 'RuntimeComponentHealth', status: string, message?: string | null }, realtime: { __typename?: 'RuntimeComponentHealth', status: string, message?: string | null } }, installedSkills: Array<{ __typename?: 'InstalledSkill', id: string, name: string, updatable: boolean }> };

export type WorkspaceSearchVariables = Exact<{
  query: Scalars['String']['input'];
  limit?: InputMaybe<Scalars['Int']['input']>;
}>;


export type WorkspaceSearch = { __typename?: 'Query', workspaceSearch: { __typename?: 'WorkspaceSearchResult', runs: Array<{ __typename?: 'WorkspaceSearchRunHit', id: string, title: string, platform: string, status: string, primaryAgent: string, projectName?: string | null, summary?: string | null, updatedAt: string }>, messages: Array<{ __typename?: 'WorkspaceSearchMessageHit', id: string, threadKey: string, role: string, snippet: string, createdAt: string }>, artifacts: Array<{ __typename?: 'WorkspaceSearchArtifactHit', id: string, taskId: string, label: string, path: string, kind: string, createdAt: string }>, knowledge: Array<{ __typename?: 'WorkspaceSearchKnowledgeHit', id: string, path: string, title: string, projectKey: string, excerpt: string, content: string, tags: Array<string>, createdAt: string }> } };

export type WorkbenchProjectDirectoryVariables = Exact<{
  projectId?: InputMaybe<Scalars['ID']['input']>;
  projectKey?: InputMaybe<Scalars['String']['input']>;
  dirPath?: InputMaybe<Scalars['String']['input']>;
  query?: InputMaybe<Scalars['String']['input']>;
}>;


export type WorkbenchProjectDirectory = { __typename?: 'Query', projectDirectoryEntries: Array<{ __typename?: 'WorkbenchDirectoryEntry', name: string, path: string, kind: string, size?: number | null, gitStatus?: string | null, sensitive: boolean }> };

export type WorkbenchProjectFileVariables = Exact<{
  projectId?: InputMaybe<Scalars['ID']['input']>;
  projectKey?: InputMaybe<Scalars['String']['input']>;
  filePath: Scalars['String']['input'];
}>;


export type WorkbenchProjectFile = { __typename?: 'Query', projectFileContent: { __typename?: 'WorkbenchFileContent', path: string, name: string, absolutePath: string, language: string, size: number, lineCount: number, content: string, truncated: boolean, binary: boolean } };

export type WorkbenchProjectGitStatusVariables = Exact<{
  projectId?: InputMaybe<Scalars['ID']['input']>;
  projectKey?: InputMaybe<Scalars['String']['input']>;
}>;


export type WorkbenchProjectGitStatus = { __typename?: 'Query', projectGitStatus: { __typename?: 'WorkbenchGitStatus', valid: boolean, branch: string, ahead: number, behind: number, error?: string | null, files: Array<{ __typename?: 'WorkbenchGitFile', path: string, indexStatus: string, worktreeStatus: string, staged: boolean, untracked: boolean }>, commits: Array<{ __typename?: 'WorkbenchGitCommit', hash: string, shortHash: string, subject: string, author: string, date: string }> } };

export type WorkbenchProjectGitDiffVariables = Exact<{
  projectId?: InputMaybe<Scalars['ID']['input']>;
  projectKey?: InputMaybe<Scalars['String']['input']>;
  filePath?: InputMaybe<Scalars['String']['input']>;
  staged?: InputMaybe<Scalars['Boolean']['input']>;
  commitHash?: InputMaybe<Scalars['String']['input']>;
}>;


export type WorkbenchProjectGitDiff = { __typename?: 'Query', projectGitDiff: { __typename?: 'WorkbenchGitDiff', title: string, diff: string, added: number, removed: number, truncated: boolean } };

export type RunWorkbenchCommandVariables = Exact<{
  projectId?: InputMaybe<Scalars['ID']['input']>;
  projectKey?: InputMaybe<Scalars['String']['input']>;
  command: Scalars['String']['input'];
  confirmed?: InputMaybe<Scalars['Boolean']['input']>;
}>;


export type RunWorkbenchCommand = { __typename?: 'Mutation', runWorkbenchCommand: { __typename?: 'WorkbenchCommandResult', status: string, riskLevel: string, reason: string, command: string, cwd: string, exitCode?: number | null, stdout: string, stderr: string, durationMs: number, truncated: boolean } };

export type WorkbenchTaskArtifactContentVariables = Exact<{
  id: Scalars['ID']['input'];
}>;


export type WorkbenchTaskArtifactContent = { __typename?: 'Query', taskArtifactContent: string };

export type WorkbenchTaskPlanContentVariables = Exact<{
  taskId: Scalars['ID']['input'];
}>;


export type WorkbenchTaskPlanContent = { __typename?: 'Query', taskPlanContent: string };

export type WorkbenchTaskRunEvidenceContentVariables = Exact<{
  runId: Scalars['ID']['input'];
  path: Scalars['String']['input'];
}>;


export type WorkbenchTaskRunEvidenceContent = { __typename?: 'Query', taskRunEvidenceContent: string };

export type WorkbenchKnowledgeNotesVariables = Exact<{
  projectKey?: InputMaybe<Scalars['String']['input']>;
  query?: InputMaybe<Scalars['String']['input']>;
}>;


export type WorkbenchKnowledgeNotes = { __typename?: 'Query', localKnowledgeNotes: Array<{ __typename?: 'LocalKnowledgeNote', id: string, path: string, title: string, projectKey: string, tags: Array<string>, excerpt: string, content: string, createdAt: string }> };

export type WorkbenchProjectContentSearchVariables = Exact<{
  projectId?: InputMaybe<Scalars['ID']['input']>;
  projectKey?: InputMaybe<Scalars['String']['input']>;
  query: Scalars['String']['input'];
  limit?: InputMaybe<Scalars['Int']['input']>;
}>;


export type WorkbenchProjectContentSearch = { __typename?: 'Query', projectContentSearch: Array<{ __typename?: 'WorkbenchSearchHit', path: string, name: string, line: number, text: string }> };

export type StageWorkbenchFilesVariables = Exact<{
  projectId?: InputMaybe<Scalars['ID']['input']>;
  projectKey?: InputMaybe<Scalars['String']['input']>;
  filePaths?: InputMaybe<Array<Scalars['String']['input']> | Scalars['String']['input']>;
  unstage?: InputMaybe<Scalars['Boolean']['input']>;
}>;


export type StageWorkbenchFiles = { __typename?: 'Mutation', stageWorkbenchFiles: { __typename?: 'WorkbenchGitStatus', valid: boolean, branch: string, ahead: number, behind: number, error?: string | null, files: Array<{ __typename?: 'WorkbenchGitFile', path: string, indexStatus: string, worktreeStatus: string, staged: boolean, untracked: boolean }>, commits: Array<{ __typename?: 'WorkbenchGitCommit', hash: string, shortHash: string, subject: string, author: string, date: string }> } };

export type CommitWorkbenchChangesVariables = Exact<{
  projectId?: InputMaybe<Scalars['ID']['input']>;
  projectKey?: InputMaybe<Scalars['String']['input']>;
  message: Scalars['String']['input'];
}>;


export type CommitWorkbenchChanges = { __typename?: 'Mutation', commitWorkbenchChanges: { __typename?: 'WorkbenchCommitResult', hash: string, shortHash: string, summary: string } };

export type WorkbenchUploadTaskImageVariables = Exact<{
  input: UploadTaskImageInput;
}>;


export type WorkbenchUploadTaskImage = { __typename?: 'Mutation', uploadTaskImage: { __typename?: 'TaskImage', id: string, path: string, label: string, mime: string, bytes: number, url: string } };

export type KnowledgePublicationTargetsVariables = Exact<{
  taskId?: InputMaybe<Scalars['ID']['input']>;
}>;


export type KnowledgePublicationTargets = { __typename?: 'Query', knowledgePublicationTargets: { __typename?: 'KnowledgePublicationTargets', available: boolean, reason?: string | null, pathPrefixes: Array<string>, notebooks: Array<{ __typename?: 'SiYuanNotebook', id: string, name: string, closed: boolean }> } };

export type KnowledgePublicationsVariables = Exact<{
  taskId?: InputMaybe<Scalars['ID']['input']>;
}>;


export type KnowledgePublications = { __typename?: 'Query', knowledgePublications: Array<{ __typename?: 'KnowledgePublication', id: string, title: string, markdown: string, contentHash: string, notebookId: string, documentPath: string, status: string, documentUrl?: string | null, error?: string | null, createdAt: string }> };

export type PrepareKnowledgePublicationVariables = Exact<{
  input: PrepareKnowledgePublicationInput;
}>;


export type PrepareKnowledgePublication = { __typename?: 'Mutation', prepareKnowledgePublication: { __typename?: 'KnowledgePublication', id: string, title: string, markdown: string, contentHash: string, notebookId: string, documentPath: string, status: string, documentUrl?: string | null, error?: string | null } };

export type PublishKnowledgePublicationVariables = Exact<{
  id: Scalars['ID']['input'];
  contentHash: Scalars['String']['input'];
}>;


export type PublishKnowledgePublication = { __typename?: 'Mutation', publishKnowledgePublication: { __typename?: 'KnowledgePublication', id: string, title: string, markdown: string, contentHash: string, notebookId: string, documentPath: string, status: string, documentUrl?: string | null, error?: string | null } };

export type RagKnowledgeSourceVariables = Exact<{ [key: string]: never; }>;


export type RagKnowledgeSource = { __typename?: 'Query', ragKnowledgeSource: { __typename?: 'RagKnowledgeSource', enabled: boolean, baseUrl: string, hasToken: boolean, tokenHint?: string | null, provider: string, notebooks: Array<string>, mode: string, timeoutMs: number, agentSlugs: Array<string>, pathPrefixes: Array<string>, configSource: string, lastTest?: { __typename?: 'RagKnowledgeTest', at?: string | null, ok: boolean, latencyMs?: number | null } | null, availableAgents: Array<{ __typename?: 'RagKnowledgeAgent', slug: string, name: string }> } };

export type SiYuanNotebooksVariables = Exact<{ [key: string]: never; }>;


export type SiYuanNotebooks = { __typename?: 'Query', siyuanNotebooks: { __typename?: 'SiYuanNotebookList', ok: boolean, error?: string | null, notebooks: Array<{ __typename?: 'SiYuanNotebook', id: string, name: string, closed: boolean }> } };

export type SaveRagKnowledgeSourceVariables = Exact<{
  input: RagKnowledgeSourceInput;
}>;


export type SaveRagKnowledgeSource = { __typename?: 'Mutation', saveRagKnowledgeSource: { __typename?: 'RagKnowledgeSource', enabled: boolean, baseUrl: string, hasToken: boolean, tokenHint?: string | null, provider: string, notebooks: Array<string>, mode: string, timeoutMs: number, agentSlugs: Array<string>, pathPrefixes: Array<string>, configSource: string } };

export type TestRagKnowledgeSourceVariables = Exact<{
  token?: InputMaybe<Scalars['String']['input']>;
}>;


export type TestRagKnowledgeSource = { __typename?: 'Mutation', testRagKnowledgeSource: { __typename?: 'RagKnowledgeTest', ok: boolean, latencyMs?: number | null, at?: string | null, checks: Array<{ __typename?: 'RagKnowledgeCheck', name: string, ok: boolean, latencyMs?: number | null, detail?: string | null }> } };

export type ClearRagKnowledgeSourceVariables = Exact<{ [key: string]: never; }>;


export type ClearRagKnowledgeSource = { __typename?: 'Mutation', clearRagKnowledgeSource: { __typename?: 'RagKnowledgeSource', enabled: boolean, hasToken: boolean, tokenHint?: string | null, configSource: string, baseUrl: string } };

export type LocalDataMaintenanceVariables = Exact<{ [key: string]: never; }>;


export type LocalDataMaintenance = { __typename?: 'Query', localDataMaintenance: { __typename?: 'LocalDataMaintenanceInfo', dbPath?: string | null, dbSizeBytes: number, backupCount: number, totalScenarioMessages: number, legacySyncedJunkCount: number, ticker: { __typename?: 'TaskTickerHealth', status: string, startedAt?: string | null, lastRunAt?: string | null, lastSuccessAt?: string | null, lastError?: string | null, runCount: number, errorCount: number } } };

export type CleanupLegacySyncedMessagesVariables = Exact<{ [key: string]: never; }>;


export type CleanupLegacySyncedMessages = { __typename?: 'Mutation', cleanupLegacySyncedMessages: { __typename?: 'CleanupLegacySyncedMessagesResult', deletedCount: number, backupPath?: string | null, message: string } };

export type TaskImageDataUrlVariables = Exact<{
  id: Scalars['ID']['input'];
}>;


export type TaskImageDataUrl = { __typename?: 'Query', taskImageDataUrl: string };

export type UploadTaskImageVariables = Exact<{
  input: UploadTaskImageInput;
}>;


export type UploadTaskImage = { __typename?: 'Mutation', uploadTaskImage: { __typename?: 'TaskImage', id: string, label: string } };

export type OpsPresetsSettingsVariables = Exact<{ [key: string]: never; }>;


export type OpsPresetsSettings = { __typename?: 'Query', opsPresets: Array<{ __typename?: 'OpsPreset', id: string, key: string, name: string, kubeContext: string, env: string, namespaces: Array<{ __typename?: 'OpsPresetNamespace', name: string, apps: Array<{ __typename?: 'OpsPresetApp', name: string, workload: string, container: string }> }> }> };

export type ProbeKubeContextsVariables = Exact<{ [key: string]: never; }>;


export type ProbeKubeContexts = { __typename?: 'Query', probeKubeContexts: { __typename?: 'KubeContextProbe', available: boolean, contexts: Array<string>, error?: string | null } };

export type SaveOpsPresetVariables = Exact<{
  input: SaveOpsPresetInput;
}>;


export type SaveOpsPreset = { __typename?: 'Mutation', saveOpsPreset: { __typename?: 'OpsPreset', id: string, key: string, name: string, kubeContext: string, env: string, namespaces: Array<{ __typename?: 'OpsPresetNamespace', name: string, apps: Array<{ __typename?: 'OpsPresetApp', name: string, workload: string, container: string }> }> } };

export type DeleteOpsPresetVariables = Exact<{
  key: Scalars['String']['input'];
}>;


export type DeleteOpsPreset = { __typename?: 'Mutation', deleteOpsPreset: boolean };

export type QuickLauncherContextVariables = Exact<{ [key: string]: never; }>;


export type QuickLauncherContext = { __typename?: 'Query', workspaceProjects: Array<{ __typename?: 'WorkspaceProject', id: string, key: string, name: string, defaultBranch: string, gitValid: boolean }>, opsPresets: Array<{ __typename?: 'OpsPreset', id: string, key: string, name: string, kubeContext: string, env: string, namespaces: Array<{ __typename?: 'OpsPresetNamespace', name: string, apps: Array<{ __typename?: 'OpsPresetApp', name: string, workload: string, container: string }> }> }>, workflowTemplates: Array<{ __typename?: 'WorkflowTemplate', key: string, name: string, alias?: string | null, defaultTool?: string | null, enabled?: boolean | null, builtin?: boolean | null, steps: Array<{ __typename?: 'WorkflowTemplateStep', key: string, name: string, kind: string, agentSlug: string }> }>, tasks: Array<{ __typename?: 'Task', id: string, title: string, status: string, agentSlug: string, updatedAt: string }> };

export type QuickLauncherCreateWorkflowVariables = Exact<{
  input: CreateWorkflowTaskInput;
}>;


export type QuickLauncherCreateWorkflow = { __typename?: 'Mutation', createWorkflowTask: { __typename?: 'Task', id: string, workflow?: { __typename?: 'TaskWorkflow', version: number } | null } };

export type QuickLauncherStartWorkflowVariables = Exact<{
  taskId: Scalars['ID']['input'];
  version: Scalars['Int']['input'];
  tool?: InputMaybe<Scalars['String']['input']>;
}>;


export type QuickLauncherStartWorkflow = { __typename?: 'Mutation', startWorkflow: { __typename?: 'Task', id: string } };

export type QuickLauncherCreateTaskVariables = Exact<{
  input: CreateTaskInput;
}>;


export type QuickLauncherCreateTask = { __typename?: 'Mutation', createTask: { __typename?: 'Task', id: string, title: string, status: string } };

export type QuickLauncherDispatchTaskVariables = Exact<{
  id: Scalars['ID']['input'];
  tool?: InputMaybe<Scalars['String']['input']>;
}>;


export type QuickLauncherDispatchTask = { __typename?: 'Mutation', dispatchTask: { __typename?: 'Task', id: string, status: string } };

export type QuickLauncherPrepareDeployVariables = Exact<{
  input: PrepareK8sDeployInput;
}>;


export type QuickLauncherPrepareDeploy = { __typename?: 'Mutation', prepareK8sImageDeploy: { __typename?: 'RunbookRun', id: string, presetName: string, kubeContext: string, env: string, namespace: string, appName: string, workload: string, container: string, previousImage?: string | null, targetImage?: string | null, commandPreview?: string | null, rollbackCommand?: string | null, summary?: string | null } };

export type QuickLauncherConfirmDeployVariables = Exact<{
  id: Scalars['ID']['input'];
  expectedTargetImage: Scalars['String']['input'];
}>;


export type QuickLauncherConfirmDeploy = { __typename?: 'Mutation', confirmK8sImageDeploy: { __typename?: 'RunbookRun', id: string, status: string, summary?: string | null } };

export type QuickLauncherCancelDeployVariables = Exact<{
  id: Scalars['ID']['input'];
}>;


export type QuickLauncherCancelDeploy = { __typename?: 'Mutation', cancelK8sImageDeploy: { __typename?: 'RunbookRun', id: string } };

export type QuickLauncherRunLogsVariables = Exact<{
  input: RunK8sReadonlyInput;
}>;


export type QuickLauncherRunLogs = { __typename?: 'Mutation', runK8sLogAnalysis: { __typename?: 'RunbookRun', id: string, status: string, summary?: string | null } };

export type QuickLauncherRunHealthVariables = Exact<{
  input: RunK8sReadonlyInput;
}>;


export type QuickLauncherRunHealth = { __typename?: 'Mutation', runK8sHealthReport: { __typename?: 'RunbookRun', id: string, status: string, summary?: string | null } };

export type RemoteAppsVariables = Exact<{ [key: string]: never; }>;


export type RemoteApps = { __typename?: 'Query', remoteApps: Array<{ __typename?: 'RemoteApp', id: string, name: string, url: string, icon: string, createdAt: string, updatedAt: string }> };

export type CreateRemoteAppVariables = Exact<{
  input: CreateRemoteAppInput;
}>;


export type CreateRemoteApp = { __typename?: 'Mutation', createRemoteApp: { __typename?: 'RemoteApp', id: string } };

export type UpdateRemoteAppVariables = Exact<{
  id: Scalars['ID']['input'];
  input: UpdateRemoteAppInput;
}>;


export type UpdateRemoteApp = { __typename?: 'Mutation', updateRemoteApp: { __typename?: 'RemoteApp', id: string } };

export type DeleteRemoteAppVariables = Exact<{
  id: Scalars['ID']['input'];
}>;


export type DeleteRemoteApp = { __typename?: 'Mutation', deleteRemoteApp: { __typename?: 'RemoteApp', id: string } };

export type RoleEvaluationsVariables = Exact<{
  agentSlug?: InputMaybe<Scalars['String']['input']>;
}>;


export type RoleEvaluations = { __typename?: 'Query', roleEvaluations: Array<{ __typename?: 'RoleEvaluation', id: string, agentSlug: string, agentName: string, projectKey: string, projectRoot: string, tool: string, status: string, sessionId?: string | null, reportPath: string, logPath: string, startedAt: string, finishedAt?: string | null }> };

export type RoleEvaluationMessagesVariables = Exact<{
  id: Scalars['ID']['input'];
}>;


export type RoleEvaluationMessages = { __typename?: 'Query', roleEvaluationMessages: Array<{ __typename?: 'RoleEvaluationMessage', role: string, content: string, createdAt: string }> };

export type RoleEvaluationReportVariables = Exact<{
  id: Scalars['ID']['input'];
}>;


export type RoleEvaluationReport = { __typename?: 'Query', roleEvaluationReport: string };

export type SendRoleEvaluationMessageVariables = Exact<{
  id: Scalars['ID']['input'];
  message: Scalars['String']['input'];
}>;


export type SendRoleEvaluationMessage = { __typename?: 'Mutation', sendRoleEvaluationMessage: { __typename?: 'RoleEvaluation', id: string, status: string } };

export type RunbookCenterDataVariables = Exact<{ [key: string]: never; }>;


export type RunbookCenterData = { __typename?: 'Query', opsPresets: Array<{ __typename?: 'OpsPreset', id: string, key: string, name: string, kubeContext: string, env: string, namespaces: Array<{ __typename?: 'OpsPresetNamespace', name: string, apps: Array<{ __typename?: 'OpsPresetApp', name: string, workload: string, container: string }> }> }>, runbookRuns: Array<{ __typename?: 'RunbookRun', id: string, scenarioKey: string, title: string, presetKey: string, presetName: string, kubeContext: string, env: string, namespace: string, appName: string, workload: string, container: string, status: string, previousImage?: string | null, targetImage?: string | null, commandPreview?: string | null, rollbackCommand?: string | null, reportPath?: string | null, summary?: string | null, error?: string | null, createdAt: string }> };

export type RunbookReportContentVariables = Exact<{
  id: Scalars['ID']['input'];
}>;


export type RunbookReportContent = { __typename?: 'Query', runbookReportContent: string };

export type PrepareK8sImageDeployVariables = Exact<{
  input: PrepareK8sDeployInput;
}>;


export type PrepareK8sImageDeploy = { __typename?: 'Mutation', prepareK8sImageDeploy: { __typename?: 'RunbookRun', id: string, scenarioKey: string, title: string, presetKey: string, presetName: string, kubeContext: string, env: string, namespace: string, appName: string, workload: string, container: string, status: string, previousImage?: string | null, targetImage?: string | null, commandPreview?: string | null, rollbackCommand?: string | null, reportPath?: string | null, summary?: string | null, error?: string | null, createdAt: string } };

export type ConfirmK8sImageDeployVariables = Exact<{
  id: Scalars['ID']['input'];
  expectedTargetImage: Scalars['String']['input'];
}>;


export type ConfirmK8sImageDeploy = { __typename?: 'Mutation', confirmK8sImageDeploy: { __typename?: 'RunbookRun', id: string, scenarioKey: string, title: string, presetKey: string, presetName: string, kubeContext: string, env: string, namespace: string, appName: string, workload: string, container: string, status: string, previousImage?: string | null, targetImage?: string | null, commandPreview?: string | null, rollbackCommand?: string | null, reportPath?: string | null, summary?: string | null, error?: string | null, createdAt: string } };

export type CancelK8sImageDeployVariables = Exact<{
  id: Scalars['ID']['input'];
}>;


export type CancelK8sImageDeploy = { __typename?: 'Mutation', cancelK8sImageDeploy: { __typename?: 'RunbookRun', id: string, status: string, summary?: string | null } };

export type VerifyK8sDeploymentVariables = Exact<{
  id: Scalars['ID']['input'];
}>;


export type VerifyK8sDeployment = { __typename?: 'Mutation', verifyK8sDeployment: { __typename?: 'RunbookRun', id: string, status: string, reportPath?: string | null, summary?: string | null, error?: string | null } };

export type RunK8sLogAnalysisVariables = Exact<{
  input: RunK8sReadonlyInput;
}>;


export type RunK8sLogAnalysis = { __typename?: 'Mutation', runK8sLogAnalysis: { __typename?: 'RunbookRun', id: string, scenarioKey: string, title: string, status: string, reportPath?: string | null, summary?: string | null, error?: string | null, createdAt: string } };

export type RunK8sHealthReportVariables = Exact<{
  input: RunK8sReadonlyInput;
}>;


export type RunK8sHealthReport = { __typename?: 'Mutation', runK8sHealthReport: { __typename?: 'RunbookRun', id: string, scenarioKey: string, title: string, status: string, reportPath?: string | null, summary?: string | null, error?: string | null, createdAt: string } };

export type DispatchRunbookAgentAnalysisVariables = Exact<{
  id: Scalars['ID']['input'];
  tool: Scalars['String']['input'];
  extraPrompt?: InputMaybe<Scalars['String']['input']>;
}>;


export type DispatchRunbookAgentAnalysis = { __typename?: 'Mutation', dispatchRunbookAgentAnalysis: { __typename?: 'RunbookAgentAnalysisResult', taskId: string, taskTitle: string, tool: string, agentSlug: string } };

export type SaveLocalKnowledgeNoteVariables = Exact<{
  input: SaveLocalKnowledgeNoteInput;
}>;


export type SaveLocalKnowledgeNote = { __typename?: 'Mutation', saveLocalKnowledgeNote: { __typename?: 'LocalKnowledgeNote', id: string, path: string, title: string, projectKey: string, tags: Array<string>, createdAt: string } };

export type ScenarioWorkspaceDataVariables = Exact<{ [key: string]: never; }>;


export type ScenarioWorkspaceData = { __typename?: 'Query', scenarioWorkspace: { __typename?: 'ScenarioWorkspaceData', scenarios: Array<{ __typename?: 'Scenario', id: string, key: string, name: string, description: string, greeting: string, placeholder: string, icon: string, kind: string, agentSlug: string, defaultTool: string, defaultProjectId?: string | null, workflowTemplateKey?: string | null, systemPrompt: string, readOnly: boolean, builtin: boolean, sortOrder: number, lastMessagePreview?: string | null, lastActivityAt?: string | null, activeTaskCount: number, createdAt: string, updatedAt: string, quickActions: Array<{ __typename?: 'ScenarioQuickAction', id: string, label: string, prompt: string, kind: string }>, templateConfig: { __typename?: 'ScenarioTemplateConfig', guardrailMode: string, confirmNotice: string, parameters: Array<{ __typename?: 'ScenarioParameter', key: string, label: string, type: string, placeholder: string, defaultValue: string, options: Array<string>, required: boolean }>, agentChain: Array<{ __typename?: 'ScenarioChainStep', agentSlug: string, name: string, goal: string }>, schedule?: { __typename?: 'ScenarioSchedule', enabled: boolean, frequency: string, hour: number, minute: number, weekday: number, intervalHours: number, prompt: string, lastRunAt?: string | null, lastRunKey?: string | null } | null } }>, projectThreads: Array<{ __typename?: 'ScenarioProjectThread', projectId: string, projectKey: string, projectName: string, rootPath?: string | null, defaultBranch: string, gitValid: boolean, platforms: Array<string>, nativePositions?: Prisma.JsonValue | null, threadKey: string, lastMessagePreview?: string | null, lastActivityAt?: string | null, activeTaskCount: number, threads: Array<{ __typename?: 'ScenarioThreadItem', threadKey: string, title: string, projectId?: string | null, source: string, platform?: string | null, runId?: string | null, taskId?: string | null, status?: string | null, lastMessagePreview?: string | null, lastActivityAt?: string | null, activeTaskCount: number, messageCount: number, nativeOrder?: number | null }> }>, standaloneThreads: Array<{ __typename?: 'ScenarioThreadItem', threadKey: string, title: string, projectId?: string | null, source: string, platform?: string | null, runId?: string | null, taskId?: string | null, status?: string | null, lastMessagePreview?: string | null, lastActivityAt?: string | null, activeTaskCount: number, messageCount: number, nativeOrder?: number | null }> }, workspaceProjects: Array<{ __typename?: 'WorkspaceProject', id: string, key: string, name: string, defaultBranch: string, gitValid: boolean }>, workflowTemplates: Array<{ __typename?: 'WorkflowTemplate', key: string, name: string, enabled?: boolean | null }> };

export type ScenarioThreadDataVariables = Exact<{
  threadKey: Scalars['String']['input'];
  limit?: InputMaybe<Scalars['Int']['input']>;
}>;


export type ScenarioThreadData = { __typename?: 'Query', scenarioThread: { __typename?: 'ScenarioThread', threadKey: string, title: string, subtitle: string, greeting: string, placeholder: string, projectId?: string | null, projectName?: string | null, scenario?: { __typename?: 'Scenario', id: string, key: string, name: string, description: string, greeting: string, placeholder: string, icon: string, kind: string, agentSlug: string, defaultTool: string, defaultProjectId?: string | null, workflowTemplateKey?: string | null, systemPrompt: string, readOnly: boolean, builtin: boolean, sortOrder: number, activeTaskCount: number, quickActions: Array<{ __typename?: 'ScenarioQuickAction', id: string, label: string, prompt: string, kind: string }>, templateConfig: { __typename?: 'ScenarioTemplateConfig', guardrailMode: string, confirmNotice: string, parameters: Array<{ __typename?: 'ScenarioParameter', key: string, label: string, type: string, placeholder: string, defaultValue: string, options: Array<string>, required: boolean }>, agentChain: Array<{ __typename?: 'ScenarioChainStep', agentSlug: string, name: string, goal: string }>, schedule?: { __typename?: 'ScenarioSchedule', enabled: boolean, frequency: string, hour: number, minute: number, weekday: number, intervalHours: number, prompt: string, lastRunAt?: string | null, lastRunKey?: string | null } | null } } | null, messages: Array<{ __typename?: 'ScenarioMessage', id: string, threadKey: string, scenarioId?: string | null, role: string, content: string, taskId?: string | null, runbookRunId?: string | null, tool?: string | null, agentSlug?: string | null, actionLabel?: string | null, source?: string | null, createdAt: string, task?: { __typename?: 'ScenarioTaskSummary', id: string, title: string, status: string, agentSlug: string, readOnly: boolean, mode: string, projectId?: string | null, projectName?: string | null, latestRunId?: string | null, latestRunPlatform?: string | null, latestRunStatus?: string | null, latestRunExternalReference?: string | null, latestSummary?: string | null, latestOutput?: string | null, latestActivity?: string | null, artifactCount: number, workflowTemplateKey?: string | null, updatedAt: string } | null }>, tasks: Array<{ __typename?: 'ScenarioTaskSummary', id: string, title: string, status: string, agentSlug: string, readOnly: boolean, mode: string, projectId?: string | null, projectName?: string | null, latestRunId?: string | null, latestRunPlatform?: string | null, latestRunStatus?: string | null, latestRunExternalReference?: string | null, latestSummary?: string | null, latestOutput?: string | null, latestActivity?: string | null, artifactCount: number, workflowTemplateKey?: string | null, updatedAt: string }> } };

export type SaveScenarioVariables = Exact<{
  input: SaveScenarioInput;
}>;


export type SaveScenario = { __typename?: 'Mutation', saveScenario: { __typename?: 'Scenario', id: string, key: string, name: string } };

export type DeleteScenarioVariables = Exact<{
  id: Scalars['ID']['input'];
}>;


export type DeleteScenario = { __typename?: 'Mutation', deleteScenario: boolean };

export type CancelScenarioTaskVariables = Exact<{
  id: Scalars['ID']['input'];
}>;


export type CancelScenarioTask = { __typename?: 'Mutation', cancelTask: { __typename?: 'Task', id: string, status: string } };

export type ContinueLocalRunInScenarioVariables = Exact<{
  runId: Scalars['ID']['input'];
  prompt: Scalars['String']['input'];
  readOnly?: InputMaybe<Scalars['Boolean']['input']>;
}>;


export type ContinueLocalRunInScenario = { __typename?: 'Mutation', continueRunSession: { __typename?: 'Task', id: string, status: string, runs: Array<{ __typename?: 'TaskRun', id: string, status: TaskRunStatus, startedAt: string, updatedAt: string }> } };

export type AdoptWorkspaceProjectVariables = Exact<{
  input: CreateWorkspaceProjectInput;
}>;


export type AdoptWorkspaceProject = { __typename?: 'Mutation', createWorkspaceProject: { __typename?: 'WorkspaceProject', id: string, key: string, name: string, repoPath: string, defaultBranch: string } };

export type SendScenarioMessageVariables = Exact<{
  input: SendScenarioMessageInput;
}>;


export type SendScenarioMessage = { __typename?: 'Mutation', sendScenarioMessage: { __typename?: 'ScenarioThread', threadKey: string, title: string, subtitle: string, greeting: string, placeholder: string, projectId?: string | null, projectName?: string | null, messages: Array<{ __typename?: 'ScenarioMessage', id: string, threadKey: string, scenarioId?: string | null, role: string, content: string, taskId?: string | null, runbookRunId?: string | null, tool?: string | null, agentSlug?: string | null, actionLabel?: string | null, source?: string | null, createdAt: string, task?: { __typename?: 'ScenarioTaskSummary', id: string, title: string, status: string, agentSlug: string, readOnly: boolean, mode: string, projectId?: string | null, projectName?: string | null, latestRunId?: string | null, latestRunPlatform?: string | null, latestRunStatus?: string | null, latestRunExternalReference?: string | null, latestSummary?: string | null, latestOutput?: string | null, latestActivity?: string | null, artifactCount: number, workflowTemplateKey?: string | null, updatedAt: string } | null }>, tasks: Array<{ __typename?: 'ScenarioTaskSummary', id: string, title: string, status: string, agentSlug: string, readOnly: boolean, mode: string, projectId?: string | null, projectName?: string | null, latestRunId?: string | null, latestRunPlatform?: string | null, latestRunStatus?: string | null, latestRunExternalReference?: string | null, latestSummary?: string | null, latestOutput?: string | null, latestActivity?: string | null, artifactCount: number, workflowTemplateKey?: string | null, updatedAt: string }> } };

export type ClearScenarioThreadVariables = Exact<{
  threadKey: Scalars['String']['input'];
}>;


export type ClearScenarioThread = { __typename?: 'Mutation', clearScenarioThread: boolean };

export type ComposerInstalledSkillsVariables = Exact<{ [key: string]: never; }>;


export type ComposerInstalledSkills = { __typename?: 'Query', installedSkills: Array<{ __typename?: 'InstalledSkill', id: string, name: string, description: string, tags: Array<string>, path: string, codexEnabled: boolean, dshEnabled: boolean, agyEnabled: boolean }> };

export type SaveLocalMcpServerVariables = Exact<{
  input: SaveLocalMcpServerInput;
}>;


export type SaveLocalMcpServer = { __typename?: 'Mutation', saveLocalMcpServer: { __typename?: 'SaveLocalMcpServerResult', message: string, server: { __typename?: 'InstalledMcpServer', id: string, name: string, entryId: string, agent: string, source: string, editable: boolean, enabled: boolean, transport: string, command: string, args: Array<string>, cwd: string, url: string, timeoutMs?: number | null, configPath: string, updatedAt: string, env: Array<{ __typename?: 'InstalledMcpKeyValue', key: string, value: string, secret: boolean, maskedPreview: string }>, headers: Array<{ __typename?: 'InstalledMcpKeyValue', key: string, value: string, secret: boolean, maskedPreview: string }> } } };

export type ToggleLocalMcpServerVariables = Exact<{
  id: Scalars['ID']['input'];
  enabled: Scalars['Boolean']['input'];
}>;


export type ToggleLocalMcpServer = { __typename?: 'Mutation', toggleLocalMcpServer: { __typename?: 'SaveLocalMcpServerResult', message: string, server: { __typename?: 'InstalledMcpServer', id: string, enabled: boolean } } };

export type DeleteLocalMcpServerVariables = Exact<{
  id: Scalars['ID']['input'];
}>;


export type DeleteLocalMcpServer = { __typename?: 'Mutation', deleteLocalMcpServer: { __typename?: 'DeleteLocalMcpServerResult', id: string, message: string } };

export type SyncLocalMcpServerVariables = Exact<{
  id: Scalars['ID']['input'];
  targetAgent: Scalars['String']['input'];
  targetName?: InputMaybe<Scalars['String']['input']>;
}>;


export type SyncLocalMcpServer = { __typename?: 'Mutation', syncLocalMcpServer: { __typename?: 'SaveLocalMcpServerResult', message: string, server: { __typename?: 'InstalledMcpServer', id: string, name: string, agent: string } } };

export type TestLocalMcpServerVariables = Exact<{
  id: Scalars['ID']['input'];
}>;


export type TestLocalMcpServer = { __typename?: 'Mutation', testLocalMcpServer: { __typename?: 'TestLocalMcpServerResult', ok: boolean, latencyMs: number, summary: string, detail: string } };

export type InstalledCapabilitiesVariables = Exact<{ [key: string]: never; }>;


export type InstalledCapabilities = { __typename?: 'Query', installedPlugins: Array<{ __typename?: 'InstalledPlugin', id: string, name: string, displayName: string, agent: string, enabled: boolean, version: string, source: string, description: string, tags: Array<string>, path: string, capabilities: Array<string>, skillNames: Array<string>, readme: string, updatedAt: string }>, installedSkills: Array<{ __typename?: 'InstalledSkill', id: string, name: string, description: string, source: string, tags: Array<string>, path: string, updatedAt: string, updatable: boolean, body: string, codexEnabled: boolean, dshEnabled: boolean, agyEnabled: boolean }>, installedMcpServers: Array<{ __typename?: 'InstalledMcpServer', id: string, name: string, entryId: string, agent: string, source: string, editable: boolean, enabled: boolean, transport: string, command: string, args: Array<string>, cwd: string, url: string, timeoutMs?: number | null, configPath: string, updatedAt: string, env: Array<{ __typename?: 'InstalledMcpKeyValue', key: string, value: string, secret: boolean, maskedPreview: string }>, headers: Array<{ __typename?: 'InstalledMcpKeyValue', key: string, value: string, secret: boolean, maskedPreview: string }> }> };

export type UpdateInstalledSkillVariables = Exact<{
  id: Scalars['ID']['input'];
}>;


export type UpdateInstalledSkill = { __typename?: 'Mutation', updateInstalledSkill: { __typename?: 'UpdateInstalledSkillResult', message: string, skill: { __typename?: 'InstalledSkill', id: string, name: string, description: string, source: string, tags: Array<string>, path: string, updatedAt: string, updatable: boolean, body: string, codexEnabled: boolean, dshEnabled: boolean, agyEnabled: boolean } } };

export type TasksVariables = Exact<{
  status?: InputMaybe<Scalars['String']['input']>;
  agentSlug?: InputMaybe<Scalars['String']['input']>;
  projectId?: InputMaybe<Scalars['ID']['input']>;
  archivedOnly?: InputMaybe<Scalars['Boolean']['input']>;
  from?: InputMaybe<Scalars['DateTime']['input']>;
  to?: InputMaybe<Scalars['DateTime']['input']>;
}>;


export type Tasks = { __typename?: 'Query', tasks: Array<{ __typename?: 'Task', id: string, title: string, brief: string, acceptance: string, agentSlug: string, priority: string, status: string, readOnly: boolean, useKnowledge: boolean, mode: string, projectId?: string | null, projectName?: string | null, isolationMode: string, baseBranch?: string | null, baseCommit?: string | null, branchName?: string | null, worktreePath?: string | null, worktreeStatus?: string | null, mergedCommit?: string | null, mergedAt?: string | null, planPath?: string | null, planNote?: string | null, dueAt?: string | null, createdAt: string, updatedAt: string, completedAt?: string | null, reviewNote?: string | null, reviewedAt?: string | null, archivedAt?: string | null, workflow?: { __typename?: 'TaskWorkflow', id: string, status: string, currentStep: number, version: number } | null, blocker?: { __typename?: 'TaskEnvironmentBlock', prompt: string } | null, confirmation?: { __typename?: 'TaskConfirmation', runId: string, prompt: string } | null, artifacts: Array<{ __typename?: 'TaskArtifact', id: string, kind: string, source: string, lastRunId?: string | null, availability: string, storageScope: string, projectName?: string | null, path: string, label: string, createdAt: string }>, runs: Array<{ __typename?: 'TaskRun', id: string, status: TaskRunStatus, currentStage: TaskRunStage, platform: string, mode: string, summary?: string | null, logPath?: string | null, dirtyAtDispatch: boolean, projectName?: string | null, continuationStatus?: string | null, inputTokens?: number | null, outputTokens?: number | null, cachedTokens?: number | null, startedAt: string, completedAt?: string | null, externalReference?: string | null, events: Array<{ __typename?: 'TaskEvent', id: string, eventType: string, summary: string, createdAt: string }> }> }> };

export type ActionTaskVariables = Exact<{
  id: Scalars['ID']['input'];
}>;


export type ActionTask = { __typename?: 'Query', task?: { __typename?: 'Task', id: string, title: string, brief: string, acceptance: string, agentSlug: string, priority: string, status: string, readOnly: boolean, useKnowledge: boolean, mode: string, projectId?: string | null, projectName?: string | null, isolationMode: string, baseBranch?: string | null, baseCommit?: string | null, branchName?: string | null, worktreePath?: string | null, worktreeStatus?: string | null, mergedCommit?: string | null, mergedAt?: string | null, planPath?: string | null, planNote?: string | null, dueAt?: string | null, createdAt: string, updatedAt: string, completedAt?: string | null, reviewNote?: string | null, reviewedAt?: string | null, archivedAt?: string | null, workflow?: { __typename?: 'TaskWorkflow', id: string, taskId: string, runId?: string | null, templateKey: string, templateVersion: number, definition?: Prisma.JsonValue | null, status: string, currentStep: number, version: number, reworkCount: number, note?: string | null, publicationId?: string | null, input: Prisma.JsonValue, steps: Array<{ __typename?: 'WorkflowStep', id: string, ordinal: number, key: string, name: string, kind: string, agentSlug: string, status: string, attemptCount: number, attempts: Array<{ __typename?: 'WorkflowAttempt', id: string, number: number, status: string, sessionId?: string | null, logPath?: string | null, startedAt: string, finishedAt?: string | null, error?: string | null, artifactId?: string | null, contentHash?: string | null, inputTokens?: number | null, outputTokens?: number | null, cachedTokens?: number | null, output?: Prisma.JsonValue | null }> }> } | null, blocker?: { __typename?: 'TaskEnvironmentBlock', prompt: string } | null, confirmation?: { __typename?: 'TaskConfirmation', runId: string, prompt: string } | null, artifacts: Array<{ __typename?: 'TaskArtifact', id: string, kind: string, source: string, lastRunId?: string | null, availability: string, storageScope: string, projectName?: string | null, path: string, label: string, createdAt: string }>, runs: Array<{ __typename?: 'TaskRun', id: string, status: TaskRunStatus, currentStage: TaskRunStage, platform: string, mode: string, summary?: string | null, logPath?: string | null, dirtyAtDispatch: boolean, projectName?: string | null, continuationStatus?: string | null, inputTokens?: number | null, outputTokens?: number | null, cachedTokens?: number | null, startedAt: string, completedAt?: string | null, externalReference?: string | null, events: Array<{ __typename?: 'TaskEvent', id: string, eventType: string, summary: string, createdAt: string }> }> } | null };

export type ApprovalPlanVariables = Exact<{
  taskId: Scalars['ID']['input'];
  planPath?: InputMaybe<Scalars['String']['input']>;
}>;


export type ApprovalPlan = { __typename?: 'Query', taskPlanContent: string };

export type CreateTaskVariables = Exact<{
  input: CreateTaskInput;
}>;


export type CreateTask = { __typename?: 'Mutation', createTask: { __typename?: 'Task', id: string } };

export type UpdateTaskVariables = Exact<{
  id: Scalars['ID']['input'];
  input: UpdateTaskInput;
}>;


export type UpdateTask = { __typename?: 'Mutation', updateTask: { __typename?: 'Task', id: string } };

export type DispatchTaskVariables = Exact<{
  id: Scalars['ID']['input'];
  tool?: InputMaybe<Scalars['String']['input']>;
  note?: InputMaybe<Scalars['String']['input']>;
}>;


export type DispatchTask = { __typename?: 'Mutation', dispatchTask: { __typename?: 'Task', id: string, status: string } };

export type ConfirmTaskContinuationVariables = Exact<{
  id: Scalars['ID']['input'];
  runId: Scalars['ID']['input'];
  note?: InputMaybe<Scalars['String']['input']>;
}>;


export type ConfirmTaskContinuation = { __typename?: 'Mutation', confirmTaskContinuation: { __typename?: 'Task', id: string, status: string } };

export type CancelTaskVariables = Exact<{
  id: Scalars['ID']['input'];
  version?: InputMaybe<Scalars['Int']['input']>;
}>;


export type CancelTask = { __typename?: 'Mutation', cancelTask: { __typename?: 'Task', id: string } };

export type TaskPrecheckVariables = Exact<{
  id: Scalars['ID']['input'];
}>;


export type TaskPrecheck = { __typename?: 'Query', taskPrecheck: { __typename?: 'TaskPrecheck', warnings: Array<string>, expectedPaths: Array<string>, environment: { __typename?: 'TaskEnvironment', ready: boolean, checks: Array<{ __typename?: 'TaskEnvironmentCheck', key: string, label: string, status: string, detail: string, remedy: string }> } } };

export type RetryTaskEnvironmentVariables = Exact<{
  id: Scalars['ID']['input'];
}>;


export type RetryTaskEnvironment = { __typename?: 'Mutation', retryTaskEnvironment: { __typename?: 'Task', id: string, status: string } };

export type RefreshTaskVariables = Exact<{
  id: Scalars['ID']['input'];
}>;


export type RefreshTask = { __typename?: 'Mutation', refreshTask: { __typename?: 'Task', id: string, status: string } };

export type ReviewTaskVariables = Exact<{
  id: Scalars['ID']['input'];
  decision: Scalars['String']['input'];
  note?: InputMaybe<Scalars['String']['input']>;
  mergeStrategy?: InputMaybe<Scalars['String']['input']>;
}>;


export type ReviewTask = { __typename?: 'Mutation', reviewTask: { __typename?: 'Task', id: string, status: string, worktreeStatus?: string | null, mergedCommit?: string | null } };

export type CleanupTaskWorktreeVariables = Exact<{
  id: Scalars['ID']['input'];
  force?: InputMaybe<Scalars['Boolean']['input']>;
}>;


export type CleanupTaskWorktree = { __typename?: 'Mutation', cleanupTaskWorktree: { __typename?: 'Task', id: string, worktreeStatus?: string | null } };

export type ArchiveTaskVariables = Exact<{
  id: Scalars['ID']['input'];
}>;


export type ArchiveTask = { __typename?: 'Mutation', archiveTask: { __typename?: 'Task', id: string, archivedAt?: string | null } };

export type UnarchiveTaskVariables = Exact<{
  id: Scalars['ID']['input'];
}>;


export type UnarchiveTask = { __typename?: 'Mutation', unarchiveTask: { __typename?: 'Task', id: string, archivedAt?: string | null } };

export type ArchiveTasksVariables = Exact<{
  ids: Array<Scalars['ID']['input']> | Scalars['ID']['input'];
}>;


export type ArchiveTasks = { __typename?: 'Mutation', archiveTasks: Array<{ __typename?: 'Task', id: string, archivedAt?: string | null }> };

export type DeleteTaskVariables = Exact<{
  id: Scalars['ID']['input'];
  cleanupWorktree?: InputMaybe<Scalars['Boolean']['input']>;
}>;


export type DeleteTask = { __typename?: 'Mutation', deleteTask: boolean };

export type DeleteTasksVariables = Exact<{
  ids: Array<Scalars['ID']['input']> | Scalars['ID']['input'];
  cleanupWorktree?: InputMaybe<Scalars['Boolean']['input']>;
}>;


export type DeleteTasks = { __typename?: 'Mutation', deleteTasks: number };

export type BoardWorkspaceProjectsVariables = Exact<{ [key: string]: never; }>;


export type BoardWorkspaceProjects = { __typename?: 'Query', workspaceProjects: Array<{ __typename?: 'WorkspaceProject', id: string, key: string, name: string, defaultBranch: string, branches: Array<string>, gitValid: boolean }>, localAgentProjects: Array<{ __typename?: 'LocalAgentProject', id: string, key: string, name: string, rootPath?: string | null, platforms: Array<string> }> };

export type TaskTemplatesVariables = Exact<{ [key: string]: never; }>;


export type TaskTemplates = { __typename?: 'Query', taskTemplates: Array<{ __typename?: 'TaskTemplate', id: string, name: string, title: string, brief: string, acceptance: string, agentSlug: string, priority: string, readOnly: boolean }> };

export type CreateTaskTemplateVariables = Exact<{
  input: CreateTaskTemplateInput;
}>;


export type CreateTaskTemplate = { __typename?: 'Mutation', createTaskTemplate: { __typename?: 'TaskTemplate', id: string, name: string } };

export type UpdateTaskTemplateVariables = Exact<{
  id: Scalars['ID']['input'];
  input: UpdateTaskTemplateInput;
}>;


export type UpdateTaskTemplate = { __typename?: 'Mutation', updateTaskTemplate: { __typename?: 'TaskTemplate', id: string, name: string } };

export type DeleteTaskTemplateVariables = Exact<{
  id: Scalars['ID']['input'];
}>;


export type DeleteTaskTemplate = { __typename?: 'Mutation', deleteTaskTemplate: { __typename?: 'TaskTemplate', id: string } };

export type ReviseTaskPlanVariables = Exact<{
  id: Scalars['ID']['input'];
  note: Scalars['String']['input'];
  tool?: InputMaybe<Scalars['String']['input']>;
}>;


export type ReviseTaskPlan = { __typename?: 'Mutation', reviseTaskPlan: { __typename?: 'Task', id: string, status: string } };

export type ExecuteTaskPlanVariables = Exact<{
  id: Scalars['ID']['input'];
  tool?: InputMaybe<Scalars['String']['input']>;
  planPath: Scalars['String']['input'];
}>;


export type ExecuteTaskPlan = { __typename?: 'Mutation', executeTaskPlan: { __typename?: 'Task', id: string, status: string } };

export type DispatchTasksVariables = Exact<{
  ids: Array<Scalars['ID']['input']> | Scalars['ID']['input'];
  tool?: InputMaybe<Scalars['String']['input']>;
}>;


export type DispatchTasks = { __typename?: 'Mutation', dispatchTasks: Array<{ __typename?: 'Task', id: string, status: string }> };

export type TaskRunMessagesVariables = Exact<{
  runId: Scalars['ID']['input'];
}>;


export type TaskRunMessages = { __typename?: 'Query', taskRunMessages: Array<{ __typename?: 'TaskRunMessage', role: string, content: string, createdAt: string }> };

export type WorkspaceStatusVariables = Exact<{ [key: string]: never; }>;


export type WorkspaceStatus = { __typename?: 'Query', workspaceStatus: { __typename?: 'WorkspaceStatus', dirty: boolean, changedCount: number, artifactsRoot: string } };

export type AddTaskArtifactVariables = Exact<{
  taskId: Scalars['ID']['input'];
  input: AddTaskArtifactInput;
}>;


export type AddTaskArtifact = { __typename?: 'Mutation', addTaskArtifact: { __typename?: 'Task', id: string } };

export type RemoveTaskArtifactVariables = Exact<{
  id: Scalars['ID']['input'];
}>;


export type RemoveTaskArtifact = { __typename?: 'Mutation', removeTaskArtifact: { __typename?: 'Task', id: string } };

export type TaskRunLogVariables = Exact<{
  runId: Scalars['ID']['input'];
}>;


export type TaskRunLog = { __typename?: 'Query', taskRunLog: string };

export type TaskArtifactContentVariables = Exact<{
  id: Scalars['ID']['input'];
}>;


export type TaskArtifactContent = { __typename?: 'Query', taskArtifactContent: string };

export type TaskDetailContextVariables = Exact<{
  id: Scalars['ID']['input'];
}>;


export type TaskDetailContext = { __typename?: 'Query', taskRun?: { __typename?: 'TaskRun', id: string, taskId?: string | null, task?: { __typename?: 'Task', id: string, planPath?: string | null, isolationMode: string, branchName?: string | null, worktreeStatus?: string | null, mergedCommit?: string | null, artifacts: Array<{ __typename?: 'TaskArtifact', id: string, kind: string, path: string, label: string }> } | null } | null };

export type TaskDetailArtifactContentVariables = Exact<{
  id: Scalars['ID']['input'];
}>;


export type TaskDetailArtifactContent = { __typename?: 'Query', taskArtifactContent: string };

export type TaskDetailPlanContentVariables = Exact<{
  taskId: Scalars['ID']['input'];
}>;


export type TaskDetailPlanContent = { __typename?: 'Query', taskPlanContent: string };

export type TaskDetailEvidenceContentVariables = Exact<{
  runId: Scalars['ID']['input'];
  path: Scalars['String']['input'];
}>;


export type TaskDetailEvidenceContent = { __typename?: 'Query', taskRunEvidenceContent: string };

export type RefreshRunVariables = Exact<{
  runId: Scalars['ID']['input'];
}>;


export type RefreshRun = { __typename?: 'Mutation', refreshRun: { __typename?: 'TaskRun', id: string, status: TaskRunStatus } };

export type ContinueRunSessionVariables = Exact<{
  runId: Scalars['ID']['input'];
  prompt: Scalars['String']['input'];
  readOnly?: InputMaybe<Scalars['Boolean']['input']>;
}>;


export type ContinueRunSession = { __typename?: 'Mutation', continueRunSession: { __typename?: 'Task', id: string, status: string } };

export type CancelTaskFromDetailVariables = Exact<{
  id: Scalars['ID']['input'];
}>;


export type CancelTaskFromDetail = { __typename?: 'Mutation', cancelTask: { __typename?: 'Task', id: string, status: string } };

export type TaskWorktreeDiffVariables = Exact<{
  taskId: Scalars['ID']['input'];
}>;


export type TaskWorktreeDiff = { __typename?: 'Query', taskWorktreeDiff?: { __typename?: 'TaskWorktreeDiff', taskId: string, projectName: string, repoPath: string, baseBranch: string, baseCommit: string, branchName: string, worktreePath: string, worktreeStatus?: string | null, totalFiles: number, totalAdded: number, totalRemoved: number, files: Array<{ __typename?: 'TaskWorktreeDiffFile', path: string, status: string, added: number, removed: number, isBinary: boolean, truncated: boolean, patch: string }> } | null };

export type TaskRunKnowledgeVariables = Exact<{
  taskId: Scalars['ID']['input'];
  runId: Scalars['ID']['input'];
}>;


export type TaskRunKnowledge = { __typename?: 'Query', taskRunKnowledge: { __typename?: 'TaskKnowledge', status: string, mode?: string | null, elapsedMs?: number | null, filteredOut: number, answerAvailable: boolean, unknownCitations: Array<string>, sources: Array<{ __typename?: 'TaskKnowledgeSource', citation: string, blockId: string, documentId: string, title?: string | null, documentPath?: string | null, content?: string | null, contentHash: string, retrievedAt?: string | null, sourceUri: string, citationStatus: string }> } };

export type TaskPulseVariables = Exact<{ [key: string]: never; }>;


export type TaskPulse = { __typename?: 'Query', taskPulse: { __typename?: 'TaskPulse', awaitingReview: number, running: number, queued: number, completedToday: number, failedToday: number } };

export type TaskRuntimeDashboardVariables = Exact<{
  filter?: InputMaybe<TaskRunFilter>;
  first?: InputMaybe<Scalars['Int']['input']>;
  skip?: InputMaybe<Scalars['Int']['input']>;
  groupByThread?: InputMaybe<Scalars['Boolean']['input']>;
}>;


export type TaskRuntimeDashboard = { __typename?: 'Query', taskRuns: { __typename?: 'TaskRunConnection', totalCount: number, edges: Array<{ __typename?: 'TaskRunEdge', cursor: string, node: { __typename?: 'TaskRun', id: string, taskId?: string | null, title: string, platform: string, externalReference?: string | null, primaryAgent: string, projectKey?: string | null, projectName?: string | null, status: TaskRunStatus, currentStage: TaskRunStage, summary?: string | null, inputTokens?: number | null, outputTokens?: number | null, cachedTokens?: number | null, threadTurnCount?: number | null, threadTotalTokens?: number | null, version: number, startedAt: string, updatedAt: string, completedAt?: string | null, events: Array<{ __typename?: 'TaskEvent', id: string, sequence: number, eventType: string, status?: TaskRunStatus | null, stage: TaskRunStage, agent: string, skills: Array<string>, summary: string, evidence?: Prisma.JsonValue | null, inputTokens?: number | null, outputTokens?: number | null, cachedTokens?: number | null, modelId?: string | null, createdAt: string }> } }>, pageInfo: { __typename?: 'TaskRunPageInfo', endCursor?: string | null, hasNextPage: boolean }, statusCounts: Array<{ __typename?: 'TaskRunStatusCount', status: TaskRunStatus, count: number }>, platformCounts: Array<{ __typename?: 'TaskRunFacetCount', key: string, count: number, runningCount: number }>, projectCounts: Array<{ __typename?: 'TaskRunFacetCount', key: string, label?: string | null, count: number, runningCount: number }> }, runtimeHealth: { __typename?: 'RuntimeHealth', serverTime: string, database: { __typename?: 'RuntimeComponentHealth', status: string, message?: string | null }, realtime: { __typename?: 'RuntimeComponentHealth', status: string, message?: string | null } }, workspaceProjects: Array<{ __typename?: 'WorkspaceProject', id: string, key: string, name: string }> };

export type TaskRunsChangedVariables = Exact<{ [key: string]: never; }>;


export type TaskRunsChanged = { __typename?: 'Subscription', taskRunsChanged: { __typename?: 'TaskRun', id: string, status: TaskRunStatus, currentStage: TaskRunStage, summary?: string | null, version: number, updatedAt: string, completedAt?: string | null } };

export type TaskRuntimeDirectRunVariables = Exact<{
  id: Scalars['ID']['input'];
}>;


export type TaskRuntimeDirectRun = { __typename?: 'Query', taskRun?: { __typename?: 'TaskRun', id: string, taskId?: string | null, title: string, platform: string, externalReference?: string | null, primaryAgent: string, projectKey?: string | null, projectName?: string | null, status: TaskRunStatus, currentStage: TaskRunStage, summary?: string | null, inputTokens?: number | null, outputTokens?: number | null, cachedTokens?: number | null, version: number, startedAt: string, updatedAt: string, completedAt?: string | null, events: Array<{ __typename?: 'TaskEvent', id: string, sequence: number, eventType: string, status?: TaskRunStatus | null, stage: TaskRunStage, agent: string, skills: Array<string>, summary: string, evidence?: Prisma.JsonValue | null, inputTokens?: number | null, outputTokens?: number | null, cachedTokens?: number | null, modelId?: string | null, createdAt: string }> } | null };

export type TaskStageSourcesVariables = Exact<{
  id: Scalars['ID']['input'];
}>;


export type TaskStageSources = { __typename?: 'Query', taskRun?: { __typename?: 'TaskRun', id: string, taskId?: string | null, logPath?: string | null, task?: { __typename?: 'Task', id: string, title: string, brief: string, acceptance: string, planPath?: string | null, planNote?: string | null, reviewNote?: string | null, reviewedAt?: string | null, completedAt?: string | null, artifacts: Array<{ __typename?: 'TaskArtifact', id: string, kind: string, path: string, label: string }> } | null } | null };

export type TaskStageTraceVariables = Exact<{
  runId: Scalars['ID']['input'];
}>;


export type TaskStageTrace = { __typename?: 'Query', taskRunTrace: { __typename?: 'TaskRunTrace', turn?: number | null, source: string, truncated: boolean, messages: Array<{ __typename?: 'TaskRunMessage', role: string, content: string, createdAt: string, step?: number | null }>, tools: Array<{ __typename?: 'TaskRunTool', name: string, detail: string, result: string, resultTruncated: boolean, redacted: boolean, createdAt: string, step?: number | null }> } };

export type TaskStagePlanVariables = Exact<{
  taskId: Scalars['ID']['input'];
}>;


export type TaskStagePlan = { __typename?: 'Query', taskPlanContent: string };

export type TaskStageLogVariables = Exact<{
  runId: Scalars['ID']['input'];
}>;


export type TaskStageLog = { __typename?: 'Query', taskRunLog: string };

export type TaskStageArtifactContentVariables = Exact<{
  id: Scalars['ID']['input'];
}>;


export type TaskStageArtifactContent = { __typename?: 'Query', taskArtifactContent: string };

export type ThreadConversationTraceVariables = Exact<{
  runId: Scalars['ID']['input'];
  fullThread?: InputMaybe<Scalars['Boolean']['input']>;
}>;


export type ThreadConversationTrace = { __typename?: 'Query', taskRunTrace: { __typename?: 'TaskRunTrace', turn?: number | null, source: string, truncated: boolean, messages: Array<{ __typename?: 'TaskRunMessage', role: string, content: string, createdAt: string, step?: number | null }>, tools: Array<{ __typename?: 'TaskRunTool', name: string, detail: string, result: string, resultTruncated: boolean, redacted: boolean, createdAt: string, step?: number | null }> } };

export type TeamWeeklyReportVariables = Exact<{
  range: RuntimeTimeRange;
}>;


export type TeamWeeklyReport = { __typename?: 'Query', teamWeeklyReport: { __typename?: 'TeamWeeklyReport', from: string, to: string, generatedAt: string, totalTasks: number, completedTasks: number, failedTasks: number, cancelledTasks: number, pendingTasks: number, inputTokens: number, outputTokens: number, cachedTokens: number, totalTokens: number, totalTokenCoverage: RuntimeMetricCoverage, headline: string, delivery: { __typename?: 'TeamDeliveryStat', files: number, added: number, removed: number, coveredRuns: number, totalRuns: number, byProject: Array<{ __typename?: 'DeliveryProjectStat', projectKey?: string | null, projectName: string, files: number, added: number, removed: number, coveredRuns: number, totalRuns: number, byDirectory: Array<{ __typename?: 'DeliveryDirectoryStat', directory: string, files: number, added: number, removed: number }>, uncategorized: { __typename?: 'DeliveryStat', files: number, added: number, removed: number } }>, byDirectory: Array<{ __typename?: 'DeliveryDirectoryStat', directory: string, files: number, added: number, removed: number }>, uncategorized: { __typename?: 'DeliveryStat', files: number, added: number, removed: number } }, contributions: Array<{ __typename?: 'WeeklyAgentContribution', agent: string, workCount: number, trackedWorkCount: number, totalTokens: number, tokenCoverage: RuntimeMetricCoverage }>, byPlatform: Array<{ __typename?: 'WeeklyBreakdownStat', key: string, label: string, threadCount: number, turnCount: number, completedCount: number, failedCount: number, totalTokens: number, avgTurnsPerThread: number }>, byProject: Array<{ __typename?: 'WeeklyBreakdownStat', key: string, label: string, threadCount: number, turnCount: number, completedCount: number, failedCount: number, totalTokens: number, avgTurnsPerThread: number }>, dailyTrend: Array<{ __typename?: 'WeeklyDailyTrend', date: string, threadCount: number, turnCount: number, totalTokens: number }>, completed: Array<{ __typename?: 'WeeklyTaskItem', id: string, title: string, primaryAgent: string, status: TaskRunStatus, currentStage: TaskRunStage, summary?: string | null, updatedAt: string }>, failures: Array<{ __typename?: 'WeeklyTaskItem', id: string, title: string, primaryAgent: string, status: TaskRunStatus, currentStage: TaskRunStage, summary?: string | null, updatedAt: string }>, pending: Array<{ __typename?: 'WeeklyTaskItem', id: string, title: string, primaryAgent: string, status: TaskRunStatus, currentStage: TaskRunStage, summary?: string | null, updatedAt: string }> } };

export type SummaryTaskDetailVariables = Exact<{
  id: Scalars['ID']['input'];
}>;


export type SummaryTaskDetail = { __typename?: 'Query', taskRun?: { __typename?: 'TaskRun', id: string, title: string, platform: string, externalReference?: string | null, primaryAgent: string, status: TaskRunStatus, currentStage: TaskRunStage, summary?: string | null, version: number, startedAt: string, updatedAt: string, completedAt?: string | null, events: Array<{ __typename?: 'TaskEvent', id: string, sequence: number, eventType: string, status?: TaskRunStatus | null, stage: TaskRunStage, agent: string, skills: Array<string>, summary: string, evidence?: Prisma.JsonValue | null, inputTokens?: number | null, outputTokens?: number | null, cachedTokens?: number | null, modelId?: string | null, createdAt: string }> } | null };

export type WorkflowTemplatesVariables = Exact<{ [key: string]: never; }>;


export type WorkflowTemplates = { __typename?: 'Query', workflowTemplates: Array<{ __typename?: 'WorkflowTemplate', key: string, name: string, version: number, steps: Array<{ __typename?: 'WorkflowTemplateStep', key: string, name: string, agentSlug: string }> }> };

export type CreateWorkflowTaskVariables = Exact<{
  input: CreateWorkflowTaskInput;
}>;


export type CreateWorkflowTask = { __typename?: 'Mutation', createWorkflowTask: { __typename?: 'Task', id: string, workflow?: { __typename?: 'TaskWorkflow', version: number } | null } };

export type StartWorkflowVariables = Exact<{
  taskId: Scalars['ID']['input'];
  version: Scalars['Int']['input'];
  tool?: InputMaybe<Scalars['String']['input']>;
}>;


export type StartWorkflow = { __typename?: 'Mutation', startWorkflow: { __typename?: 'Task', id: string } };

export type RetryWorkflowStepVariables = Exact<{
  taskId: Scalars['ID']['input'];
  version: Scalars['Int']['input'];
  note?: InputMaybe<Scalars['String']['input']>;
  sourceMode?: InputMaybe<Scalars['String']['input']>;
  target?: InputMaybe<Scalars['String']['input']>;
}>;


export type RetryWorkflowStep = { __typename?: 'Mutation', retryWorkflowStep: { __typename?: 'Task', id: string } };

export type CompleteWorkflowVariables = Exact<{
  taskId: Scalars['ID']['input'];
  version: Scalars['Int']['input'];
  note?: InputMaybe<Scalars['String']['input']>;
}>;


export type CompleteWorkflow = { __typename?: 'Mutation', completeWorkflow: { __typename?: 'Task', id: string } };

export type AdvanceHumanStepVariables = Exact<{
  taskId: Scalars['ID']['input'];
  version: Scalars['Int']['input'];
  note?: InputMaybe<Scalars['String']['input']>;
}>;


export type AdvanceHumanStep = { __typename?: 'Mutation', advanceHumanStep: { __typename?: 'Task', id: string } };

export type AllWorkflowTemplatesVariables = Exact<{ [key: string]: never; }>;


export type AllWorkflowTemplates = { __typename?: 'Query', allWorkflowTemplates: Array<{ __typename?: 'WorkflowTemplate', key: string, version: number, name: string, description?: string | null, alias?: string | null, defaultTool?: string | null, readOnly?: boolean | null, enabled?: boolean | null, builtin?: boolean | null, steps: Array<{ __typename?: 'WorkflowTemplateStep', key: string, name: string, kind: string, agentSlug: string, prompt?: string | null, inputFrom?: Array<string> | null }> }> };

export type SaveWorkflowTemplateVariables = Exact<{
  input: SaveWorkflowTemplateInput;
}>;


export type SaveWorkflowTemplate = { __typename?: 'Mutation', saveWorkflowTemplate: { __typename?: 'WorkflowTemplate', key: string, version: number, name: string, enabled?: boolean | null } };

export type DeleteWorkflowTemplateVariables = Exact<{
  key: Scalars['String']['input'];
}>;


export type DeleteWorkflowTemplate = { __typename?: 'Mutation', deleteWorkflowTemplate: boolean };

export type DraftWorkflowTemplateVariables = Exact<{
  prompt: Scalars['String']['input'];
}>;


export type DraftWorkflowTemplate = { __typename?: 'Mutation', draftWorkflowTemplate: { __typename?: 'WorkflowTemplate', key: string, name: string, description?: string | null, alias?: string | null, defaultTool?: string | null, enabled?: boolean | null, steps: Array<{ __typename?: 'WorkflowTemplateStep', key: string, name: string, kind: string, agentSlug: string, prompt?: string | null, inputFrom?: Array<string> | null }> } };

export type WorkspaceProjectsVariables = Exact<{ [key: string]: never; }>;


export type WorkspaceProjects = { __typename?: 'Query', workspaceProjects: Array<{ __typename?: 'WorkspaceProject', id: string, key: string, name: string, repoPath: string, defaultBranch: string, symlinkPaths: Array<string>, isBuiltin: boolean, gitValid: boolean, currentBranch: string, branches: Array<string>, dirty: boolean, changedCount: number, activeWorktreeCount: number, gitError?: string | null }> };

export type ProbeGitRepositoryVariables = Exact<{
  repoPath: Scalars['String']['input'];
}>;


export type ProbeGitRepository = { __typename?: 'Query', probeGitRepository: { __typename?: 'GitRepoProbe', valid: boolean, resolvedPath: string, currentBranch: string, defaultBranch: string, branches: Array<string>, dirty: boolean, changedCount: number, error?: string | null } };

export type CreateWorkspaceProjectVariables = Exact<{
  input: CreateWorkspaceProjectInput;
}>;


export type CreateWorkspaceProject = { __typename?: 'Mutation', createWorkspaceProject: { __typename?: 'WorkspaceProject', id: string, name: string } };

export type UpdateWorkspaceProjectVariables = Exact<{
  id: Scalars['ID']['input'];
  input: UpdateWorkspaceProjectInput;
}>;


export type UpdateWorkspaceProject = { __typename?: 'Mutation', updateWorkspaceProject: { __typename?: 'WorkspaceProject', id: string, name: string } };

export type DeleteWorkspaceProjectVariables = Exact<{
  id: Scalars['ID']['input'];
}>;


export type DeleteWorkspaceProject = { __typename?: 'Mutation', deleteWorkspaceProject: { __typename?: 'WorkspaceProject', id: string } };

export type AgentRuntimeStatusesVariables = Exact<{
  overviewRange?: InputMaybe<RuntimeTimeRange>;
}>;


export type AgentRuntimeStatuses = { __typename?: 'Query', taskRuns: { __typename?: 'TaskRunConnection', edges: Array<{ __typename?: 'TaskRunEdge', node: { __typename?: 'TaskRun', id: string, title: string, platform: string, externalReference?: string | null, primaryAgent: string, status: TaskRunStatus, currentStage: TaskRunStage, updatedAt: string } }> }, teamRuntimeOverview: { __typename?: 'TeamRuntimeOverview', totalWorkCount: number, totalTaskCount: number, trackedWorkCount: number, inputTokens: number, outputTokens: number, cachedTokens: number, totalTokens: number, inputTokenCoverage: RuntimeMetricCoverage, outputTokenCoverage: RuntimeMetricCoverage, cachedTokenCoverage: RuntimeMetricCoverage, totalTokenCoverage: RuntimeMetricCoverage, agents: Array<{ __typename?: 'AgentRuntimeMetric', agent: string, workCount: number, trackedWorkCount: number, inputTokens: number, outputTokens: number, cachedTokens: number, totalTokens: number, inputTokenCoverage: RuntimeMetricCoverage, outputTokenCoverage: RuntimeMetricCoverage, cachedTokenCoverage: RuntimeMetricCoverage, totalTokenCoverage: RuntimeMetricCoverage, latestModelId?: string | null, firstTaskAt?: string | null, lastTaskAt?: string | null }> } };

export type AgentRuntimeChangedVariables = Exact<{ [key: string]: never; }>;


export type AgentRuntimeChanged = { __typename?: 'Subscription', taskRunsChanged: { __typename?: 'TaskRun', id: string, primaryAgent: string, status: TaskRunStatus, updatedAt: string } };

export type ActionCenterOverviewVariables = Exact<{ [key: string]: never; }>;


export type ActionCenterOverview = { __typename?: 'Query', taskRuns: { __typename?: 'TaskRunConnection', edges: Array<{ __typename?: 'TaskRunEdge', node: { __typename?: 'TaskRun', id: string, title: string, platform: string, externalReference?: string | null, primaryAgent: string, status: TaskRunStatus, summary?: string | null, taskId?: string | null, projectKey?: string | null, projectName?: string | null, updatedAt: string } }> }, recentCompletedRuns: { __typename?: 'TaskRunConnection', edges: Array<{ __typename?: 'TaskRunEdge', node: { __typename?: 'TaskRun', id: string, platform: string, externalReference?: string | null, taskId?: string | null, updatedAt: string } }> }, runtimeHealth: { __typename?: 'RuntimeHealth', database: { __typename?: 'RuntimeComponentHealth', status: string, message?: string | null }, realtime: { __typename?: 'RuntimeComponentHealth', status: string, message?: string | null } }, installedSkills: Array<{ __typename?: 'InstalledSkill', id: string, name: string, updatable: boolean }>, scenarioScheduledDigests: Array<{ __typename?: 'ScenarioScheduledDigest', id: string, taskId?: string | null, threadKey: string, scenarioName: string, actionLabel: string, title: string, status: string, tool?: string | null, agentSlug?: string | null, projectName?: string | null, summary: string, latestRunId?: string | null, createdAt: string, updatedAt: string }>, automations: Array<{ __typename?: 'AutomationItem', id: string, name: string, source: string, editable: boolean, tool: string, fallbackTool?: string | null, enabled: boolean, status: string, projectId?: string | null, projectName?: string | null, lastRunAt?: string | null, lastRunStatus?: string | null, expectedLastRunAt?: string | null, alertKind?: string | null, alertMessage?: string | null, updatedAt?: string | null, schedule: { __typename?: 'AutomationSchedule', summary: string } }>, tasks: Array<{ __typename?: 'Task', id: string, title: string, agentSlug: string, priority: string, status: string, projectId?: string | null, projectName?: string | null, updatedAt: string, reviewNote?: string | null, planPath?: string | null, workflow?: { __typename?: 'TaskWorkflow', status: string, currentStep: number, note?: string | null } | null, blocker?: { __typename?: 'TaskEnvironmentBlock', prompt: string } | null, confirmation?: { __typename?: 'TaskConfirmation', runId: string, prompt: string } | null, artifacts: Array<{ __typename?: 'TaskArtifact', id: string }>, runs: Array<{ __typename?: 'TaskRun', summary?: string | null, platform: string }> }>, workspaceProjects: Array<{ __typename?: 'WorkspaceProject', id: string, key: string, name: string, isBuiltin: boolean }> };

export type RoleEvaluationToolsVariables = Exact<{ [key: string]: never; }>;


export type RoleEvaluationTools = { __typename?: 'Query', roleEvaluationTools: Array<{ __typename?: 'RoleEvaluationTool', id: string, name: string, available: boolean, version?: string | null, reason?: string | null }> };

export type DispatchRoleEvaluationVariables = Exact<{
  input: DispatchRoleEvaluationInput;
}>;


export type DispatchRoleEvaluation = { __typename?: 'Mutation', dispatchRoleEvaluation: { __typename?: 'RoleEvaluationDispatch', id: string, agentSlug: string, agentName: string, tool: string, startedAt: string, reportPath: string, logPath: string, pid?: number | null } };

export type RoleEvaluationProbeVariables = Exact<{
  agentSlug?: InputMaybe<Scalars['String']['input']>;
}>;


export type RoleEvaluationProbe = { __typename?: 'Query', roleEvaluations: Array<{ __typename?: 'RoleEvaluation', id: string, status: string, reportPath: string, failureReason?: string | null }> };
