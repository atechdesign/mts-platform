import React from 'react'
import { render, screen } from '@testing-library/react'
import '@testing-library/jest-dom'

// Mock child components to focus on page composition
jest.mock('@/features/landing/components/Navbar', () => () => <nav data-testid="navbar" />)
jest.mock('@/features/landing/components/HeroSection', () => () => <section data-testid="hero-section" />)
jest.mock('@/features/landing/components/About', () => () => <section data-testid="about-section" />)
jest.mock('@/features/landing/components/DocumentVerifySearch', () => () => <section data-testid="document-verify-search" />)
jest.mock('@/features/landing/components/Services', () => () => <section data-testid="services-section" />)
jest.mock('@/features/landing/components/News', () => () => <section data-testid="news-section" />)
jest.mock('@/features/landing/components/Footer', () => () => <footer data-testid="footer" />)

// Import the page under test
import HomePage, { metadata } from '@/app/page'

describe('HomePage', () => {
  it('should render the page container', () => {
    const { container } = render(<HomePage />)
    expect(container.querySelector('section')).toBeInTheDocument()
  })

  it('should include the Navbar at the top', () => {
    render(<HomePage />)
    expect(screen.getByTestId('navbar')).toBeInTheDocument()
  })

  it('should render all main landing sections in order', () => {
    render(<HomePage />)
    const order = [
      screen.getByTestId('hero-section'),
      screen.getByTestId('about-section'),
      screen.getByTestId('document-verify-search'),
      screen.getByTestId('services-section'),
      screen.getByTestId('news-section'),
      screen.getByTestId('footer'),
    ]

    // Verify order by comparing node positions
    for (let i = 0; i < order.length - 1; i++) {
      const a = order[i]
      const b = order[i + 1]
      expect(a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    }
  })

  it('should define expected SEO metadata', () => {
    expect(metadata.title).toBe('Mineral Tracking System')
    expect(metadata.description).toBe('Mineral Tracking System — ລະບົບຕິດຕາມການເຄື່ອນຍ້າຍແຮ່ທາດ')
    expect(metadata.keywords).toBe('MTS, Mineral Tracking System, Lao Mineral, ແຮ່ທາດ')
    expect(metadata.applicationName).toBe('Mineral Tracking System')
    expect(metadata.robots).toEqual({ index: true, follow: true })
  })

  it('should have a wrapper div with expected top margin classes', () => {
    render(<HomePage />)
    const wrapper = screen.getByTestId('navbar').parentElement?.querySelector('div')
    expect(wrapper).toBeInTheDocument()
    expect(wrapper).toHaveClass('mt-[104px]', 'xl:mt-[120px]')
  })
})
