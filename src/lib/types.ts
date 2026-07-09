export interface PipelineJob {
  id: string;
  status: "processing" | "complete" | "failed";
  stage: string;
  originalImageUrl?: string;
  falImageUrl?: string;
  grokVidUrl?: string;
  narrationUrl?: string;
  finalVideoUrl?: string;
  script?: string;
  error?: string;
  createdAt: number;
  updatedAt: number;
  progress?: { current: number; total: number; message: string };
}