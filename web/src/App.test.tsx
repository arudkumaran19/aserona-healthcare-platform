import { describe, expect, it } from 'vitest'
import '@testing-library/jest-dom'
import { render, screen } from '@testing-library/react'
import App from './App'

import { BRAND } from './constants/branding'

describe('App', () => {
  it('renders the Aserona application title', () => {
    render(<App />)

    expect(
      screen.getAllByText(BRAND.name)[0],
    ).toBeInTheDocument()
  })

  it('renders exactly one Transfers link in the sidebar navigation without duplicate groups', () => {
    render(<App />)

    const transferLinks = screen.getAllByRole('link', { name: /transfers/i })
    expect(transferLinks).toHaveLength(1)
    expect(transferLinks[0]).toHaveAttribute('href', '/transfers')

    const redistributionHeadings = screen.getAllByText('Redistribution')
    expect(redistributionHeadings).toHaveLength(1)
  })
})
