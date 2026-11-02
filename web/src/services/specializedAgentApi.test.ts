/** @vitest-environment jsdom */
import { describe, expect, it, vi, beforeEach } from 'vitest';
import { specializedAgentApi } from './specializedAgentApi';

describe('specializedAgentApi', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it('calls cold-chain evaluate endpoint with correct payload', async () => {
    const mockResponse = {
      batch_number: 'LOT-123',
      action: 'ACCEPT',
      mean_kinetic_temperature_c: 4.5,
    };

    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ data: mockResponse }),
    });
    vi.stubGlobal('fetch', fetchMock);

    const res = await specializedAgentApi.evaluateColdChain({
      batch_number: 'LOT-123',
      facility_id: 'fac-1',
      readings_celsius: [4.0, 5.0],
    });

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(res.batch_number).toBe('LOT-123');
    expect(res.action).toBe('ACCEPT');
  });

  it('calls recall containment endpoint with correct payload', async () => {
    const mockResponse = {
      recall_id: 'REC-01',
      total_units_quarantined: 50,
      containment_status: 'FULLY_CONTAINED',
    };

    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ data: mockResponse }),
    });
    vi.stubGlobal('fetch', fetchMock);

    const res = await specializedAgentApi.executeRecallContainment({
      recall_id: 'REC-01',
      target_lot_number: 'LOT-X',
      target_gtin: '00300012345671',
    });

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(res.recall_id).toBe('REC-01');
    expect(res.total_units_quarantined).toBe(50);
  });

  it('calls formulary equivalents endpoint', async () => {
    const mockResponse = {
      origin_medicine_id: 'MED-1',
      candidates_count: 2,
    };

    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ data: mockResponse }),
    });
    vi.stubGlobal('fetch', fetchMock);

    const res = await specializedAgentApi.findFormularyEquivalents({
      medicine_id: 'MED-1',
    });

    expect(res.candidates_count).toBe(2);
  });
});
