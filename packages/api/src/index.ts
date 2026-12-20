/**
 * @datarango/api — the only package allowed to call the gateway
 * (FRONTEND-HANDOFF §3): typed client, useApi hooks, provider.
 * OpenAPI-generated types and MSW mocks arrive with the backend contract.
 */
export { ApiError, createClient } from "./client";
export type { ApiClient, ClientConfig, Problem, RequestOptions } from "./client";
export { configureApi, getApi } from "./configure";
export { connectGatewayChannel, connectGatewaySocket } from "./socket";
export type { GatewayChannel, GatewaySocketOptions } from "./socket";
export { ApiProvider, useOrgScope } from "./provider";
export {
  ApiPathScope,
  scopedClient,
  scopedPath,
  useApiPathScope,
  useScopedApi,
} from "./path-scope";
export { useApi, useApiMutation, useApiPaginated, useApiQuery } from "./use-api";
export type { CursorPage, QueryParams } from "./types";
export { uuidv7 } from "./uuid";
export { FLAGS, useFeatureFlags, useFlag, useFlagCheck, useFlagState } from "./flags";
export type { FlagKey } from "./flags";
export { useListExport } from "./use-list-export";
