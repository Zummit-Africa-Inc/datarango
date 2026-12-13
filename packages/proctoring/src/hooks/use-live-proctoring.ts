export function useLiveProctoring() {
  return {
    status: "unconfigured" as const,
    isConnected: false,
    limitation: "signalingServiceRequired" as const,
  };
}
