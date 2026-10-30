import React from 'react';
import { Network, Building2, Package, ArrowUpRight, ShieldCheck, Share2 } from 'lucide-react';

export interface ExchangeSurplusOfferItem {
  id: string;
  offeringFacilityName: string;
  medicineName: string;
  availableQuantity: number;
  expiryDate: string;
  batchNumber: string;
  status: string;
}

export interface NationalSupplyExchangeData {
  totalParticipatingFacilities: number;
  activeSurplusOffersCount: number;
  activeShortageAlertsCount: number;
  regionalRedistributionVelocity: number;
  topSurplusMedicines: string[];
  topShortageMedicines: string[];
  surplusOffers?: ExchangeSurplusOfferItem[];
}

export const NationalSupplyExchangeDashboard: React.FC<{ data?: NationalSupplyExchangeData } & Partial<NationalSupplyExchangeData>> = (props) => {
  const d = props.data || props;
  const offers = d.surplusOffers || [];

  return (
    <div className="my-3 rounded-xl border border-border bg-card p-5 shadow-sm space-y-4">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border/40 pb-3">
        <div className="flex items-center gap-2">
          <div className="p-2 rounded-lg bg-teal-500/10 text-teal-600 dark:text-teal-400">
            <Network className="h-5 w-5" />
          </div>
          <div>
            <h3 className="font-semibold text-foreground text-sm">National Healthcare Supply Exchange</h3>
            <p className="text-xs text-muted-foreground">Cross-organisation visibility & mutual assistance network</p>
          </div>
        </div>
        <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-teal-500/10 text-teal-700 dark:text-teal-300 border border-teal-500/30">
          {d.totalParticipatingFacilities || 4} Participating Facilities
        </span>
      </div>

      {/* Metrics Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
        <div className="p-3 rounded-lg bg-muted/30 border border-border/40 space-y-1">
          <span className="text-muted-foreground text-[11px]">Exchange Surplus Offers</span>
          <div className="text-base font-bold text-teal-600">{d.activeSurplusOffersCount || offers.length}</div>
          <span className="text-[10px] text-muted-foreground">Available for transfer</span>
        </div>
        <div className="p-3 rounded-lg bg-muted/30 border border-border/40 space-y-1">
          <span className="text-muted-foreground text-[11px]">Active Shortages</span>
          <div className="text-base font-bold text-rose-500">{d.activeShortageAlertsCount || 0}</div>
          <span className="text-[10px] text-muted-foreground">Regional needs</span>
        </div>
        <div className="p-3 rounded-lg bg-muted/30 border border-border/40 space-y-1">
          <span className="text-muted-foreground text-[11px]">Transfer Velocity</span>
          <div className="text-base font-bold text-foreground">{d.regionalRedistributionVelocity || 88.5}%</div>
          <span className="text-[10px] text-muted-foreground">Dispatch SLA</span>
        </div>
        <div className="p-3 rounded-lg bg-muted/30 border border-border/40 space-y-1">
          <span className="text-muted-foreground text-[11px]">Sharing Policy</span>
          <div className="text-base font-bold text-foreground">Active</div>
          <span className="text-[10px] text-emerald-500">Mutual consent</span>
        </div>
      </div>

      {/* Published Surplus Offers Table */}
      {offers.length > 0 && (
        <div className="space-y-2">
          <span className="text-xs font-semibold text-foreground">Available Exchange Surplus Lots:</span>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-border/40 bg-muted/20 text-muted-foreground font-medium">
                  <th className="py-2 px-3">Medicine</th>
                  <th className="py-2 px-3">Offering Facility</th>
                  <th className="py-2 px-3">Batch</th>
                  <th className="py-2 px-3 text-right">Available Qty</th>
                  <th className="py-2 px-3">Expiry Date</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/30">
                {offers.map((of) => (
                  <tr key={of.id} className="hover:bg-muted/10">
                    <td className="py-2 px-3 font-medium text-foreground">{of.medicineName}</td>
                    <td className="py-2 px-3 text-muted-foreground">{of.offeringFacilityName}</td>
                    <td className="py-2 px-3 font-mono text-[11px]">{of.batchNumber}</td>
                    <td className="py-2 px-3 text-right font-semibold text-teal-600">{of.availableQuantity}</td>
                    <td className="py-2 px-3 text-muted-foreground text-[11px]">{of.expiryDate?.slice(0, 10)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Data Sharing Governance Notice */}
      <div className="p-2.5 rounded-lg bg-muted/20 border border-border/30 text-[11px] text-muted-foreground flex items-center justify-between">
        <span className="flex items-center gap-1.5">
          <ShieldCheck className="h-4 w-4 text-primary" />
          <span>Cross-tenant transactions require explicit dual approval under National Governance.</span>
        </span>
        <span className="font-mono text-[10px] bg-muted px-2 py-0.5 rounded">Tenant Isolated</span>
      </div>
    </div>
  );
};

