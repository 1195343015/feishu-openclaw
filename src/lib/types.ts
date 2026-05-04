export interface TaskStep {
  tool: string;
  params: Record<string, unknown>;
  description: string;
}

export interface TaskPlan {
  intent: string;
  steps: TaskStep[];
}

export interface DocContent {
  title: string;
  sections: DocSection[];
}

export interface DocSection {
  heading: string;
  level: number;
  content: string;
  children?: DocSection[];
}

export interface SlideData {
  title: string;
  slides: SlidePage[];
}

export interface SlidePage {
  layout: "title" | "content" | "two-column" | "table" | "summary";
  title: string;
  bullets?: string[];
  subtitle?: string;
  tableHeaders?: string[];
  tableRows?: string[][];
}

export interface WorkflowResult {
  success: boolean;
  message: string;
  data?: Record<string, unknown>;
}
