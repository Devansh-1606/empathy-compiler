export type TransformMode = "corporate_to_human" | "raw_to_professional";

export type ToneOption =
  | "Professional"
  | "Friendly"
  | "Diplomatic"
  | "Firm"
  | "Direct"
  | "Concise";

export const TONE_OPTIONS: ToneOption[] = [
  "Professional",
  "Friendly",
  "Diplomatic",
  "Firm",
  "Direct",
  "Concise",
];

export interface JargonItem {
  term: string;
  meaning: string;
}

export interface TransformResponse {
  rewritten_message: string;
  original_meaning: string;
  detected_jargon: JargonItem[];
  tone_analysis: string;
  damage_score: number;
  explanation: string;
}

export interface CaptureEventPayload {
  text: string;
  captured_from_app: boolean;
}

export interface BackendStatus {
  app_name: string;
  version: string;
  platform: string;
  ready: boolean;
  has_api_key: boolean;
}
