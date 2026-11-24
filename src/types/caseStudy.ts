export type WorkflowNodeRole = 'trigger' | 'ai' | 'router' | 'action' | 'alert';

export interface WorkflowNode {
  id: string;
  label: string;
  sublabel?: string;
  role: WorkflowNodeRole;
  col: number; // 0..4
  row: number; // 0..3
  description?: string;
  latency?: string;
}

export interface WorkflowEdge {
  from: string;
  to: string;
  label?: string;
  isLoop?: boolean;
}

export interface WorkflowGraph {
  nodes: WorkflowNode[];
  edges: WorkflowEdge[];
  telemetryLabel?: string;
}

export interface CaseStudy {
  id: string;
  title: string;
  category: string;
  short_summary: string;
  problem: string;
  architecture: string;
  tech_stack: string[];
  key_metric: string;
  results_breakdown: string;
  images: string[];
  display_order: number;
  workflowGraph?: WorkflowGraph;
  created_at?: string;
  updated_at?: string;
}

export type CaseStudyInput = Omit<
  CaseStudy,
  'id' | 'created_at' | 'updated_at' | 'display_order'
> & {
  display_order?: number;
};

export interface AuditFormPayload {
  name: string;
  email: string;
  contact: string;
  company: string;
  businessUrl: string;
  bottleneck: string;
  notes: string;
  sourcePage: string;
  submittedAt: string;
  source: string;
}
