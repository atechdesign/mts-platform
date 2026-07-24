import React from 'react'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import '@testing-library/jest-dom'

// Mocks to isolate the Login page behavior
jest.mock('next/image', () => (props: any) => <img alt={props.alt} data-testid="next-image" />)
jest.mock('@/assets/icons/mts-logo.png', () => 'mts-logo.png')
jest.mock('@/features/landing/components/Navbar', () => () => <nav data-testid="navbar" />)
jest.mock('@/features/landing/components/Footer', () => () => <footer data-testid="footer" />)
// Decorative canvas backdrop — jsdom has no canvas context, so stub it out.
jest.mock('@/app/login/DiamondGridField', () => () => <div data-testid="diamond-grid" />)

// Mock i18n translation hook
jest.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key: string) => ({
      'login.form.title': 'Sign in to your account',
      'login.form.email_phone': 'Email or Phone',
      'login.form.email_phone_placeholder': 'Enter email or phone',
      'login.form.password': 'Password',
      'login.form.password_placeholder': 'Enter your password',
      'login.form.forgot_password': 'Forgot password?',
      'login.form.login_button': 'Login',
      'login.form.no_account': "Don't have an account?",
      'login.form.register_here': 'Register here',
    }[key] || key),
  }),
}))

// Mock react-hook-form Controller to avoid needing a real control object
jest.mock('react-hook-form', () => ({
  Controller: ({ render }: any) =>
    render({ field: { value: '', onChange: jest.fn() }, fieldState: {} }),
}))

// Mock next/navigation router
const pushMock = jest.fn()
jest.mock('next/navigation', () => ({
  useRouter: () => ({ push: pushMock }),
}))

// Mock useAuth hook to control form state and submission
const onLoginMock = jest.fn()
const handleSubmitMock = (fn: any) => (e?: any) => {
  if (e && typeof e.preventDefault === 'function') e.preventDefault()
  return fn()
}
const controlMock = {}

jest.mock('@/shared/hooks/auth', () => ({
  useAuth: () => ({
    loading: false,
    handleSubmit: handleSubmitMock,
    control: controlMock,
    onLogin: onLoginMock,
  }),
}))

// Mock InputTextfield to work as a controlled input with data-testid
jest.mock('@/shared/components/global/InputTextfield', () =>
  ({ label, placeholder, type = 'text', value, onChange, data_testid, disabled }: any) => (
    <input
      aria-label={label}
      placeholder={placeholder}
      type={type}
      value={value ?? ''}
      onChange={(e) => onChange?.(e.target.value)}
      data-testid={data_testid}
      disabled={disabled}
    />
  ),
)

// Import the page under test after mocks
import Login from '@/app/login/page'

describe('Login Page', () => {
  beforeEach(() => {
    jest.clearAllMocks()
  })

  // 1. Should render navbar, footer, and logo area
  it('should render layout elements and translated headings', () => {
    render(<Login />)
    expect(screen.getByTestId('navbar')).toBeInTheDocument()
    expect(screen.getByTestId('footer')).toBeInTheDocument()
    expect(screen.getByText('Mineral Tracking System')).toBeInTheDocument()
    expect(screen.getByText('ລະບົບຕິດຕາມແຮ່ທາດ')).toBeInTheDocument()
    expect(screen.getByText('Sign in to your account')).toBeInTheDocument()
  })

  // 2. Should render username and password inputs with placeholders
  it('should render input fields with expected placeholders', () => {
    render(<Login />)
    expect(screen.getByPlaceholderText('Enter email or phone')).toBeInTheDocument()
    expect(screen.getByPlaceholderText('Enter your password')).toBeInTheDocument()
  })

  // 3. Should call onLogin when form is submitted
  it('should submit form and call onLogin', async () => {
    render(<Login />)

    const submitButton = screen.getByTestId('login_button')
    fireEvent.click(submitButton)

    await waitFor(() => {
      expect(onLoginMock).toHaveBeenCalledTimes(1)
    })
  })

  // 4. Should navigate to register page when clicking register link
  it('should navigate to /register when clicking register text', () => {
    render(<Login />)
    // The register link is a Box with text 'Register here'
    fireEvent.click(screen.getByText('Register here'))
    expect(pushMock).toHaveBeenCalledWith('/register')
  })

  // 5. Should disable inputs and button when loading
  it('should disable inputs and button when loading is true', () => {
    // Override useAuth for this test to set loading true
    ;(require('@/shared/hooks/auth') as any).useAuth = () => ({
      loading: true,
      handleSubmit: handleSubmitMock,
      control: controlMock,
      onLogin: onLoginMock,
    })

    const { rerender } = render(<Login />)

    // inputs and button should be disabled
    expect(screen.getByTestId('username_input')).toBeDisabled()
    expect(screen.getByTestId('password_input')).toBeDisabled()
    expect(screen.getByTestId('login_button')).toBeDisabled()

    // revert mock and confirm enabled state
    ;(require('@/shared/hooks/auth') as any).useAuth = () => ({
      loading: false,
      handleSubmit: handleSubmitMock,
      control: controlMock,
      onLogin: onLoginMock,
    })
    rerender(<Login />)

    expect(screen.getByTestId('username_input')).not.toBeDisabled()
    expect(screen.getByTestId('password_input')).not.toBeDisabled()
    expect(screen.getByTestId('login_button')).not.toBeDisabled()
  })
})
