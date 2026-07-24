import React from 'react'
import { render, screen, fireEvent } from '@testing-library/react'
import '@testing-library/jest-dom'

// Mock next/image to a simple img element
jest.mock('next/image', () => (props: any) => <img alt={props.alt} data-testid="next-image" src={props.src} />)

// Import component under test
import CardAssistant from '@/features/register/components/CardAssistant'

const baseAssistant = {
  file: { url: 'http://example.com/photo.jpg' },
  name: 'John',
  lastName: 'Doe',
  position: 'Assistant Manager',
  email: 'john.doe@example.com',
  code_phone: '+856',
  phone: '201234567',
}

describe('CardAssistant', () => {
  beforeEach(() => {
    jest.clearAllMocks()
  })

  // 1. Renders all assistant fields correctly
  it('should render assistant name, position, email and phone info', () => {
    render(<CardAssistant assistant={baseAssistant as any} index={1} />)

    expect(screen.getByText('ຜູ້ຊ່ວຍ#1')).toBeInTheDocument()
    expect(screen.getByText('John Doe')).toBeInTheDocument()
    expect(screen.getByText('Assistant Manager')).toBeInTheDocument()
    expect(screen.getByText('john.doe@example.com')).toBeInTheDocument()
    expect(screen.getByText('+856 201234567')).toBeInTheDocument()
  })

  // 2. Renders image with provided URL and alt
  it('should render assistant image with correct url and alt', () => {
    render(<CardAssistant assistant={baseAssistant as any} index={2} />)
    const img = screen.getByTestId('next-image') as HTMLImageElement
    expect(img).toBeInTheDocument()
    expect(img.getAttribute('src')).toBe('http://example.com/photo.jpg')
    expect(img.getAttribute('alt')).toBe('Assistant Image')
  })

  // 3. Calls onEdit when edit button clicked
  it('should call onEdit when edit button is clicked', () => {
    const onEdit = jest.fn()
    render(<CardAssistant assistant={baseAssistant as any} index={3} onEdit={onEdit} />)

    const editBtn = screen.getByTestId('edit-assistant-button-3')
    fireEvent.click(editBtn)
    expect(onEdit).toHaveBeenCalledTimes(1)
  })

  // 4. Calls onDelete when delete button clicked
  it('should call onDelete when delete button is clicked', () => {
    const onDelete = jest.fn()
    render(<CardAssistant assistant={baseAssistant as any} index={4} onDelete={onDelete} />)

    const delBtn = screen.getByTestId('delete-assistant-button-4')
    fireEvent.click(delBtn)
    expect(onDelete).toHaveBeenCalledTimes(1)
  })

  // 5. Handles missing optional fields gracefully
  it('should handle missing file url and code_phone without crashing', () => {
    const assistant = {
      ...baseAssistant,
      file: undefined,
      code_phone: undefined,
    }
    render(<CardAssistant assistant={assistant as any} index={5} />)

    // phone should still render with empty code prefix
    // The component renders without a leading space when code_phone is missing
    expect(screen.getByText('201234567')).toBeInTheDocument()

    // image should still be rendered with empty src
    const img = screen.getByTestId('next-image') as HTMLImageElement
    expect(img.getAttribute('src')).toBe('')
  })
})
