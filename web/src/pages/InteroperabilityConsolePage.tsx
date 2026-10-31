import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  ShieldCheck,
  Network,
  Layers,
  FileCode,
  CheckCircle2,
  AlertTriangle,
  XCircle,
  RefreshCw,
  Clock,
  ArrowRightLeft,
  Building,
  Info,
  ExternalLink,
  ShieldAlert,
} from 'lucide-react';
import {
  getEdiPartners,
  getEdiTransactions,
  getEpcisEvents,
  verifyAuditIntegrity,
  getEffectiveCompliance,
  getDscsaAssessment,
  getPart11Assessment,
} from '../services/interoperabilityApi';

export function InteroperabilityConsolePage() {
  const [activeTab, setActiveTab] = useState<'readiness' | 'epcis' | 'edi' | 'audit'>('readiness');
  const [jurisdiction, setJurisdiction] = useState<string>('US_FDA');
  const [verifyingAudit, setVerifyingAudit] = useState(false);
  const [auditResult, setAuditResult] = useState<any>(null);

  // Queries
  const { data: compliancePolicy, isLoading: policyLoading, refetch: refetchPolicy } = useQuery({
    queryKey: ['compliance-policy', jurisdiction],
    queryFn: () => getEffectiveCompliance(jurisdiction),
  });

  const { data: dscsaReport, isLoading: dscsaLoading, refetch: refetchDscsa } = useQuery({
    queryKey: ['compliance-dscsa'],
    queryFn: getDscsaAssessment,
  });

  const { data: part11Report, isLoading: part11Loading, refetch: refetchPart11 } = useQuery({
    queryKey: ['compliance-part11'],
    queryFn: getPart11Assessment,
  });

  const { data: epcisEvents, isLoading: epcisLoading, refetch: refetchEpcis } = useQuery({
    queryKey: ['epcis-events'],
    queryFn: () => getEpcisEvents({ limit: 50 }),
  });

  const { data: ediPartners, isLoading: partnersLoading, refetch: refetchPartners } = useQuery({
    queryKey: ['edi-partners'],
    queryFn: getEdiPartners,
  });

  const { data: ediTransactions, isLoading: transLoading, refetch: refetchTransactions } = useQuery({
    queryKey: ['edi-transactions'],
    queryFn: getEdiTransactions,
  });

  async function handleVerifyAuditChain() {
    try {
      setVerifyingAudit(true);
      const res = await verifyAuditIntegrity();
      setAuditResult(res);
    } catch (err: any) {
      setAuditResult({
        isValid: false,
        totalRecordsChecked: 0,
        expectedMerkleRoot: 'N/A',
        discrepancyDetails: err?.message || 'Verification failed to reach backend service.',
      });
    } finally {
      setVerifyingAudit(false);
    }
  }

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-200 pb-5">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">
              Healthcare Supply-Chain Compliance & Interoperability
            </h1>
            <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-blue-100 text-blue-800">
              Phase 09 Enterprise
            </span>
          </div>
          <p className="text-sm text-slate-500 mt-1">
            GS1 Identification, EPCIS 2.0 Ledger, ANSI X12 EDI Gateway, HL7 FHIR Interoperability & Cryptographic Audit Trails.
          </p>
        </div>

        {/* Standards Badges */}
        <div className="flex flex-wrap items-center gap-1.5 text-xs">
          <span className="px-2 py-1 bg-slate-100 text-slate-700 font-mono rounded border border-slate-200">GS1 / SGTIN-96</span>
          <span className="px-2 py-1 bg-slate-100 text-slate-700 font-mono rounded border border-slate-200">EPCIS 2.0</span>
          <span className="px-2 py-1 bg-slate-100 text-slate-700 font-mono rounded border border-slate-200">ANSI X12 EDI</span>
          <span className="px-2 py-1 bg-slate-100 text-slate-700 font-mono rounded border border-slate-200">HL7 FHIR R4</span>
          <span className="px-2 py-1 bg-emerald-50 text-emerald-700 font-mono rounded border border-emerald-200">21 CFR Part 11</span>
          <span className="px-2 py-1 bg-blue-50 text-blue-700 font-mono rounded border border-blue-200">DSCSA Ready</span>
        </div>
      </div>

      {/* Navigation Tabs */}
      <div className="border-b border-slate-200">
        <nav className="flex space-x-8" aria-label="Tabs">
          <button
            onClick={() => setActiveTab('readiness')}
            className={`py-3 px-1 border-b-2 font-medium text-sm flex items-center gap-2 transition-colors ${
              activeTab === 'readiness'
                ? 'border-blue-600 text-blue-600'
                : 'border-transparent text-slate-500 hover:text-slate-700 hover:border-slate-300'
            }`}
          >
            <ShieldCheck size={18} />
            Regulatory Readiness & Policies
          </button>
          <button
            onClick={() => setActiveTab('epcis')}
            className={`py-3 px-1 border-b-2 font-medium text-sm flex items-center gap-2 transition-colors ${
              activeTab === 'epcis'
                ? 'border-blue-600 text-blue-600'
                : 'border-transparent text-slate-500 hover:text-slate-700 hover:border-slate-300'
            }`}
          >
            <Layers size={18} />
            EPCIS 2.0 Event Ledger
          </button>
          <button
            onClick={() => setActiveTab('edi')}
            className={`py-3 px-1 border-b-2 font-medium text-sm flex items-center gap-2 transition-colors ${
              activeTab === 'edi'
                ? 'border-blue-600 text-blue-600'
                : 'border-transparent text-slate-500 hover:text-slate-700 hover:border-slate-300'
            }`}
          >
            <ArrowRightLeft size={18} />
            EDI Gateway & Partners
          </button>
          <button
            onClick={() => setActiveTab('audit')}
            className={`py-3 px-1 border-b-2 font-medium text-sm flex items-center gap-2 transition-colors ${
              activeTab === 'audit'
                ? 'border-blue-600 text-blue-600'
                : 'border-transparent text-slate-500 hover:text-slate-700 hover:border-slate-300'
            }`}
          >
            <Network size={18} />
            Cryptographic Audit Verification
          </button>
        </nav>
      </div>

      {/* Tab: Regulatory Readiness & Policies */}
      {activeTab === 'readiness' && (
        <div className="space-y-6">
          {/* Statutory Scope Invariant Alert */}
          <div className="bg-amber-50 border border-amber-200 rounded-lg p-4 flex gap-3 text-sm text-amber-900">
            <Info className="text-amber-600 shrink-0 mt-0.5" size={20} />
            <div>
              <p className="font-semibold">Regulatory Scope & Non-Clinical Invariant</p>
              <p className="mt-1 text-xs text-amber-800 leading-relaxed">
                Aserona evaluates technical capability and maintains verifiable records for supply chain tracing and interoperability.
                This does not constitute turn-key legal regulatory certification (e.g. FDA DSCSA or 21 CFR Part 11).
                Aserona strictly governs logistics, batches, serialized items, supply requests, and thermal telemetry; it does not perform clinical diagnosis, dosage calculation, or medicine prescribing.
              </p>
            </div>
          </div>

          {/* Policy Profile Card */}
          <div className="bg-white border border-slate-200 rounded-lg shadow-sm p-6 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <h2 className="text-lg font-semibold text-slate-900">Active Jurisdiction Compliance Profile</h2>
                <p className="text-sm text-slate-500">
                  Controls are evaluated dynamically per tenant and target jurisdiction.
                </p>
              </div>
              <div className="flex items-center gap-3">
                <label className="text-xs font-medium text-slate-600">Jurisdiction:</label>
                <select
                  value={jurisdiction}
                  onChange={(e) => setJurisdiction(e.target.value)}
                  className="rounded-md border border-slate-300 text-xs px-2.5 py-1.5 bg-white text-slate-800 focus:outline-none focus:ring-1 focus:ring-blue-500"
                >
                  <option value="US_FDA">United States (US FDA / DSCSA)</option>
                  <option value="EU_EMA">European Union (EU EMA / FMD)</option>
                  <option value="WHO_GLOBAL">Global Health (WHO Standard)</option>
                </select>
                <button
                  onClick={() => refetchPolicy()}
                  className="p-1.5 text-slate-500 hover:text-slate-800 transition"
                  title="Refresh Policy"
                >
                  <RefreshCw size={16} />
                </button>
              </div>
            </div>

            {policyLoading ? (
              <div className="py-8 text-center text-sm text-slate-400">Loading policy...</div>
            ) : compliancePolicy ? (
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4 pt-2">
                <div className="border border-slate-100 bg-slate-50 p-3 rounded">
                  <div className="text-xs text-slate-500">Unit-Level Serialization</div>
                  <div className="mt-1 font-semibold text-sm text-slate-900">
                    {compliancePolicy.requiresUnitLevelSerialization ? (
                      <span className="text-emerald-600 flex items-center gap-1">
                        <CheckCircle2 size={14} /> Mandatory (SGTIN)
                      </span>
                    ) : (
                      <span className="text-slate-500">Optional / Standard Batch</span>
                    )}
                  </div>
                </div>

                <div className="border border-slate-100 bg-slate-50 p-3 rounded">
                  <div className="text-xs text-slate-500">Quarantine Dual Approval</div>
                  <div className="mt-1 font-semibold text-sm text-slate-900">
                    {compliancePolicy.requiresDualApprovalForQuarantineRelease ? (
                      <span className="text-emerald-600 flex items-center gap-1">
                        <CheckCircle2 size={14} /> 2-Person Sign-off
                      </span>
                    ) : (
                      <span className="text-slate-500">Single Sign-off</span>
                    )}
                  </div>
                </div>

                <div className="border border-slate-100 bg-slate-50 p-3 rounded">
                  <div className="text-xs text-slate-500">High-Value Dual Threshold</div>
                  <div className="mt-1 font-semibold text-sm text-slate-900">
                    ${Number(compliancePolicy.highValueThreshold).toLocaleString()}
                  </div>
                </div>

                <div className="border border-slate-100 bg-slate-50 p-3 rounded">
                  <div className="text-xs text-slate-500">Audit Retention Mandate</div>
                  <div className="mt-1 font-semibold text-sm text-slate-900">
                    {compliancePolicy.auditRetentionYears} Years
                  </div>
                </div>
              </div>
            ) : null}
          </div>

          {/* Readiness Scorecards */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* DSCSA Readiness */}
            <div className="bg-white border border-slate-200 rounded-lg shadow-sm p-6 space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="font-semibold text-slate-900">US DSCSA Technical Readiness</h3>
                  <p className="text-xs text-slate-500">Drug Supply Chain Security Act (Title II)</p>
                </div>
                {dscsaReport && (
                  <span className="px-3 py-1 bg-emerald-100 text-emerald-800 text-sm font-bold rounded-full">
                    {dscsaReport.technicalReadinessPercentage}% Ready
                  </span>
                )}
              </div>

              {dscsaLoading ? (
                <div className="py-6 text-center text-sm text-slate-400">Loading DSCSA assessment...</div>
              ) : dscsaReport ? (
                <div className="space-y-3 pt-2">
                  {dscsaReport.detailedAssessments.map((item, idx) => (
                    <div key={idx} className="border border-slate-100 rounded p-3 text-xs bg-slate-50/50">
                      <div className="flex items-center justify-between font-medium text-slate-800">
                        <span>{item.requirementArea}</span>
                        <span className="text-emerald-600 font-semibold text-[11px] flex items-center gap-1">
                          <CheckCircle2 size={12} /> {item.implementationStatus}
                        </span>
                      </div>
                      <div className="text-slate-500 mt-0.5">{item.standardReference}</div>
                      <div className="text-slate-600 mt-1 italic">{item.evidenceSummary}</div>
                    </div>
                  ))}
                </div>
              ) : null}
            </div>

            {/* 21 CFR Part 11 Readiness */}
            <div className="bg-white border border-slate-200 rounded-lg shadow-sm p-6 space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="font-semibold text-slate-900">FDA 21 CFR Part 11 Readiness</h3>
                  <p className="text-xs text-slate-500">Electronic Records & Electronic Signatures</p>
                </div>
                {part11Report && (
                  <span className="px-3 py-1 bg-emerald-100 text-emerald-800 text-sm font-bold rounded-full">
                    {part11Report.technicalReadinessPercentage}% Ready
                  </span>
                )}
              </div>

              {part11Loading ? (
                <div className="py-6 text-center text-sm text-slate-400">Loading Part 11 assessment...</div>
              ) : part11Report ? (
                <div className="space-y-3 pt-2">
                  {part11Report.detailedAssessments.map((item, idx) => (
                    <div key={idx} className="border border-slate-100 rounded p-3 text-xs bg-slate-50/50">
                      <div className="flex items-center justify-between font-medium text-slate-800">
                        <span>{item.requirementArea}</span>
                        <span className="text-emerald-600 font-semibold text-[11px] flex items-center gap-1">
                          <CheckCircle2 size={12} /> {item.implementationStatus}
                        </span>
                      </div>
                      <div className="text-slate-500 mt-0.5">{item.standardReference}</div>
                      <div className="text-slate-600 mt-1 italic">{item.evidenceSummary}</div>
                    </div>
                  ))}
                </div>
              ) : null}
            </div>
          </div>
        </div>
      )}

      {/* Tab: EPCIS 2.0 Event Ledger */}
      {activeTab === 'epcis' && (
        <div className="bg-white border border-slate-200 rounded-lg shadow-sm p-6 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-lg font-semibold text-slate-900">EPCIS 2.0 Supply-Chain Event Ledger</h2>
              <p className="text-sm text-slate-500">
                Standardized Core Business Vocabulary (CBV 2.0) supply-chain events captured across logistics units and serialized trade items.
              </p>
            </div>
            <button
              onClick={() => refetchEpcis()}
              className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium border border-slate-300 rounded hover:bg-slate-50 text-slate-700"
            >
              <RefreshCw size={14} /> Refresh
            </button>
          </div>

          {epcisLoading ? (
            <div className="py-12 text-center text-sm text-slate-400">Loading EPCIS events...</div>
          ) : epcisEvents && epcisEvents.length > 0 ? (
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-slate-200 text-xs">
                <thead className="bg-slate-50">
                  <tr>
                    <th className="px-3 py-2 text-left font-semibold text-slate-600">Event Time (UTC)</th>
                    <th className="px-3 py-2 text-left font-semibold text-slate-600">Event Type</th>
                    <th className="px-3 py-2 text-left font-semibold text-slate-600">Action</th>
                    <th className="px-3 py-2 text-left font-semibold text-slate-600">Business Step</th>
                    <th className="px-3 py-2 text-left font-semibold text-slate-600">Read Point (GLN)</th>
                    <th className="px-3 py-2 text-left font-semibold text-slate-600">EPC Identifiers</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {epcisEvents.map((ev) => (
                    <tr key={ev.id} className="hover:bg-slate-50/80">
                      <td className="px-3 py-2 whitespace-nowrap text-slate-600 font-mono">
                        {new Date(ev.eventTimeUtc).toLocaleString()}
                      </td>
                      <td className="px-3 py-2 whitespace-nowrap font-medium text-slate-900">
                        {ev.eventType}
                      </td>
                      <td className="px-3 py-2 whitespace-nowrap">
                        <span className={`px-2 py-0.5 rounded text-[11px] font-semibold ${
                          ev.action === 'ADD' ? 'bg-emerald-100 text-emerald-800' :
                          ev.action === 'OBSERVE' ? 'bg-blue-100 text-blue-800' : 'bg-slate-100 text-slate-800'
                        }`}>
                          {ev.action}
                        </span>
                      </td>
                      <td className="px-3 py-2 whitespace-nowrap text-slate-600 font-mono text-[11px]">
                        {ev.bizStep || 'N/A'}
                      </td>
                      <td className="px-3 py-2 whitespace-nowrap text-slate-600 font-mono">
                        {ev.readPointGln || 'N/A'}
                      </td>
                      <td className="px-3 py-2 text-slate-700 font-mono text-[11px] max-w-xs truncate" title={ev.epcListJson}>
                        {ev.epcListJson}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="py-12 text-center text-slate-400 text-sm">
              No EPCIS events recorded yet. Perform commissioning, receiving, or transfer operations to record events.
            </div>
          )}
        </div>
      )}

      {/* Tab: EDI Gateway & Partners */}
      {activeTab === 'edi' && (
        <div className="space-y-6">
          {/* Trading Partners */}
          <div className="bg-white border border-slate-200 rounded-lg shadow-sm p-6 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-lg font-semibold text-slate-900">EDI Trading Partner Directory</h2>
                <p className="text-sm text-slate-500">
                  Configured enterprise supply partners exchanging ANSI X12 856 ASN, 850 PO, and 997 FA transactions.
                </p>
              </div>
              <button
                onClick={() => refetchPartners()}
                className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium border border-slate-300 rounded hover:bg-slate-50 text-slate-700"
              >
                <RefreshCw size={14} /> Refresh
              </button>
            </div>

            {partnersLoading ? (
              <div className="py-8 text-center text-sm text-slate-400">Loading EDI partners...</div>
            ) : ediPartners && ediPartners.length > 0 ? (
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {ediPartners.map((partner) => (
                  <div key={partner.id} className="border border-slate-200 rounded-lg p-4 space-y-2 bg-slate-50/50">
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-sm text-slate-900">{partner.partnerName}</span>
                      <span className={`px-2 py-0.5 rounded text-[10px] font-semibold ${
                        partner.isActive ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-200 text-slate-600'
                      }`}>
                        {partner.isActive ? 'ACTIVE' : 'INACTIVE'}
                      </span>
                    </div>
                    <div className="text-xs text-slate-600 space-y-1 font-mono">
                      <div>Code: <span className="font-bold">{partner.partnerCode}</span></div>
                      <div>Sender ISA: {partner.isaSenderId}</div>
                      <div>Receiver ISA: {partner.isaReceiverId}</div>
                      <div>GLN: {partner.gln || 'N/A'}</div>
                      <div>Standard: {partner.standard} {partner.version}</div>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="py-8 text-center text-slate-400 text-sm">
                No active EDI trading partners configured.
              </div>
            )}
          </div>

          {/* Transactions Ledger */}
          <div className="bg-white border border-slate-200 rounded-lg shadow-sm p-6 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-base font-semibold text-slate-900">EDI Transaction Exchange Log</h3>
                <p className="text-xs text-slate-500">Inbound and outbound EDI transmissions with deterministic validation status.</p>
              </div>
              <button
                onClick={() => refetchTransactions()}
                className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium border border-slate-300 rounded hover:bg-slate-50 text-slate-700"
              >
                <RefreshCw size={14} /> Refresh
              </button>
            </div>

            {transLoading ? (
              <div className="py-8 text-center text-sm text-slate-400">Loading transactions...</div>
            ) : ediTransactions && ediTransactions.length > 0 ? (
              <div className="overflow-x-auto">
                <table className="min-w-full divide-y divide-slate-200 text-xs">
                  <thead className="bg-slate-50">
                    <tr>
                      <th className="px-3 py-2 text-left font-semibold text-slate-600">Timestamp</th>
                      <th className="px-3 py-2 text-left font-semibold text-slate-600">Partner</th>
                      <th className="px-3 py-2 text-left font-semibold text-slate-600">Set</th>
                      <th className="px-3 py-2 text-left font-semibold text-slate-600">Direction</th>
                      <th className="px-3 py-2 text-left font-semibold text-slate-600">Control #</th>
                      <th className="px-3 py-2 text-left font-semibold text-slate-600">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 font-mono">
                    {ediTransactions.map((tx) => (
                      <tr key={tx.id} className="hover:bg-slate-50">
                        <td className="px-3 py-2 text-slate-600">{new Date(tx.createdAt).toLocaleString()}</td>
                        <td className="px-3 py-2 font-bold text-slate-800">{tx.partnerCode}</td>
                        <td className="px-3 py-2 text-blue-700 font-semibold">{tx.transactionSetIdentifier}</td>
                        <td className="px-3 py-2 text-slate-600">{tx.direction}</td>
                        <td className="px-3 py-2 text-slate-800">{tx.controlNumber}</td>
                        <td className="px-3 py-2">
                          <span className={`px-2 py-0.5 rounded text-[10px] font-semibold ${
                            tx.status === 'PROCESSED' || tx.status === 'GENERATED'
                              ? 'bg-emerald-100 text-emerald-800'
                              : tx.status === 'VALIDATED'
                              ? 'bg-blue-100 text-blue-800'
                              : 'bg-rose-100 text-rose-800'
                          }`}>
                            {tx.status}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="py-8 text-center text-slate-400 text-sm">
                No EDI transactions processed yet.
              </div>
            )}
          </div>
        </div>
      )}

      {/* Tab: Cryptographic Audit Verification */}
      {activeTab === 'audit' && (
        <div className="bg-white border border-slate-200 rounded-lg shadow-sm p-6 space-y-6">
          <div>
            <h2 className="text-lg font-semibold text-slate-900">Cryptographically Verifiable Audit Trail</h2>
            <p className="text-sm text-slate-500">
              Each critical audit entry is chained with SHA-256 hash linking: H(n) = SHA-256(H(n-1) || Canonical(n)).
              This validator detects retroactive row mutations, sequence gaps, or record deletion.
            </p>
          </div>

          <div className="flex items-center gap-4">
            <button
              onClick={handleVerifyAuditChain}
              disabled={verifyingAudit}
              className="px-4 py-2 bg-blue-600 text-white rounded-md text-sm font-medium hover:bg-blue-700 transition flex items-center gap-2 disabled:opacity-50"
            >
              {verifyingAudit ? <RefreshCw className="animate-spin" size={16} /> : <ShieldCheck size={16} />}
              Verify Hash Chain Integrity
            </button>
            <span className="text-xs text-slate-500">
              Scans all sequenced hash blocks and verifies Merkle root consistency.
            </span>
          </div>

          {auditResult && (
            <div className={`p-4 rounded-lg border text-sm space-y-2 ${
              auditResult.isValid ? 'bg-emerald-50 border-emerald-200 text-emerald-900' : 'bg-rose-50 border-rose-200 text-rose-900'
            }`}>
              <div className="flex items-center gap-2 font-semibold">
                {auditResult.isValid ? (
                  <>
                    <CheckCircle2 className="text-emerald-600" size={20} />
                    Audit Hash Chain Fully Intact & Cryptographically Verified
                  </>
                ) : (
                  <>
                    <XCircle className="text-rose-600" size={20} />
                    Audit Hash Chain Verification Failure Detected
                  </>
                )}
              </div>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-2 text-xs font-mono pt-2">
                <div>Total Records Verified: <span className="font-bold">{auditResult.totalRecordsChecked}</span></div>
                <div>Last Sequence Number: <span className="font-bold">{auditResult.lastSequenceNumber}</span></div>
                <div>Timestamp: <span className="font-bold">{new Date(auditResult.verificationTimestampUtc || Date.now()).toLocaleTimeString()}</span></div>
              </div>
              <div className="text-xs font-mono break-all pt-1">
                <span className="font-semibold text-slate-700">Merkle Root:</span> {auditResult.expectedMerkleRoot}
              </div>
              {auditResult.discrepancyDetails && (
                <div className="text-xs text-rose-700 font-semibold pt-1">
                  Discrepancy Details: {auditResult.discrepancyDetails}
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
export default InteroperabilityConsolePage;

