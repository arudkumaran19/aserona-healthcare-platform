/**
 * Aserona Generative UI Integration Layer (OpenUI by Thesys)
 *
 * Provides official OpenUI Lang component library, runtime renderer,
 * and strongly typed adapters for Aserona's 6 operational archetypes.
 */

export {
  aseronaOpenUILibrary,
  OpenUIMedicineStockCard,
  OpenUIMultiFacilityCatalogueView,
  OpenUITransferLiveMap,
  OpenUIDualSignatureModal,
  OpenUIExpiryBatchTable,
  OpenUIContextualFollowUps,
} from "@/features/coordinator/intelligent-ui/openuiLibrary";

export {
  AdaptiveResponseRenderer,
  type StructuredUIResponse,
  type ResponseMetadata,
} from "@/features/coordinator/intelligent-ui/AdaptiveResponseRenderer";

