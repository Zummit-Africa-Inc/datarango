export function useAiProctoring() {
  return {
    status: "unconfigured" as const,
    isAnalyzing: false,
    limitation: "aiProviderRequired" as const,
  };
}
