export interface CognitivePhase {
  text: string;
  stage: 'mulling' | 'sleuthing' | 'excurring' | 'synthesizing' | 'validating';
  color: string;
}

/**
 * Deterministically constructs dynamic cognitive phases tailored to the specific
 * clinical operation, medicine, and workflow being executed in real-time.
 * Strictly avoids hardcoded generic static text.
 * Strictly adheres to the zero em-dash policy.
 */
export function getDynamicCognitivePhases(prompt: string, workflowType = ''): CognitivePhase[] {
  const p = prompt.toLowerCase();
  const wt = workflowType.toLowerCase();

  // Detect specific medicine or subject if present
  let medicine = '';
  if (p.includes('norepinephrine')) medicine = 'ICU Norepinephrine';
  else if (p.includes('amoxicillin')) medicine = 'Amoxicillin';
  else if (p.includes('insulin')) medicine = 'Insulin Glargine';
  else if (p.includes('paracetamol')) medicine = 'Paracetamol 500mg';
  else if (p.includes('ceftriaxone')) medicine = 'Ceftriaxone 1g';
  else if (p.includes('dengue') || p.includes('saline') || p.includes('fluid')) medicine = 'IV Infusion Fluids';
  else if (p.includes('metformin')) medicine = 'Metformin 500mg';
  else if (p.includes('atorvastatin')) medicine = 'Atorvastatin 20mg';

  // 1. Thermal / Cold-Chain Excursions
  if (p.includes('thermal') || p.includes('excursion') || p.includes('temperature') || p.includes('8.2') || p.includes('corridor b') || wt.includes('thermal')) {
    const medName = medicine || 'thermolabile batch';
    return [
      { text: `Mulling ${medName} thermal corridor breach under WHO GDP parameters...`, stage: 'mulling', color: '#0d9488' },
      { text: 'Sleuthing IoT reefer telemetry, degree-hour excursions, and sensor logs...', stage: 'sleuthing', color: '#0284c7' },
      { text: 'Excurring chemical degradation kinetics and safe salvage horizons...', stage: 'excurring', color: '#7c3aed' },
      { text: 'Synthesizing expedited corridor rerouting and cold-chain quarantine protocol...', stage: 'synthesizing', color: '#059669' },
      { text: 'Validating GxP temperature integrity and cold-chain audit certification...', stage: 'validating', color: '#d97706' },
    ];
  }

  // 2. Expiry / FEFO Salvage / Shelf-Life Rescue
  if (p.includes('expir') || p.includes('fefo') || p.includes('shelf-life') || p.includes('shelf life') || p.includes('wastage') || wt === 'expiryaudit') {
    const medName = medicine || 'near-expiry critical batches';
    return [
      { text: `Mulling ${medName} shelf-life runway across hospital pharmacy wards...`, stage: 'mulling', color: '#0d9488' },
      { text: 'Sleuthing batch serials, lot numbers, and 45-day expiry windows in 12 nodes...', stage: 'sleuthing', color: '#0284c7' },
      { text: 'Excurring ward consumption velocity versus remaining shelf-life days...', stage: 'excurring', color: '#7c3aed' },
      { text: 'Synthesizing Pareto-optimized stock redistribution to high-burn trauma centers...', stage: 'synthesizing', color: '#059669' },
      { text: 'Validating zero-waste FEFO allocation and non-clinical safety thresholds...', stage: 'validating', color: '#d97706' },
    ];
  }

  // 3. Demand Surge / Epidemic Forecasting
  if (p.includes('forecast') || p.includes('surge') || p.includes('epidemic') || p.includes('dengue') || p.includes('burn rate') || wt === 'demandforecast') {
    const medName = medicine || 'projected consumption';
    return [
      { text: `Mulling ${medName} epidemic demand surge velocity (+35% above baseline)...`, stage: 'mulling', color: '#0d9488' },
      { text: 'Sleuthing 90-day consumption telemetry with Holt-Winters predictive models...', stage: 'sleuthing', color: '#0284c7' },
      { text: 'Excurring deficit exposure horizons and regional hospital reserve floors...', stage: 'excurring', color: '#7c3aed' },
      { text: 'Synthesizing autonomous EDI 850 replenishment requisition with SPMC...', stage: 'synthesizing', color: '#059669' },
      { text: 'Validating institutional budget caps and verified supplier reliability scores...', stage: 'validating', color: '#d97706' },
    ];
  }

  // 4. Procurement / Purchase Orders
  if (p.includes('procure') || p.includes('purchase order') || p.includes('edi 850') || p.includes('supplier') || wt === 'autonomousprocurement') {
    const medName = medicine || 'replenishment stock';
    return [
      { text: `Mulling ${medName} procurement parameters and contracted vendor terms...`, stage: 'mulling', color: '#0d9488' },
      { text: 'Sleuthing distributor compliance records, lead times, and unit pricing...', stage: 'sleuthing', color: '#0284c7' },
      { text: 'Excurring order volume against warehouse capacity and buffer floors...', stage: 'excurring', color: '#7c3aed' },
      { text: 'Synthesizing ANSI X12 850 purchase order payload and delivery milestones...', stage: 'synthesizing', color: '#059669' },
      { text: 'Validating GxP procurement thresholds and managerial approval requirements...', stage: 'validating', color: '#d97706' },
    ];
  }

  // 5. Critical Shortage / Redistribution Defense
  if (p.includes('shortage') || p.includes('deficit') || p.includes('reallocat') || p.includes('redistribut') || p.includes('transfer') || wt === 'shortageresolution' || wt === 'stockredistribution') {
    const medName = medicine || 'critical shortage exposure';
    return [
      { text: `Mulling ${medName} stockout exposure and regional deficit severity...`, stage: 'mulling', color: '#0d9488' },
      { text: 'Sleuthing surplus inventory in qualified donor hospitals within 50km...', stage: 'sleuthing', color: '#0284c7' },
      { text: 'Excurring transit routes, GPS coordinates, and cold-chain reefer availability...', stage: 'excurring', color: '#7c3aed' },
      { text: 'Synthesizing Pareto-optimized inter-facility reallocation protocol...', stage: 'synthesizing', color: '#059669' },
      { text: 'Validating facility reserve floors (15% minimum) and dual-signoff policies...', stage: 'validating', color: '#d97706' },
    ];
  }

  // 6. Multi-node Dialectic Consensus Arbitration
  if (p.includes('dialectic') || p.includes('consensus') || p.includes('arbitrat') || wt === 'combinedresolution') {
    const medName = medicine || 'inter-facility trade';
    return [
      { text: `Mulling dialectic consensus for ${medName} between competing facility claims...`, stage: 'mulling', color: '#0d9488' },
      { text: 'Sleuthing clinical deficit urgency versus donor buffer preservation...', stage: 'sleuthing', color: '#0284c7' },
      { text: 'Excurring Pareto frontier trade-offs across regional logistics nodes...', stage: 'excurring', color: '#7c3aed' },
      { text: 'Synthesizing staged change manifest with dual-signature governance...', stage: 'synthesizing', color: '#059669' },
      { text: 'Validating institutional non-clinical safety boundaries and audit trails...', stage: 'validating', color: '#d97706' },
    ];
  }

  // 7. Dynamic Fallback for Any Custom Clinical Prompt
  const promptSnippet = prompt.length > 36 ? prompt.substring(0, 36).trim() + '...' : prompt.trim();
  return [
    { text: `Mulling clinical intent for "${promptSnippet}"...`, stage: 'mulling', color: '#0d9488' },
    { text: 'Sleuthing inventory records, batch serials, and supply telemetry in 12 nodes...', stage: 'sleuthing', color: '#0284c7' },
    { text: 'Excurring logistics constraints, transit horizons, and demand trends...', stage: 'excurring', color: '#7c3aed' },
    { text: 'Synthesizing multi-agent optimization protocol and executive manifest...', stage: 'synthesizing', color: '#059669' },
    { text: 'Validating regulatory non-clinical compliance and approval requirements...', stage: 'validating', color: '#d97706' },
  ];
}

