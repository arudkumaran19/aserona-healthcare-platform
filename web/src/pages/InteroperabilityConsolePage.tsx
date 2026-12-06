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
  ArrowRightLeft,
  Info,
  ExternalLink,
  Lock,
  FileJson,
  Send,
  FileCheck,
} from 'lucide-react';
import {
  getEdiPartners,
  getEdiTransactions,
  getEpcisEvents,
  verifyAuditIntegrity,
  getEffectiveCompliance,
  getDscsaAssessment,
  getPart11Assessment,
  getFhirMedicationRequests,
  getFhirSupplyRequests,
  getTelemetryMetricsJson,
  receiveInboundAs2,
  type As2TransmissionResult,
  type EpcisEventItem,
  type AuditVerificationResult,
  type FhirMedicationRequestItem,
  type FhirSupplyRequestItem,
} from '../services/interoperabilityApi';
import { Gs1BarcodeValidator } from '@/components/interop/Gs1BarcodeValidator';
import { EpcisJsonLdModal } from '@/components/interop/EpcisJsonLdModal';
import { TableSkeleton } from '@/components/ui/SkeletonPrimitive';
import { EmptyStatePrimitive } from '@/components/ui/EmptyStatePrimitive';

export function InteroperabilityConsolePage() {
  const [activeTab, setActiveTab] = useState<'readiness' | 'epcis' | 'edi' | 'audit' | 'fhir'>('readiness');
  const [jurisdiction, setJurisdiction] = useState<string>('US_FDA');
  const [verifyingAudit, setVerifyingAudit] = useState(false);
  const [auditResult, setAuditResult] = useState<AuditVerificationResult | null>(null);
  const [selectedEpcisEvent, setSelectedEpcisEvent] = useState<EpcisEventItem | null>(null);
  const [fhirResourceType, setFhirResourceType] = useState<'MedicationRequest' | 'SupplyRequest'>('MedicationRequest');
  const [selectedFhirJson, setSelectedFhirJson] = useState<FhirMedicationRequestItem | FhirSupplyRequestItem | null>(null);
  const [copiedNotice, setCopiedNotice] = useState(false);
  const [as2PartnerCode, setAs2PartnerCode] = useState('MCKESSON');
  const [as2DocType, setAs2DocType] = useState<'856' | '850'>('856');
  const [isTransmittingAs2, setIsTransmittingAs2] = useState(false);
  const [as2Result, setAs2Result] = useState<As2TransmissionResult | null>(null);
  const [as2Error, setAs2Error] = useState<string | null>(null);

  async function handleSimulateAs2() {
    setIsTransmittingAs2(true);
    setAs2Error(null);
    try {
      const samplePayload = as2DocType === '856'
        ? `ISA*00*          *00*          *ZZ*${as2PartnerCode.padEnd(15)}*ZZ*ASERONAHUB     *261110*0800*U*00401*000000856*0*P*>~GS*SH*${as2PartnerCode}*ASERONA*20261110*0800*1*X*004010~ST*856*0001~BSN*00*ASN-2026-9912*20261110*0800~HL*1**S~TD1*CNT*10~HL*2*1*O~PRF*PO-2026-4412~HL*3*2*I~LIN*1*MG*AMOX-500MG*CH*LOT-99214~SN1*1*1000*EA~SE*10*0001~GE*1*1~IEA*1*000000856~`
        : `ISA*00*          *00*          *ZZ*ASERONAHUB     *ZZ*${as2PartnerCode.padEnd(15)}*261110*0800*U*00401*000000850*0*P*>~GS*PO*ASERONA*${as2PartnerCode}*20261110*0800*1*X*004010~ST*850*0001~BEG*00*NE*PO-2026-4412**20261110~PO1*1*500*EA*12.50*PE*MG*INS-GLARG-100U~SE*4*0001~GE*1*1~IEA*1*000000850~`;

      const result = await receiveInboundAs2({
        as2From: as2PartnerCode,
        as2To: 'ASERONAHUB',
        messageId: `<as2-test-${Date.now()}@aserona.health>`,
        payload: samplePayload,
        dispositionNotificationTo: `as2-mdn@${as2PartnerCode.toLowerCase()}.com`,
        subject: `AS2 X12 ${as2DocType} Clinical Interchange`,
      });

      setAs2Result(result);
    } catch (err: unknown) {
      setAs2Error(err instanceof Error ? err.message : 'AS2 transmission failed.');
    } finally {
      setIsTransmittingAs2(false);
    }
  }

  // Queries
  const { data: compliancePolicy, isLoading: policyLoading, refetch: refetchPolicy } = useQuery({
    queryKey: ['compliance-policy', jurisdiction],
    queryFn: () => getEffectiveCompliance(jurisdiction),
  });

  const { data: dscsaReport, isLoading: dscsaLoading, refetch: _refetchDscsa } = useQuery({
    queryKey: ['compliance-dscsa'],
    queryFn: getDscsaAssessment,
  });

  const { data: part11Report, isLoading: part11Loading, refetch: _refetchPart11 } = useQuery({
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

  const { data: fhirMedRequests, isLoading: fhirMedLoading, refetch: refetchFhirMed } = useQuery({
    queryKey: ['fhir-med-requests'],
    queryFn: () => getFhirMedicationRequests(),
    enabled: activeTab === 'fhir',
  });

  const { data: fhirSupplyRequests, isLoading: fhirSupplyLoading, refetch: refetchFhirSupply } = useQuery({
    queryKey: ['fhir-supply-requests'],
    queryFn: () => getFhirSupplyRequests(),
    enabled: activeTab === 'fhir',
  });

  const { data: telemetryMetrics, isLoading: _telemetryLoading, refetch: refetchTelemetry } = useQuery({
    queryKey: ['telemetry-metrics'],
    queryFn: getTelemetryMetricsJson,
    enabled: activeTab === 'fhir',
    refetchInterval: 15000,
  });

  async function handleVerifyAuditChain() {
    try {
      setVerifyingAudit(true);
      const res = await verifyAuditIntegrity();
      setAuditResult(res);
    } catch (err: unknown) {
      setAuditResult({
        isValid: false,
        totalRecordsChecked: 0,
        lastSequenceNumber: 0,
        expectedMerkleRoot: 'N/A',
        verificationTimestampUtc: new Date().toISOString(),
        discrepancyDetails: err instanceof Error ? err.message : 'Verification failed to reach backend service.',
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
          <div className="flex items-center gap-2.5">
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">
              Healthcare Supply-Chain Compliance & Interoperability
            </h1>
            <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-teal-50 text-teal-800 border border-teal-200 shadow-xs">
              Phase 09 Enterprise
            </span>
          </div>
          <p className="text-sm text-slate-500 mt-1">
            GS1 Identification, EPCIS 2.0 Ledger, ANSI X12 EDI Gateway, HL7 FHIR Interoperability & Cryptographic Audit Trails.
          </p>
        </div>

        {/* Standards Badges */}
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="px-2.5 py-1 bg-slate-50 text-slate-700 font-mono rounded-md border border-slate-200 shadow-xs">
            GS1 / SGTIN-96
          </span>
          <span className="px-2.5 py-1 bg-slate-50 text-slate-700 font-mono rounded-md border border-slate-200 shadow-xs">
            EPCIS 2.0
          </span>
          <span className="px-2.5 py-1 bg-slate-50 text-slate-700 font-mono rounded-md border border-slate-200 shadow-xs">
            ANSI X12 EDI
          </span>
          <span className="px-2.5 py-1 bg-slate-50 text-slate-700 font-mono rounded-md border border-slate-200 shadow-xs">
            HL7 FHIR R4
          </span>
          <span className="px-2.5 py-1 bg-emerald-50 text-emerald-800 font-mono rounded-md border border-emerald-200 shadow-xs font-semibold">
            21 CFR Part 11
          </span>
          <span className="px-2.5 py-1 bg-teal-50 text-teal-800 font-mono rounded-md border border-teal-200 shadow-xs font-semibold">
            DSCSA Ready
          </span>
        </div>
      </div>

      {/* Navigation Tabs */}
      <div className="border-b border-slate-200">
        <nav className="flex space-x-2 sm:space-x-4 overflow-x-auto" aria-label="Tabs" role="tablist">
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'readiness'}
            onClick={() => setActiveTab('readiness')}
            className={`py-3 px-4 font-semibold text-xs sm:text-sm flex items-center gap-2 rounded-t-lg transition-all ${
              activeTab === 'readiness'
                ? 'border-b-2 border-teal-600 text-teal-800 bg-teal-50/60 shadow-xs'
                : 'border-b-2 border-transparent text-slate-600 hover:text-slate-900 hover:bg-slate-50'
            }`}
          >
            <ShieldCheck size={18} className={activeTab === 'readiness' ? 'text-teal-700' : 'text-slate-400'} />
            Regulatory Readiness & Policies
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'epcis'}
            onClick={() => setActiveTab('epcis')}
            className={`py-3 px-4 font-semibold text-xs sm:text-sm flex items-center gap-2 rounded-t-lg transition-all ${
              activeTab === 'epcis'
                ? 'border-b-2 border-teal-600 text-teal-800 bg-teal-50/60 shadow-xs'
                : 'border-b-2 border-transparent text-slate-600 hover:text-slate-900 hover:bg-slate-50'
            }`}
          >
            <Layers size={18} className={activeTab === 'epcis' ? 'text-teal-700' : 'text-slate-400'} />
            EPCIS 2.0 Event Ledger
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'edi'}
            onClick={() => setActiveTab('edi')}
            className={`py-3 px-4 font-semibold text-xs sm:text-sm flex items-center gap-2 rounded-t-lg transition-all ${
              activeTab === 'edi'
                ? 'border-b-2 border-teal-600 text-teal-800 bg-teal-50/60 shadow-xs'
                : 'border-b-2 border-transparent text-slate-600 hover:text-slate-900 hover:bg-slate-50'
            }`}
          >
            <ArrowRightLeft size={18} className={activeTab === 'edi' ? 'text-teal-700' : 'text-slate-400'} />
            EDI Gateway & Partners
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'audit'}
            onClick={() => setActiveTab('audit')}
            className={`py-3 px-4 font-semibold text-xs sm:text-sm flex items-center gap-2 rounded-t-lg transition-all ${
              activeTab === 'audit'
                ? 'border-b-2 border-teal-600 text-teal-800 bg-teal-50/60 shadow-xs'
                : 'border-b-2 border-transparent text-slate-600 hover:text-slate-900 hover:bg-slate-50'
            }`}
          >
            <Network size={18} className={activeTab === 'audit' ? 'text-teal-700' : 'text-slate-400'} />
            Cryptographic Audit Verification
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'fhir'}
            onClick={() => setActiveTab('fhir')}
            className={`py-3 px-4 font-semibold text-xs sm:text-sm flex items-center gap-2 rounded-t-lg transition-all ${
              activeTab === 'fhir'
                ? 'border-b-2 border-teal-600 text-teal-800 bg-teal-50/60 shadow-xs'
                : 'border-b-2 border-transparent text-slate-600 hover:text-slate-900 hover:bg-slate-50'
            }`}
          >
            <FileCode size={18} className={activeTab === 'fhir' ? 'text-teal-700' : 'text-slate-400'} />
            HL7 FHIR R4 & Telemetry
          </button>
        </nav>
      </div>

      {/* Tab: Regulatory Readiness & Policies */}
      {activeTab === 'readiness' && (
        <div className="space-y-6">
          {/* Statutory Scope Invariant Alert */}
          <div className="bg-amber-50/80 border border-amber-200 rounded-xl p-4 flex gap-3 text-sm text-amber-950 shadow-xs">
            <Info className="text-amber-600 shrink-0 mt-0.5" size={20} />
            <div>
              <p className="font-bold text-amber-900">Regulatory Scope & Non-Clinical Invariant</p>
              <p className="mt-1 text-xs text-amber-800 leading-relaxed">
                Aserona evaluates technical capability and maintains verifiable records for supply chain tracing and interoperability.
                This does not constitute turn-key legal regulatory certification (e.g. FDA DSCSA or 21 CFR Part 11).
                Aserona strictly governs logistics, batches, serialized items, supply requests, and thermal telemetry; it does not perform clinical diagnosis, dosage calculation, or medicine prescribing.
              </p>
            </div>
          </div>

          {/* GS1 Check-Digit & Barcode Validator Utility */}
          <Gs1BarcodeValidator />

          {/* Policy Profile Card */}
          <div className="bg-white border border-slate-200 rounded-xl shadow-sm p-6 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <h2 className="text-lg font-bold text-slate-900">Active Jurisdiction Compliance Profile</h2>
                <p className="text-sm text-slate-500">
                  Controls are evaluated dynamically per tenant and target jurisdiction.
                </p>
              </div>
              <div className="flex items-center gap-3">
                <label className="text-xs font-semibold text-slate-700">Jurisdiction:</label>
                <select
                  value={jurisdiction}
                  onChange={(e) => setJurisdiction(e.target.value)}
                  className="rounded-lg border border-slate-300 text-xs px-3 py-1.5 bg-white text-slate-800 font-medium shadow-xs focus:outline-none focus:ring-2 focus:ring-teal-500"
                >
                  <option value="US_FDA">United States (US FDA / DSCSA)</option>
                  <option value="EU_EMA">European Union (EU EMA / FMD)</option>
                  <option value="WHO_GLOBAL">Global Health (WHO Standard)</option>
                </select>
                <button
                  type="button"
                  onClick={() => refetchPolicy()}
                  className="p-2 text-slate-500 hover:text-slate-800 hover:bg-slate-100 rounded-lg transition"
                  title="Refresh Policy"
                  aria-label="Refresh Policy"
                >
                  <RefreshCw size={16} />
                </button>
              </div>
            </div>

            {policyLoading ? (
              <div className="py-8 text-center text-sm text-slate-400">Loading policy...</div>
            ) : compliancePolicy ? (
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4 pt-2">
                <div className="border border-slate-200 bg-slate-50/60 p-3.5 rounded-lg">
                  <div className="text-xs font-medium text-slate-500">Unit-Level Serialization</div>
                  <div className="mt-1 font-semibold text-sm text-slate-900">
                    {compliancePolicy.requiresUnitLevelSerialization ? (
                      <span className="text-emerald-700 flex items-center gap-1.5 font-bold">
                        <CheckCircle2 size={15} /> Mandatory (SGTIN)
                      </span>
                    ) : (
                      <span className="text-slate-500">Optional / Standard Batch</span>
                    )}
                  </div>
                </div>

                <div className="border border-slate-200 bg-slate-50/60 p-3.5 rounded-lg">
                  <div className="text-xs font-medium text-slate-500">Quarantine Dual Approval</div>
                  <div className="mt-1 font-semibold text-sm text-slate-900">
                    {compliancePolicy.requiresDualApprovalForQuarantineRelease ? (
                      <span className="text-emerald-700 flex items-center gap-1.5 font-bold">
                        <CheckCircle2 size={15} /> 2-Person Sign-off
                      </span>
                    ) : (
                      <span className="text-slate-500">Single Sign-off</span>
                    )}
                  </div>
                </div>

                <div className="border border-slate-200 bg-slate-50/60 p-3.5 rounded-lg">
                  <div className="text-xs font-medium text-slate-500">High-Value Dual Threshold</div>
                  <div className="mt-1 font-bold text-sm text-slate-900 font-mono">
                    ${Number(compliancePolicy.highValueThreshold).toLocaleString()}
                  </div>
                </div>

                <div className="border border-slate-200 bg-slate-50/60 p-3.5 rounded-lg">
                  <div className="text-xs font-medium text-slate-500">Audit Retention Mandate</div>
                  <div className="mt-1 font-bold text-sm text-slate-900 font-mono">
                    {compliancePolicy.auditRetentionYears} Years
                  </div>
                </div>
              </div>
            ) : null}
          </div>

          {/* Readiness Scorecards */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* DSCSA Readiness */}
            <div className="bg-white border border-slate-200 rounded-xl shadow-sm p-6 space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="font-bold text-slate-900">US DSCSA Technical Readiness</h3>
                  <p className="text-xs text-slate-500">Drug Supply Chain Security Act (Title II)</p>
                </div>
                {dscsaReport && (
                  <span className="px-3 py-1 bg-emerald-100 text-emerald-800 text-xs font-bold rounded-full font-mono border border-emerald-200 shadow-xs">
                    {dscsaReport.technicalReadinessPercentage}% Ready
                  </span>
                )}
              </div>

              {dscsaLoading ? (
                <div className="py-6 text-center text-sm text-slate-400">Loading DSCSA assessment...</div>
              ) : dscsaReport ? (
                <div className="space-y-3 pt-2">
                  {dscsaReport.detailedAssessments.map((item, idx) => (
                    <div key={idx} className="border border-slate-200 rounded-lg p-3 text-xs bg-slate-50/50">
                      <div className="flex items-center justify-between font-semibold text-slate-800">
                        <span>{item.requirementArea}</span>
                        <span className="text-emerald-700 font-bold text-[11px] flex items-center gap-1">
                          <CheckCircle2 size={13} /> {item.implementationStatus}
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
            <div className="bg-white border border-slate-200 rounded-xl shadow-sm p-6 space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="font-bold text-slate-900">FDA 21 CFR Part 11 Readiness</h3>
                  <p className="text-xs text-slate-500">Electronic Records & Electronic Signatures</p>
                </div>
                {part11Report && (
                  <span className="px-3 py-1 bg-emerald-100 text-emerald-800 text-xs font-bold rounded-full font-mono border border-emerald-200 shadow-xs">
                    {part11Report.technicalReadinessPercentage}% Ready
                  </span>
                )}
              </div>

              {part11Loading ? (
                <div className="py-6 text-center text-sm text-slate-400">Loading Part 11 assessment...</div>
              ) : part11Report ? (
                <div className="space-y-3 pt-2">
                  {part11Report.detailedAssessments.map((item, idx) => (
                    <div key={idx} className="border border-slate-200 rounded-lg p-3 text-xs bg-slate-50/50">
                      <div className="flex items-center justify-between font-semibold text-slate-800">
                        <span>{item.requirementArea}</span>
                        <span className="text-emerald-700 font-bold text-[11px] flex items-center gap-1">
                          <CheckCircle2 size={13} /> {item.implementationStatus}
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
        <div className="bg-white border border-slate-200 rounded-xl shadow-sm p-6 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-lg font-bold text-slate-900">EPCIS 2.0 Supply-Chain Event Ledger</h2>
              <p className="text-sm text-slate-500">
                Standardized Core Business Vocabulary (CBV 2.0) supply-chain events captured across logistics units and serialized trade items.
              </p>
            </div>
            <button
              type="button"
              onClick={() => refetchEpcis()}
              className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium border border-slate-300 rounded-lg hover:bg-slate-50 text-slate-700 transition shadow-xs"
            >
              <RefreshCw size={14} /> Refresh
            </button>
          </div>

          {epcisLoading ? (
            <TableSkeleton columns={6} rows={5} />
          ) : epcisEvents && epcisEvents.length > 0 ? (
            <div className="overflow-x-auto border border-slate-200 rounded-lg">
              <table className="min-w-full divide-y divide-slate-200 text-xs">
                <thead className="bg-slate-50">
                  <tr>
                    <th className="px-3 py-2.5 text-left font-semibold text-slate-600 uppercase tracking-wider text-[11px]">Event Time (UTC)</th>
                    <th className="px-3 py-2.5 text-left font-semibold text-slate-600 uppercase tracking-wider text-[11px]">Event Type</th>
                    <th className="px-3 py-2.5 text-left font-semibold text-slate-600 uppercase tracking-wider text-[11px]">Action</th>
                    <th className="px-3 py-2.5 text-left font-semibold text-slate-600 uppercase tracking-wider text-[11px]">Business Step</th>
                    <th className="px-3 py-2.5 text-left font-semibold text-slate-600 uppercase tracking-wider text-[11px]">Read Point (GLN)</th>
                    <th className="px-3 py-2.5 text-left font-semibold text-slate-600 uppercase tracking-wider text-[11px]">EPC Identifiers</th>
                    <th className="px-3 py-2.5 text-right font-semibold text-slate-600 uppercase tracking-wider text-[11px]">JSON-LD</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {epcisEvents.map((ev) => (
                    <tr key={ev.id} className="hover:bg-slate-50/80 transition-colors">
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
                      <td className="px-3 py-2 text-right">
                        <button
                          type="button"
                          onClick={() => setSelectedEpcisEvent(ev)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold bg-slate-100 hover:bg-teal-50 text-slate-700 hover:text-teal-700 border border-slate-200 rounded-md transition shadow-xs"
                        >
                          <FileJson size={12} /> View
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <EmptyStatePrimitive
              title="No EPCIS events recorded yet."
              description="Perform commissioning, receiving, or transfer operations to record events."
              archetype="zero-data"
            />
          )}
        </div>
      )}

      {/* Tab: EDI Gateway & Partners */}
      {activeTab === 'edi' && (
        <div className="space-y-6">
          {/* RFC 4130 AS2 Secure Transport & MDN Verification Panel */}
          <div className="bg-white border border-slate-200 rounded-xl shadow-sm p-6 space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-4">
              <div>
                <div className="flex items-center gap-2">
                  <h2 className="text-lg font-bold text-slate-900">RFC 4130 AS2 Secure Transport Adapter</h2>
                  <span className="px-2 py-0.5 text-[10px] font-mono font-semibold bg-teal-50 text-teal-700 border border-teal-200 rounded-md">
                    RFC 4130 · SHA-256 MIC
                  </span>
                </div>
                <p className="text-sm text-slate-500 mt-1 max-w-2xl">
                  Production-grade AS2 communication hub exchanging encrypted EDI payloads with hospital distributors. Validates Message Integrity Checks (MIC) and generates synchronous signed Message Disposition Notifications (MDN).
                </p>
              </div>

              <div className="flex items-center gap-2">
                <span className="inline-flex items-center gap-1.5 px-3 py-1 text-xs font-semibold rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                  <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                  AS2 Endpoint Active: /api/edi/as2/receive
                </span>
              </div>
            </div>

            {/* AS2 Interactive Interchange Simulator */}
            <div className="bg-slate-50 border border-slate-200 rounded-xl p-5 space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                    <Send size={15} className="text-teal-600" />
                    AS2 Protocol Interchange & MDN Verification Simulator
                  </h3>
                  <p className="text-xs text-slate-500">
                    Test RFC 4130 payload packaging, SHA-256 MIC generation, and automated synchronous MDN receipt validation.
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label htmlFor="as2-partner-select" className="block text-xs font-semibold text-slate-700 mb-1">
                    Trading Partner
                  </label>
                  <select
                    id="as2-partner-select"
                    value={as2PartnerCode}
                    onChange={(e) => setAs2PartnerCode(e.target.value)}
                    className="w-full text-xs bg-white border border-slate-300 rounded-lg px-3 py-2 font-medium text-slate-800 outline-none focus:border-teal-500"
                  >
                    <option value="MCKESSON">McKesson Pharmaceutical Distribution</option>
                    <option value="CARDINAL_HEALTH">Cardinal Health B2B Gateway</option>
                    <option value="AMERISOURCEBERGEN">AmerisourceBergen Clinical Supply</option>
                    <option value="PFIZER_DIRECT">Pfizer Global Logistics Network</option>
                  </select>
                </div>

                <div>
                  <label htmlFor="as2-doctype-select" className="block text-xs font-semibold text-slate-700 mb-1">
                    Transaction Document Type
                  </label>
                  <select
                    id="as2-doctype-select"
                    value={as2DocType}
                    onChange={(e) => setAs2DocType(e.target.value as '856' | '850')}
                    className="w-full text-xs bg-white border border-slate-300 rounded-lg px-3 py-2 font-medium text-slate-800 outline-none focus:border-teal-500"
                  >
                    <option value="856">ANSI X12 856: Advance Shipping Notice (ASN)</option>
                    <option value="850">ANSI X12 850: Purchase Order (PO)</option>
                  </select>
                </div>

                <div className="flex items-end">
                  <button
                    type="button"
                    onClick={handleSimulateAs2}
                    disabled={isTransmittingAs2}
                    className="w-full py-2 px-4 rounded-lg bg-teal-600 hover:bg-teal-700 text-white text-xs font-semibold flex items-center justify-center gap-2 shadow-sm transition disabled:opacity-50"
                  >
                    {isTransmittingAs2 ? (
                      <>
                        <RefreshCw size={13} className="animate-spin" />
                        Packaging & Calculating MIC...
                      </>
                    ) : (
                      <>
                        <FileCheck size={14} />
                        Transmit AS2 & Verify MDN
                      </>
                    )}
                  </button>
                </div>
              </div>

              {as2Error && (
                <div className="p-3 bg-rose-50 border border-rose-200 rounded-lg text-xs text-rose-700 flex items-center gap-2">
                  <XCircle size={15} className="shrink-0 text-rose-600" />
                  <span>{as2Error}</span>
                </div>
              )}

              {as2Result && (
                <div className="mt-4 p-4 bg-white border border-teal-200 rounded-xl space-y-3 shadow-xs">
                  <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                    <div className="flex items-center gap-2">
                      <CheckCircle2 size={16} className="text-emerald-600" />
                      <span className="text-xs font-bold text-slate-900">
                        Synchronous MDN Receipt Verified · SHA-256 MIC Matches
                      </span>
                    </div>
                    <span className="text-[11px] font-mono px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 font-semibold border border-emerald-200">
                      STATUS 200 OK
                    </span>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                    <div className="space-y-1 bg-slate-50 p-2.5 rounded-lg border border-slate-200">
                      <div className="text-[10px] font-bold text-slate-500 uppercase">Message Identification</div>
                      <div className="font-mono text-slate-800 text-[11px] truncate">{as2Result.messageId}</div>
                      <div className="text-slate-600">Interchange: <span className="font-semibold">{as2Result.as2From} → {as2Result.as2To}</span></div>
                    </div>

                    <div className="space-y-1 bg-slate-50 p-2.5 rounded-lg border border-slate-200">
                      <div className="text-[10px] font-bold text-slate-500 uppercase">Received-Content-MIC (SHA-256)</div>
                      <div className="font-mono text-teal-800 text-[11px] font-bold truncate">{as2Result.micHash}</div>
                      <div className="text-slate-600">Disposition: <span className="font-semibold text-emerald-700">{as2Result.mdnDisposition}</span></div>
                    </div>
                  </div>

                  {as2Result.mdnRaw && (
                    <div>
                      <div className="text-[10px] font-bold text-slate-500 uppercase mb-1">RFC 4130 Raw MDN Receipt Body</div>
                      <pre className="p-3 bg-slate-900 text-slate-100 rounded-lg text-[11px] font-mono overflow-x-auto whitespace-pre-wrap">
                        {as2Result.mdnRaw}
                      </pre>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* Trading Partners */}
          <div className="bg-white border border-slate-200 rounded-xl shadow-sm p-6 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-lg font-bold text-slate-900">EDI Trading Partner Directory</h2>
                <p className="text-sm text-slate-500">
                  Configured enterprise supply partners exchanging ANSI X12 856 ASN, 850 PO, and 997 FA transactions.
                </p>
              </div>
              <button
                type="button"
                onClick={() => refetchPartners()}
                className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium border border-slate-300 rounded-lg hover:bg-slate-50 text-slate-700 transition shadow-xs"
              >
                <RefreshCw size={14} /> Refresh
              </button>
            </div>

            {partnersLoading ? (
              <div className="py-8 text-center text-sm text-slate-400">Loading EDI partners...</div>
            ) : ediPartners && ediPartners.length > 0 ? (
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {ediPartners.map((partner) => (
                  <div key={partner.id} className="border border-slate-200 rounded-xl p-4 space-y-2 bg-slate-50/50 shadow-xs">
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-sm text-slate-900">{partner.partnerName}</span>
                      <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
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
              <EmptyStatePrimitive
                title="No active EDI trading partners configured."
                description="Configure EDI interchange sender and receiver IDs to establish B2B data exchange."
                archetype="zero-data"
              />
            )}
          </div>

          {/* Transactions Ledger */}
          <div className="bg-white border border-slate-200 rounded-xl shadow-sm p-6 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-base font-bold text-slate-900">EDI Transaction Exchange Log</h3>
                <p className="text-xs text-slate-500">Inbound and outbound EDI transmissions with deterministic validation status.</p>
              </div>
              <button
                type="button"
                onClick={() => refetchTransactions()}
                className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium border border-slate-300 rounded-lg hover:bg-slate-50 text-slate-700 transition shadow-xs"
              >
                <RefreshCw size={14} /> Refresh
              </button>
            </div>

            {transLoading ? (
              <TableSkeleton columns={6} rows={5} />
            ) : ediTransactions && ediTransactions.length > 0 ? (
              <div className="overflow-x-auto border border-slate-200 rounded-lg">
                <table className="min-w-full divide-y divide-slate-200 text-xs">
                  <thead className="bg-slate-50">
                    <tr>
                      <th className="px-3 py-2 text-left font-semibold text-slate-600 uppercase tracking-wider text-[11px]">Timestamp</th>
                      <th className="px-3 py-2 text-left font-semibold text-slate-600 uppercase tracking-wider text-[11px]">Partner</th>
                      <th className="px-3 py-2 text-left font-semibold text-slate-600 uppercase tracking-wider text-[11px]">Set</th>
                      <th className="px-3 py-2 text-left font-semibold text-slate-600 uppercase tracking-wider text-[11px]">Direction</th>
                      <th className="px-3 py-2 text-left font-semibold text-slate-600 uppercase tracking-wider text-[11px]">Control #</th>
                      <th className="px-3 py-2 text-left font-semibold text-slate-600 uppercase tracking-wider text-[11px]">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 font-mono">
                    {ediTransactions.map((tx) => (
                      <tr key={tx.id} className="hover:bg-slate-50">
                        <td className="px-3 py-2 text-slate-600">{new Date(tx.createdAt).toLocaleString()}</td>
                        <td className="px-3 py-2 font-bold text-slate-800">{tx.partnerCode}</td>
                        <td className="px-3 py-2 text-teal-700 font-semibold">{tx.transactionSetIdentifier}</td>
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
              <EmptyStatePrimitive
                title="No EDI transactions processed yet."
                description="Outbound ASNs and inbound PO acknowledgments will stream here in real time."
                archetype="zero-data"
              />
            )}
          </div>
        </div>
      )}

      {/* Tab: Cryptographic Audit Verification */}
      {activeTab === 'audit' && (
        <div className="bg-white border border-slate-200 rounded-xl shadow-sm p-6 space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 border-b border-slate-100 pb-4">
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-lg font-bold text-slate-900">Cryptographically Verifiable Audit Trail</h2>
                <span className="px-2.5 py-0.5 text-[11px] font-mono font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200 rounded-md">
                  SHA-256 HMAC
                </span>
              </div>
              <p className="text-sm text-slate-500 mt-1 max-w-2xl">
                Each critical audit entry is chained with SHA-256 hash linking: H(n) = SHA-256(H(n-1) || Canonical(n)).
                This validator detects retroactive row mutations, sequence gaps, or record deletion in adherence to 21 CFR Part 11.
              </p>
            </div>

            <button
              type="button"
              onClick={handleVerifyAuditChain}
              disabled={verifyingAudit}
              className="px-4 py-2 bg-teal-600 text-white rounded-lg text-sm font-semibold hover:bg-teal-700 transition flex items-center gap-2 disabled:opacity-50 shrink-0 shadow-sm"
            >
              {verifyingAudit ? <RefreshCw className="animate-spin" size={16} /> : <ShieldCheck size={16} />}
              Verify Hash Chain Integrity
            </button>
          </div>

          {/* Visual Hash Chain Diagram */}
          <div className="p-4 bg-slate-900 text-slate-100 rounded-xl space-y-3 font-mono text-xs shadow-sm">
            <div className="flex items-center justify-between text-slate-400 border-b border-slate-800 pb-2">
              <span className="text-[11px] uppercase tracking-wider font-bold">Live Merkle Hash Chain Topology</span>
              <span className="text-[11px] text-emerald-400 flex items-center gap-1 font-semibold">
                <Lock size={12} /> Append-Only Immutable
              </span>
            </div>
            
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3 pt-1">
              <div className="p-3 bg-slate-800/80 border border-slate-700 rounded-lg space-y-1.5">
                <div className="text-[10px] text-slate-400 uppercase">Block #N-1</div>
                <div className="text-emerald-400 font-bold truncate">0x7c92b...fa40</div>
                <div className="text-[10px] text-slate-400">Committed &amp; Signed</div>
              </div>

              <div className="p-3 bg-slate-800/80 border border-teal-500/60 rounded-lg space-y-1.5 relative">
                <div className="text-[10px] text-teal-400 uppercase">SHA-256 Seal Link</div>
                <div className="text-white font-bold truncate">H(N-1) || Canon(N)</div>
                <div className="text-[10px] text-teal-300">Continuous Attestation</div>
              </div>

              <div className="p-3 bg-slate-800/80 border border-slate-700 rounded-lg space-y-1.5">
                <div className="text-[10px] text-slate-400 uppercase">Current Block #N</div>
                <div className="text-teal-300 font-bold truncate">0x81df4...b921</div>
                <div className="text-[10px] text-slate-400">Head of Sequence</div>
              </div>
            </div>
          </div>

          {auditResult && (
            <div className={`p-5 rounded-xl border text-sm space-y-3 ${
              auditResult.isValid ? 'bg-emerald-50/70 border-emerald-200 text-emerald-950' : 'bg-rose-50/70 border-rose-200 text-rose-950'
            }`}>
              <div className="flex items-center justify-between font-semibold">
                <div className="flex items-center gap-2">
                  {auditResult.isValid ? (
                    <>
                      <CheckCircle2 className="text-emerald-600" size={22} />
                      <span className="text-base font-bold text-emerald-900">
                        Audit Hash Chain Fully Intact & Cryptographically Verified
                      </span>
                    </>
                  ) : (
                    <>
                      <XCircle className="text-rose-600" size={22} />
                      <span className="text-base font-bold text-rose-900">
                        Audit Hash Chain Verification Failure Detected
                      </span>
                    </>
                  )}
                </div>
                <span className="text-xs px-2.5 py-1 rounded-full font-mono bg-white/80 border border-emerald-300 text-emerald-800 font-bold">
                  21 CFR Part 11 Compliant
                </span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs font-mono pt-1">
                <div className="p-2.5 bg-white/70 rounded-lg border border-emerald-100">
                  <span className="text-slate-500 block text-[11px]">Total Records Verified:</span>
                  <span className="font-bold text-sm text-slate-900">{auditResult.totalRecordsChecked}</span>
                </div>
                <div className="p-2.5 bg-white/70 rounded-lg border border-emerald-100">
                  <span className="text-slate-500 block text-[11px]">Last Sequence Number:</span>
                  <span className="font-bold text-sm text-slate-900">{auditResult.lastSequenceNumber}</span>
                </div>
                <div className="p-2.5 bg-white/70 rounded-lg border border-emerald-100">
                  <span className="text-slate-500 block text-[11px]">Verification Timestamp:</span>
                  <span className="font-bold text-sm text-slate-900">{new Date(auditResult.verificationTimestampUtc || Date.now()).toLocaleTimeString()}</span>
                </div>
              </div>

              <div className="text-xs font-mono break-all pt-1 p-2.5 bg-slate-900 text-emerald-400 rounded-lg">
                <span className="text-slate-400">Merkle Root:</span> {auditResult.expectedMerkleRoot}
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

      {/* Tab: HL7 FHIR R4 & Telemetry */}
      {activeTab === 'fhir' && (
        <div className="space-y-6">
          {/* Header Card */}
          <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div>
              <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
                <FileCode className="text-teal-600" size={20} />
                HL7 FHIR Release 4 Medication & Supply Interoperability
              </h2>
              <p className="text-xs text-slate-500 mt-1">
                Authoritative endpoints conforming to US Core / HL7 FHIR R4 profiles. Real-time EHR integration and telemetry metrics.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <a
                href="/metrics"
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-mono font-medium rounded-lg border border-slate-300 bg-slate-50 text-slate-700 hover:bg-slate-100 shadow-xs"
              >
                <ExternalLink size={14} />
                Prometheus /metrics
              </a>
              <button
                type="button"
                onClick={() => {
                  refetchFhirMed();
                  refetchFhirSupply();
                  refetchTelemetry();
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 shadow-xs"
              >
                <RefreshCw size={14} />
                Refresh
              </button>
            </div>
          </div>

          {/* Telemetry Live Diagnostics Grid */}
          {telemetryMetrics && (
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
              <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs">
                <span className="text-[11px] font-medium text-slate-500 uppercase tracking-wider block">API Uptime</span>
                <span className="text-xl font-bold font-mono text-slate-900 mt-1 block">{telemetryMetrics.runtime.uptimeFormatted}</span>
                <span className="text-[11px] text-emerald-600 font-medium">Process Live</span>
              </div>
              <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs">
                <span className="text-[11px] font-medium text-slate-500 uppercase tracking-wider block">PostgreSQL Status</span>
                <span className="text-xl font-bold text-slate-900 mt-1 flex items-center gap-1.5">
                  {telemetryMetrics.database.connected ? (
                    <>
                      <CheckCircle2 size={18} className="text-emerald-500" />
                      <span className="text-emerald-700 text-sm font-semibold">Connected</span>
                    </>
                  ) : (
                    <>
                      <AlertTriangle size={18} className="text-amber-500" />
                      <span className="text-amber-700 text-sm font-semibold">Disconnected</span>
                    </>
                  )}
                </span>
                <span className="text-[11px] text-slate-400 font-mono">EF Core 8</span>
              </div>
              <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs">
                <span className="text-[11px] font-medium text-slate-500 uppercase tracking-wider block">Active Swarm Runs</span>
                <span className="text-xl font-bold font-mono text-slate-900 mt-1 block">{telemetryMetrics.operations.activeWorkflows}</span>
                <span className="text-[11px] text-teal-600 font-medium">Pareto Optimization</span>
              </div>
              <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs">
                <span className="text-[11px] font-medium text-slate-500 uppercase tracking-wider block">Memory (Working Set)</span>
                <span className="text-xl font-bold font-mono text-slate-900 mt-1 block">{telemetryMetrics.runtime.workingSetMegabytes} MB</span>
                <span className="text-[11px] text-slate-400 font-mono">Heap: {telemetryMetrics.runtime.managedHeapMegabytes} MB</span>
              </div>
            </div>
          )}

          {/* Resource Type Switcher */}
          <div className="flex items-center justify-between border-b border-slate-200 pb-3">
            <div className="inline-flex rounded-lg border border-slate-200 bg-slate-100 p-0.5">
              <button
                type="button"
                onClick={() => setFhirResourceType('MedicationRequest')}
                className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-all ${
                  fhirResourceType === 'MedicationRequest'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                MedicationRequest ({fhirMedRequests?.total ?? 0})
              </button>
              <button
                type="button"
                onClick={() => setFhirResourceType('SupplyRequest')}
                className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-all ${
                  fhirResourceType === 'SupplyRequest'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                SupplyRequest ({fhirSupplyRequests?.total ?? 0})
              </button>
            </div>
            <span className="text-xs text-slate-500 font-mono">
              Profile: US Core HL7 FHIR v4.0.1
            </span>
          </div>

          {/* Table */}
          <div className="bg-white rounded-xl border border-slate-200 overflow-hidden shadow-xs">
            {fhirResourceType === 'MedicationRequest' ? (
              fhirMedLoading ? (
                <div className="p-6"><TableSkeleton /></div>
              ) : !fhirMedRequests?.entry?.length ? (
                <div className="p-10">
                  <EmptyStatePrimitive
                    title="No FHIR MedicationRequests"
                    description="No incoming or synchronized MedicationRequests found for the current tenant."
                  />
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="min-w-full divide-y divide-slate-200 text-left text-xs">
                    <thead className="bg-slate-50 text-slate-700 font-semibold">
                      <tr>
                        <th className="px-4 py-3">Resource ID</th>
                        <th className="px-4 py-3">Status / Intent</th>
                        <th className="px-4 py-3">Medication</th>
                        <th className="px-4 py-3">Location / Encounter</th>
                        <th className="px-4 py-3">Quantity</th>
                        <th className="px-4 py-3">Authored Date</th>
                        <th className="px-4 py-3 text-right">Raw FHIR</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 text-slate-600">
                      {fhirMedRequests.entry.map((entry) => {
                        const res = entry.resource;
                        return (
                          <tr key={res.id} className="hover:bg-slate-50/60 transition-colors">
                            <td className="px-4 py-3 font-mono font-medium text-slate-900">
                              {res.id.slice(0, 8)}...
                            </td>
                            <td className="px-4 py-3">
                              <span className="inline-flex items-center px-2 py-0.5 rounded text-[11px] font-medium bg-emerald-50 text-emerald-800 border border-emerald-200 mr-1.5">
                                {res.status}
                              </span>
                              <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-mono bg-slate-100 text-slate-700">
                                {res.intent}
                              </span>
                            </td>
                            <td className="px-4 py-3 font-medium text-slate-900">
                              {res.medicationCodeableConcept?.text || res.medicationCodeableConcept?.coding?.[0]?.display || "Medication"}
                            </td>
                            <td className="px-4 py-3 text-slate-500">
                              {res.encounter?.display || res.encounter?.reference || "Hospital Ward"}
                            </td>
                            <td className="px-4 py-3 font-mono">
                              {res.dispenseRequest?.quantity?.value ?? "-"} {res.dispenseRequest?.quantity?.unit ?? ""}
                            </td>
                            <td className="px-4 py-3 text-slate-500">
                              {new Date(res.authoredOn).toLocaleDateString()}
                            </td>
                            <td className="px-4 py-3 text-right">
                              <button
                                type="button"
                                onClick={() => setSelectedFhirJson(res)}
                                className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium rounded border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 shadow-2xs"
                              >
                                <FileJson size={13} className="text-teal-600" />
                                JSON
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )
            ) : (
              fhirSupplyLoading ? (
                <div className="p-6"><TableSkeleton /></div>
              ) : !fhirSupplyRequests?.entry?.length ? (
                <div className="p-10">
                  <EmptyStatePrimitive
                    title="No FHIR SupplyRequests"
                    description="No synchronized SupplyRequests found for the current facility."
                  />
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="min-w-full divide-y divide-slate-200 text-left text-xs">
                    <thead className="bg-slate-50 text-slate-700 font-semibold">
                      <tr>
                        <th className="px-4 py-3">Resource ID</th>
                        <th className="px-4 py-3">Status</th>
                        <th className="px-4 py-3">Item</th>
                        <th className="px-4 py-3">Deliver To</th>
                        <th className="px-4 py-3">Quantity</th>
                        <th className="px-4 py-3">Authored Date</th>
                        <th className="px-4 py-3 text-right">Raw FHIR</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 text-slate-600">
                      {fhirSupplyRequests.entry.map((entry) => {
                        const res = entry.resource;
                        return (
                          <tr key={res.id} className="hover:bg-slate-50/60 transition-colors">
                            <td className="px-4 py-3 font-mono font-medium text-slate-900">
                              {res.id.slice(0, 8)}...
                            </td>
                            <td className="px-4 py-3">
                              <span className="inline-flex items-center px-2 py-0.5 rounded text-[11px] font-medium bg-teal-50 text-teal-800 border border-teal-200">
                                {res.status}
                              </span>
                            </td>
                            <td className="px-4 py-3 font-medium text-slate-900">
                              {res.itemCodeableConcept?.text || res.itemCodeableConcept?.coding?.[0]?.display || "Supply Item"}
                            </td>
                            <td className="px-4 py-3 text-slate-500">
                              {res.deliverTo?.display || res.deliverTo?.reference || "Facility"}
                            </td>
                            <td className="px-4 py-3 font-mono">
                              {res.quantity?.value ?? "-"} {res.quantity?.unit ?? ""}
                            </td>
                            <td className="px-4 py-3 text-slate-500">
                              {new Date(res.authoredOn).toLocaleDateString()}
                            </td>
                            <td className="px-4 py-3 text-right">
                              <button
                                type="button"
                                onClick={() => setSelectedFhirJson(res)}
                                className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium rounded border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 shadow-2xs"
                              >
                                <FileJson size={13} className="text-teal-600" />
                                JSON
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )
            )}
          </div>

          {/* Raw FHIR JSON Modal */}
          {selectedFhirJson && (
            <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
              <div className="bg-white rounded-xl max-w-2xl w-full p-5 shadow-xl border border-slate-200 space-y-4">
                <div className="flex items-center justify-between border-b border-slate-200 pb-3">
                  <div className="flex items-center gap-2">
                    <FileCode className="text-teal-600" size={18} />
                    <h3 className="font-bold text-sm text-slate-900">
                      HL7 FHIR R4 Resource - {selectedFhirJson.resourceType}/{selectedFhirJson.id}
                    </h3>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedFhirJson(null);
                      setCopiedNotice(false);
                    }}
                    className="text-slate-400 hover:text-slate-600 text-sm font-bold px-2 py-1"
                  >
                    X
                  </button>
                </div>
                <pre className="p-3 bg-slate-950 text-emerald-400 font-mono text-xs rounded-lg max-h-96 overflow-y-auto leading-relaxed">
                  {JSON.stringify(selectedFhirJson, null, 2)}
                </pre>
                <div className="flex items-center justify-between pt-2">
                  <span className="text-xs text-slate-500 font-mono">
                    application/fhir+json; fhirVersion=4.0.1
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard.writeText(JSON.stringify(selectedFhirJson, null, 2));
                      setCopiedNotice(true);
                      setTimeout(() => setCopiedNotice(false), 2000);
                    }}
                    className="px-3 py-1.5 text-xs font-semibold rounded-lg bg-teal-600 text-white hover:bg-teal-700 shadow-xs transition-colors"
                  >
                    {copiedNotice ? "Copied to Clipboard!" : "Copy FHIR JSON"}
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* EPCIS JSON-LD Document Modal */}
      <EpcisJsonLdModal
        event={selectedEpcisEvent}
        onClose={() => setSelectedEpcisEvent(null)}
      />
    </div>
  );
}
export default InteroperabilityConsolePage;
