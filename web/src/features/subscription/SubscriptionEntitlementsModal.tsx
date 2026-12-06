import React, { useState } from "react";
import {
  X,
  ShieldCheck,
  Zap,
  Building2,
  Users,
  Package,
  Cpu,
  Thermometer,
  Check,
  ArrowRight,
  AlertCircle,
} from "lucide-react";
import type {
  CurrentSubscription,
  PlanComparisonItem,
  SubscriptionTier,
} from "../../services/subscriptionApi";
import { subscriptionApi } from "../../services/subscriptionApi";

interface SubscriptionEntitlementsModalProps {
  isOpen: boolean;
  onClose: () => void;
  subscription: CurrentSubscription | null;
  plans: PlanComparisonItem[];
  onSubscriptionUpdated: (updated: CurrentSubscription) => void;
}

export function SubscriptionEntitlementsModal({
  isOpen,
  onClose,
  subscription,
  plans,
  onSubscriptionUpdated,
}: SubscriptionEntitlementsModalProps) {
  const [billingCycle, setBillingCycle] = useState<"monthly" | "annual">("annual");
  const [isUpgrading, setIsUpgrading] = useState(false);
  const [upgradeSuccess, setUpgradeSuccess] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  if (!isOpen || !subscription) return null;

  const currentTier = subscription.tier;
  const usage = subscription.usage;
  const entitlements = subscription.entitlements;

  async function handleUpgrade(targetTier: SubscriptionTier) {
    if (targetTier === currentTier) return;
    setIsUpgrading(true);
    setErrorMessage(null);
    setUpgradeSuccess(null);
    try {
      const updated = await subscriptionApi.upgradeSubscription({
        targetTier,
        billingCycle,
        notes: `User-selected upgrade via Organization Administration Console.`,
      });
      setUpgradeSuccess(`Successfully upgraded to ${targetTier} plan.`);
      onSubscriptionUpdated(updated);
      setTimeout(() => {
        setUpgradeSuccess(null);
      }, 4000);
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : "Failed to process upgrade request.");
    } finally {
      setIsUpgrading(false);
    }
  }

  function getUsagePercentage(used: number, max: number): number {
    if (max >= 999999) return 5;
    return Math.min(100, Math.round((used / max) * 100));
  }

  return (
    <div
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 9999,
        backgroundColor: "rgba(15, 23, 42, 0.75)",
        backdropFilter: "blur(4px)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: "16px",
      }}
      role="dialog"
      aria-modal="true"
      aria-labelledby="subscription-modal-title"
    >
      <div
        style={{
          backgroundColor: "#ffffff",
          borderRadius: "16px",
          boxShadow: "0 25px 50px -12px rgba(0, 0, 0, 0.25)",
          width: "100%",
          maxWidth: "1100px",
          maxHeight: "90vh",
          overflowY: "auto",
          border: "1px solid #e2e8f0",
          display: "flex",
          flexDirection: "column",
        }}
      >
        {/* Header */}
        <div
          style={{
            padding: "24px 28px",
            borderBottom: "1px solid #e2e8f0",
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            backgroundColor: "#f8fafc",
            borderTopLeftRadius: "16px",
            borderTopRightRadius: "16px",
          }}
        >
          <div>
            <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
              <span
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  justifyContent: "center",
                  width: "36px",
                  height: "36px",
                  borderRadius: "8px",
                  backgroundColor: "#0d9488",
                  color: "#ffffff",
                }}
              >
                <Zap size={20} />
              </span>
              <div>
                <h2
                  id="subscription-modal-title"
                  style={{ margin: 0, fontSize: "1.25rem", fontWeight: 700, color: "#0f172a" }}
                >
                  Organization Plan & Commercial Entitlements
                </h2>
                <p style={{ margin: "2px 0 0", fontSize: "0.875rem", color: "#64748b" }}>
                  {subscription.organizationName} • Active Tier:{" "}
                  <strong style={{ color: "#0d9488" }}>{subscription.tierDisplayName}</strong>
                </p>
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            style={{
              background: "transparent",
              border: "none",
              cursor: "pointer",
              padding: "8px",
              borderRadius: "8px",
              color: "#64748b",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
            }}
            aria-label="Close"
          >
            <X size={20} />
          </button>
        </div>

        {/* Content Body */}
        <div style={{ padding: "28px" }}>
          {upgradeSuccess && (
            <div
              style={{
                marginBottom: "20px",
                padding: "12px 16px",
                borderRadius: "8px",
                backgroundColor: "#ecfdf5",
                border: "1px solid #a7f3d0",
                color: "#065f46",
                display: "flex",
                alignItems: "center",
                gap: "8px",
                fontSize: "0.875rem",
              }}
            >
              <Check size={16} />
              <span>{upgradeSuccess}</span>
            </div>
          )}

          {errorMessage && (
            <div
              style={{
                marginBottom: "20px",
                padding: "12px 16px",
                borderRadius: "8px",
                backgroundColor: "#fef2f2",
                border: "1px solid #fecaca",
                color: "#991b1b",
                display: "flex",
                alignItems: "center",
                gap: "8px",
                fontSize: "0.875rem",
              }}
            >
              <AlertCircle size={16} />
              <span>{errorMessage}</span>
            </div>
          )}

          {/* Real-Time Entitlement Usage Meters */}
          <div style={{ marginBottom: "32px" }}>
            <h3
              style={{
                fontSize: "0.9375rem",
                fontWeight: 600,
                color: "#334155",
                marginBottom: "12px",
                textTransform: "uppercase",
                letterSpacing: "0.05em",
              }}
            >
              Current Capacity & Usage Meters
            </h3>

            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))",
                gap: "16px",
              }}
            >
              {/* Facilities Meter */}
              <div
                style={{
                  padding: "16px",
                  borderRadius: "12px",
                  backgroundColor: "#f8fafc",
                  border: "1px solid #e2e8f0",
                }}
              >
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "8px" }}>
                  <span style={{ fontSize: "0.8125rem", color: "#64748b", display: "flex", alignItems: "center", gap: "6px" }}>
                    <Building2 size={15} color="#0d9488" /> Facilities
                  </span>
                  <span style={{ fontSize: "0.8125rem", fontWeight: 700, color: "#0f172a" }}>
                    {usage.currentFacilitiesCount} / {entitlements.maxFacilities >= 999999 ? "∞" : entitlements.maxFacilities}
                  </span>
                </div>
                <div style={{ height: "6px", backgroundColor: "#e2e8f0", borderRadius: "3px", overflow: "hidden" }}>
                  <div
                    style={{
                      height: "100%",
                      width: `${getUsagePercentage(usage.currentFacilitiesCount, entitlements.maxFacilities)}%`,
                      backgroundColor: "#0d9488",
                      borderRadius: "3px",
                    }}
                  />
                </div>
              </div>

              {/* Staff Accounts Meter */}
              <div
                style={{
                  padding: "16px",
                  borderRadius: "12px",
                  backgroundColor: "#f8fafc",
                  border: "1px solid #e2e8f0",
                }}
              >
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "8px" }}>
                  <span style={{ fontSize: "0.8125rem", color: "#64748b", display: "flex", alignItems: "center", gap: "6px" }}>
                    <Users size={15} color="#0284c7" /> Staff Users
                  </span>
                  <span style={{ fontSize: "0.8125rem", fontWeight: 700, color: "#0f172a" }}>
                    {usage.currentUsersCount} / {entitlements.maxUsers >= 999999 ? "∞" : entitlements.maxUsers}
                  </span>
                </div>
                <div style={{ height: "6px", backgroundColor: "#e2e8f0", borderRadius: "3px", overflow: "hidden" }}>
                  <div
                    style={{
                      height: "100%",
                      width: `${getUsagePercentage(usage.currentUsersCount, entitlements.maxUsers)}%`,
                      backgroundColor: "#0284c7",
                      borderRadius: "3px",
                    }}
                  />
                </div>
              </div>

              {/* Managed Products Meter */}
              <div
                style={{
                  padding: "16px",
                  borderRadius: "12px",
                  backgroundColor: "#f8fafc",
                  border: "1px solid #e2e8f0",
                }}
              >
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "8px" }}>
                  <span style={{ fontSize: "0.8125rem", color: "#64748b", display: "flex", alignItems: "center", gap: "6px" }}>
                    <Package size={15} color="#7c3aed" /> Catalog SKUs
                  </span>
                  <span style={{ fontSize: "0.8125rem", fontWeight: 700, color: "#0f172a" }}>
                    {usage.currentProductsCount} / {entitlements.maxProducts >= 999999 ? "∞" : entitlements.maxProducts}
                  </span>
                </div>
                <div style={{ height: "6px", backgroundColor: "#e2e8f0", borderRadius: "3px", overflow: "hidden" }}>
                  <div
                    style={{
                      height: "100%",
                      width: `${getUsagePercentage(usage.currentProductsCount, entitlements.maxProducts)}%`,
                      backgroundColor: "#7c3aed",
                      borderRadius: "3px",
                    }}
                  />
                </div>
              </div>

              {/* Advisory AI Queries Meter */}
              <div
                style={{
                  padding: "16px",
                  borderRadius: "12px",
                  backgroundColor: "#f8fafc",
                  border: "1px solid #e2e8f0",
                }}
              >
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "8px" }}>
                  <span style={{ fontSize: "0.8125rem", color: "#64748b", display: "flex", alignItems: "center", gap: "6px" }}>
                    <Cpu size={15} color="#ea580c" /> AI Queries/Mo
                  </span>
                  <span style={{ fontSize: "0.8125rem", fontWeight: 700, color: "#0f172a" }}>
                    {usage.currentAiQueriesCount} / {entitlements.maxMonthlyAiQueries >= 999999 ? "∞" : entitlements.maxMonthlyAiQueries}
                  </span>
                </div>
                <div style={{ height: "6px", backgroundColor: "#e2e8f0", borderRadius: "3px", overflow: "hidden" }}>
                  <div
                    style={{
                      height: "100%",
                      width: `${getUsagePercentage(usage.currentAiQueriesCount, entitlements.maxMonthlyAiQueries)}%`,
                      backgroundColor: "#ea580c",
                      borderRadius: "3px",
                    }}
                  />
                </div>
              </div>

              {/* IoT Cold-Chain Sensors Meter */}
              <div
                style={{
                  padding: "16px",
                  borderRadius: "12px",
                  backgroundColor: "#f8fafc",
                  border: "1px solid #e2e8f0",
                }}
              >
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "8px" }}>
                  <span style={{ fontSize: "0.8125rem", color: "#64748b", display: "flex", alignItems: "center", gap: "6px" }}>
                    <Thermometer size={15} color="#059669" /> IoT Sensors
                  </span>
                  <span style={{ fontSize: "0.8125rem", fontWeight: 700, color: "#0f172a" }}>
                    {usage.currentSensorsCount} / {entitlements.maxColdChainSensors >= 999999 ? "∞" : entitlements.maxColdChainSensors}
                  </span>
                </div>
                <div style={{ height: "6px", backgroundColor: "#e2e8f0", borderRadius: "3px", overflow: "hidden" }}>
                  <div
                    style={{
                      height: "100%",
                      width: `${getUsagePercentage(usage.currentSensorsCount, entitlements.maxColdChainSensors)}%`,
                      backgroundColor: "#059669",
                      borderRadius: "3px",
                    }}
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Billing Cycle Toggle */}
          <div style={{ display: "flex", justifyContent: "center", alignItems: "center", gap: "12px", marginBottom: "28px" }}>
            <span style={{ fontSize: "0.875rem", fontWeight: billingCycle === "monthly" ? 700 : 500, color: billingCycle === "monthly" ? "#0f172a" : "#64748b" }}>
              Monthly Billing
            </span>
            <button
              type="button"
              onClick={() => setBillingCycle(b => b === "monthly" ? "annual" : "monthly")}
              style={{
                width: "48px",
                height: "26px",
                borderRadius: "13px",
                backgroundColor: "#0d9488",
                border: "none",
                cursor: "pointer",
                position: "relative",
                padding: "2px",
                transition: "background-color 0.2s",
              }}
              aria-label="Toggle Billing Cycle"
            >
              <div
                style={{
                  width: "22px",
                  height: "22px",
                  borderRadius: "50%",
                  backgroundColor: "#ffffff",
                  position: "absolute",
                  top: "2px",
                  left: billingCycle === "annual" ? "24px" : "2px",
                  transition: "left 0.2s ease-in-out",
                  boxShadow: "0 1px 3px rgba(0,0,0,0.2)",
                }}
              />
            </button>
            <span style={{ fontSize: "0.875rem", fontWeight: billingCycle === "annual" ? 700 : 500, color: billingCycle === "annual" ? "#0f172a" : "#64748b" }}>
              Annual Billing <span style={{ color: "#0d9488", fontWeight: 700 }}>(Save ~17%)</span>
            </span>
          </div>

          {/* Plan Comparison Grid */}
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(230px, 1fr))",
              gap: "20px",
              marginBottom: "32px",
            }}
          >
            {plans.map((plan) => {
              const isCurrent = plan.tier === currentTier;
              const price = billingCycle === "annual" ? Math.round(plan.priceAnnual / 12) : plan.priceMonthly;

              return (
                <div
                  key={plan.tier}
                  style={{
                    borderRadius: "14px",
                    border: isCurrent ? "2px solid #0d9488" : "1px solid #cbd5e1",
                    backgroundColor: isCurrent ? "#f0fdfa" : "#ffffff",
                    padding: "22px",
                    display: "flex",
                    flexDirection: "column",
                    position: "relative",
                    boxShadow: isCurrent ? "0 10px 15px -3px rgba(13, 148, 136, 0.1)" : "none",
                  }}
                >
                  {isCurrent && (
                    <span
                      style={{
                        position: "absolute",
                        top: "-10px",
                        left: "50%",
                        transform: "translateX(-50%)",
                        backgroundColor: "#0d9488",
                        color: "#ffffff",
                        fontSize: "0.6875rem",
                        fontWeight: 700,
                        padding: "2px 10px",
                        borderRadius: "10px",
                        textTransform: "uppercase",
                        letterSpacing: "0.05em",
                      }}
                    >
                      Current Plan
                    </span>
                  )}

                  <h4 style={{ margin: "0 0 6px", fontSize: "1.125rem", fontWeight: 700, color: "#0f172a" }}>
                    {plan.name}
                  </h4>
                  <p style={{ margin: "0 0 16px", fontSize: "0.8125rem", color: "#64748b", minHeight: "38px" }}>
                    {plan.description}
                  </p>

                  <div style={{ marginBottom: "20px" }}>
                    <span style={{ fontSize: "1.75rem", fontWeight: 800, color: "#0f172a" }}>
                      ${price}
                    </span>
                    <span style={{ fontSize: "0.8125rem", color: "#64748b" }}> / month</span>
                  </div>

                  <ul style={{ listStyle: "none", padding: 0, margin: "0 0 24px", flex: 1 }}>
                    {plan.highlightFeatures.map((feat, i) => (
                      <li
                        key={i}
                        style={{
                          display: "flex",
                          alignItems: "flex-start",
                          gap: "8px",
                          fontSize: "0.8125rem",
                          color: "#334155",
                          marginBottom: "8px",
                        }}
                      >
                        <Check size={14} color="#0d9488" style={{ marginTop: "2px", flexShrink: 0 }} />
                        <span>{feat}</span>
                      </li>
                    ))}
                  </ul>

                  <button
                    type="button"
                    onClick={() => void handleUpgrade(plan.tier)}
                    disabled={isCurrent || isUpgrading}
                    style={{
                      width: "100%",
                      padding: "10px 16px",
                      borderRadius: "8px",
                      fontSize: "0.875rem",
                      fontWeight: 600,
                      cursor: isCurrent ? "default" : "pointer",
                      border: "none",
                      backgroundColor: isCurrent ? "#cbd5e1" : "#0d9488",
                      color: isCurrent ? "#475569" : "#ffffff",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      gap: "6px",
                      transition: "background-color 0.15s",
                    }}
                  >
                    {isCurrent ? (
                      "Active Plan"
                    ) : (
                      <>
                        Upgrade <ArrowRight size={14} />
                      </>
                    )}
                  </button>
                </div>
              );
            })}
          </div>

          {/* Inviolable Healthcare Protections Banner */}
          <div
            style={{
              padding: "16px 20px",
              borderRadius: "12px",
              backgroundColor: "#f8fafc",
              border: "1px solid #e2e8f0",
              display: "flex",
              alignItems: "flex-start",
              gap: "12px",
            }}
          >
            <ShieldCheck size={20} color="#0d9488" style={{ flexShrink: 0, marginTop: "2px" }} />
            <div style={{ fontSize: "0.8125rem", color: "#475569", lineHeight: "1.45" }}>
              <strong style={{ color: "#0f172a" }}>Aserona Healthcare Customer Protection Commitment:</strong>
              <br />
              • Essential product safety, batch tracking, and lot recall containment are <strong>never paywalled</strong>.
              <br />
              • Basic Free accounts never expire and require no credit card to register.
              <br />
              • Account downgrades preserve 100% of your historical clinical records in read-only format with free CSV/JSON export.
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
