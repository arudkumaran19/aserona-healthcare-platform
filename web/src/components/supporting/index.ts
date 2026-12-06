/**
 * Milestone 3 Supporting Components (Requirement R5)
 * Central export index for all 9 supporting domain components and their types.
 */

// 1. Agent Activity & Orchestration Panel
export { AgentActivityPanel, type AgentActivityPanelProps, type WorkflowStatusType } from './AgentActivityPanel';

// 2. Recommendation & Governed Evidence Panel
export {
  RecommendationEvidencePanel,
  type RecommendationEvidencePanelProps,
} from './RecommendationEvidencePanel';

// 3. Approval Workspace & Dual-Signature Command Center
export { ApprovalWorkspace, type ApprovalWorkspaceProps } from './ApprovalWorkspace';

// 4. Document Governance & PGVector Registry Panel
export {
  DocumentGovernancePanel,
  type DocumentGovernancePanelProps,
} from './DocumentGovernancePanel';

// 5. Recall Acknowledgement & Reverse Logistics Panel
export {
  RecallAcknowledgementPanel,
  type RecallAcknowledgementPanelProps,
} from './RecallAcknowledgementPanel';

// 6. Cold Chain Excursion Incident Panel
export {
  ColdChainIncidentPanel,
  type ColdChainIncidentPanelProps,
} from './ColdChainIncidentPanel';

// 7. Supplier Performance & OTIF Table
export {
  SupplierPerformanceTable,
  type SupplierPerformanceTableProps,
} from './SupplierPerformanceTable';

// 8. Integration & Service Health Panel
export {
  IntegrationHealthPanel,
  type IntegrationHealthPanelProps,
} from './IntegrationHealthPanel';

// 9. Scenario Comparison & What-If Simulation Panel
export {
  ScenarioComparisonPanel,
  type ScenarioComparisonPanelProps,
} from './ScenarioComparisonPanel';
