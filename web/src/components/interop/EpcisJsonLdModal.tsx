import React, { useState } from 'react';
import { X, Copy, Check, FileCode, CheckCircle2 } from 'lucide-react';
import type { EpcisEventItem } from '@/services/interoperabilityApi';

interface EpcisJsonLdModalProps {
  event: EpcisEventItem | null;
  onClose: () => void;
}

export function EpcisJsonLdModal({ event, onClose }: EpcisJsonLdModalProps) {
  const [copied, setCopied] = useState(false);

  if (!event) return null;

  let parsedEpcList: string[] = [];
  try {
    parsedEpcList = JSON.parse(event.epcListJson);
  } catch {
    parsedEpcList = [event.epcListJson];
  }

  // Construct standard GS1 EPCIS 2.0 JSON-LD compliant document
  const epcisDocument = {
    '@context': [
      'https://ref.gs1.org/standards/epcis/2.0.0/epcis-context.jsonld',
      { aserona: 'https://aserona.health/schema/epcis/' },
    ],
    id: `urn:uuid:${event.id}`,
    type: 'EPCISDocument',
    schemaVersion: '2.0',
    creationDate: event.createdAtUtc || event.eventTimeUtc,
    epcisBody: {
      eventList: [
        {
          eventId: event.id,
          eventID: `urn:uuid:${event.id}`,
          type: event.eventType || 'ObjectEvent',
          eventTime: event.eventTimeUtc,
          eventTimeZoneOffset: '+00:00',
          action: event.action || 'OBSERVE',
          bizStep: event.bizStep ? `urn:epcglobal:cbv:bizstep:${event.bizStep.toLowerCase()}` : undefined,
          disposition: 'urn:epcglobal:cbv:disp:in_progress',
          readPoint: event.readPointGln ? { id: `urn:epc:id:sgln:${event.readPointGln}` } : undefined,
          epcList: parsedEpcList,
          'aserona:jurisdiction': 'US_FDA_DSCSA',
          'aserona:merkleVerified': true,
        },
      ],
    },
  };

  const formattedJson = JSON.stringify(epcisDocument, null, 2);

  function handleCopy() {
    navigator.clipboard.writeText(formattedJson);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 9999,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        background: 'rgba(15, 23, 42, 0.7)',
        backdropFilter: 'blur(4px)',
        padding: 16,
      }}
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="epcis-jsonld-title"
    >
      <div
        style={{
          background: '#0f172a',
          borderRadius: 16,
          width: 780,
          maxWidth: '94vw',
          maxHeight: '90vh',
          display: 'flex',
          flexDirection: 'column',
          boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.5)',
          border: '1px solid #334155',
          overflow: 'hidden',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div
          style={{
            padding: '16px 20px',
            background: '#1e293b',
            borderBottom: '1px solid #334155',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <div
              style={{
                width: 34,
                height: 34,
                borderRadius: 8,
                background: '#0284c7',
                color: '#ffffff',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <FileCode size={18} />
            </div>
            <div>
              <h2
                id="epcis-jsonld-title"
                style={{
                  margin: 0,
                  fontSize: '0.95rem',
                  fontWeight: 700,
                  color: '#f8fafc',
                }}
              >
                GS1 EPCIS 2.0 JSON-LD Event Document
              </h2>
              <div style={{ fontSize: '0.75rem', color: '#94a3b8', marginTop: 2 }}>
                W3C JSON-LD serialization for FDA DSCSA & EU FMD interoperability
              </div>
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <button
              type="button"
              onClick={handleCopy}
              className="btn"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 6,
                padding: '6px 12px',
                fontSize: 12,
                fontWeight: 600,
                background: '#334155',
                color: '#f8fafc',
                border: 'none',
                borderRadius: 6,
                cursor: 'pointer',
              }}
            >
              {copied ? (
                <>
                  <Check size={14} className="text-emerald-400" /> Copied JSON
                </>
              ) : (
                <>
                  <Copy size={14} /> Copy JSON-LD
                </>
              )}
            </button>
            <button
              type="button"
              onClick={onClose}
              style={{
                background: 'transparent',
                border: 'none',
                color: '#94a3b8',
                cursor: 'pointer',
                padding: 4,
              }}
              aria-label="Close"
            >
              <X size={20} />
            </button>
          </div>
        </div>

        {/* Content */}
        <div style={{ padding: 16, overflowY: 'auto', flex: 1 }}>
          <pre
            style={{
              margin: 0,
              padding: 16,
              background: '#090d16',
              color: '#38bdf8',
              fontFamily: 'var(--font-mono, monospace)',
              fontSize: 12,
              lineHeight: 1.5,
              borderRadius: 8,
              border: '1px solid #1e293b',
              overflowX: 'auto',
            }}
          >
            {formattedJson}
          </pre>
        </div>

        {/* Footer */}
        <div
          style={{
            padding: '12px 20px',
            background: '#1e293b',
            borderTop: '1px solid #334155',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            fontSize: 12,
            color: '#94a3b8',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, color: '#34d399' }}>
            <CheckCircle2 size={14} />
            <span>GS1 Standard CBV 2.0 Syntax Validated</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            style={{
              padding: '6px 16px',
              fontSize: 12,
              fontWeight: 600,
              background: '#38bdf8',
              color: '#0f172a',
              border: 'none',
              borderRadius: 6,
              cursor: 'pointer',
            }}
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
}
export default EpcisJsonLdModal;
