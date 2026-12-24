import { createResearchWorkflow } from 'src/lib/workflowRuntime'

export {
  advanceHumanStep,
  allWorkflowTemplates,
  completeWorkflow,
  deleteWorkflowTemplate,
  draftWorkflowTemplate,
  retryWorkflowStep,
  saveWorkflowTemplate,
  startWorkflow,
  workflowTemplates,
} from 'src/lib/workflowRuntime'
export const createWorkflowTask = ({ input }) => createResearchWorkflow(input)
