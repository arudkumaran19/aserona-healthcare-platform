import { render, screen, fireEvent } from '@testing-library/react';
import { describe, it, expect, vi } from 'vitest';
import { BrowserRouter } from 'react-router-dom';
import { Breadcrumbs } from './Breadcrumbs';

describe('Breadcrumbs Component', () => {
  it('renders home icon and crumb sequence', () => {
    render(
      <BrowserRouter>
        <Breadcrumbs
          items={[
            { label: 'Redistribution', to: '/transfers' },
            { label: 'Transfer TR-2026-0042', isCurrent: true, copyableValue: 'TR-2026-0042' },
          ]}
        />
      </BrowserRouter>
    );

    expect(screen.getByRole('navigation', { name: /Breadcrumb navigation/i })).toBeInTheDocument();
    expect(screen.getByText('Redistribution')).toBeInTheDocument();
    expect(screen.getByText('Transfer TR-2026-0042')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Copy Transfer TR-2026-0042 identifier/i })).toBeInTheDocument();
  });

  it('copies identifier to clipboard when copy button clicked', async () => {
    const writeTextMock = vi.fn().mockResolvedValue(undefined);
    Object.assign(navigator, {
      clipboard: {
        writeText: writeTextMock,
      },
    });

    render(
      <BrowserRouter>
        <Breadcrumbs
          items={[
            { label: 'Inventory', to: '/inventory' },
            { label: 'Batch Detail', copyableValue: 'LOT-99214', isCurrent: true },
          ]}
        />
      </BrowserRouter>
    );

    const copyBtn = screen.getByRole('button', { name: /Copy Batch Detail identifier/i });
    fireEvent.click(copyBtn);

    expect(writeTextMock).toHaveBeenCalledWith('LOT-99214');
  });
});

