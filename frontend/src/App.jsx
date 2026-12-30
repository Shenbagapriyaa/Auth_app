
import { useState, useEffect } from 'react'
import { Eye, EyeOff, ArrowLeft, Mail } from 'lucide-react'
import './App.css'

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000'

function App() {
  const [page, setPage] = useState('signup')

  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')

  const [resetToken, setResetToken] = useState('')

  const [showPassword, setShowPassword] = useState(false)
  const [showConfirmPassword, setShowConfirmPassword] = useState(false)

  const [emailError, setEmailError] = useState('')
  const [passwordError, setPasswordError] = useState('')
  const [message, setMessage] = useState('')
  const [loading, setLoading] = useState(false)

  const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

  const passwordPattern =
    /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z\d\s])\S{8,}$/

  // Read reset token from email link
  useEffect(() => {
    if (window.location.pathname === '/reset-password') {
      const token = new URLSearchParams(window.location.search).get('token')

      if (token) {
        setResetToken(token)
        setPage('reset')
      } else {
        setPage('reset')
        setMessage('Invalid or missing reset link. Please request a new one.')
      }
    }
  }, [])

  function handleEmailChange(e) {
    const value = e.target.value
    setEmail(value)

    if (value && !emailPattern.test(value)) {
      setEmailError('Please enter a valid email address')
    } else {
      setEmailError('')
    }
  }

  function handlePasswordChange(e) {
    const value = e.target.value
    setPassword(value)

    if (value && !passwordPattern.test(value)) {
      setPasswordError('Password does not meet the requirements')
    } else {
      setPasswordError('')
    }
  }

  function clearFields() {
    setEmail('')
    setPassword('')
    setConfirmPassword('')
    setEmailError('')
    setPasswordError('')
    setMessage('')
    setShowPassword(false)
    setShowConfirmPassword(false)
  }

  function switchPage() {
    setPage(page === 'signin' ? 'signup' : 'signin')
    clearFields()
  }

  async function handleSignup(e) {
    e.preventDefault()

    if (!emailPattern.test(email)) {
      setEmailError('Please enter a valid email address')
      return
    }

    if (!passwordPattern.test(password)) {
      setPasswordError('Please enter a valid password')
      return
    }

    if (password !== confirmPassword) {
      setPasswordError('Passwords do not match')
      return
    }

    setLoading(true)
    setMessage('')

    try {
      const response = await fetch(`${API_URL}/api/signup`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, email, password })
      })

      const data = await response.json()

      if (!response.ok) {
        setMessage(data.message)
        return
      }

      alert(data.message)
      setPage('signin')
      clearFields()
    } catch (error) {
      setMessage('Unable to connect to the server')
    } finally {
      setLoading(false)
    }
  }

  async function handleSignin(e) {
    e.preventDefault()

    if (!emailPattern.test(email)) {
      setEmailError('Please enter a valid email address')
      return
    }

    if (!password) {
      setPasswordError('Please enter your password')
      return
    }

    setLoading(true)
    setMessage('')

    try {
      const response = await fetch(`${API_URL}/api/signin`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password })
      })

      const data = await response.json()

      if (!response.ok) {
        setMessage(data.message)
        return
      }

      localStorage.setItem('token', data.token)
      localStorage.setItem('user', JSON.stringify(data.user))

      alert(data.message)
    } catch (error) {
      setMessage('Unable to connect to the server')
    } finally {
      setLoading(false)
    }
  }

  async function handleForgotPassword(e) {
    e.preventDefault()

    if (!emailPattern.test(email)) {
      setEmailError('Please enter a valid email address')
      return
    }

    setLoading(true)
    setMessage('')

    try {
      const response = await fetch(`${API_URL}/api/forgot-password`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email })
      })

      const data = await response.json()

      if (!response.ok) {
        setMessage(data.message)
        return
      }

      setMessage(data.message)
    } catch (error) {
      setMessage('Unable to connect to the server')
    } finally {
      setLoading(false)
    }
  }

  async function handleResetPassword(e) {
    e.preventDefault()

    if (!resetToken) {
      setMessage('Invalid or missing reset link. Please request a new one.')
      return
    }

    if (!passwordPattern.test(password)) {
      setPasswordError('Password does not meet the requirements')
      return
    }

    if (password !== confirmPassword) {
      setPasswordError('Passwords do not match')
      return
    }

    setLoading(true)
    setMessage('')

    try {
      const response = await fetch(`${API_URL}/api/reset-password`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          token: resetToken,
          password
        })
      })

      const data = await response.json()

      if (!response.ok) {
        setMessage(data.message)
        return
      }

      alert(data.message)
      window.history.replaceState({}, '', '/')
      setResetToken('')
      setPage('signin')
      clearFields()
    } catch (error) {
      setMessage('Unable to connect to the server')
    } finally {
      setLoading(false)
    }
  }

  function openForgotPassword() {
    clearFields()
    setPage('forgot')
  }

  function backToSignin() {
    clearFields()
    setPage('signin')
  }

  return (
    <div className="container">
      <form
        className="signup-form"
        onSubmit={
          page === 'signup'
            ? handleSignup
            : page === 'signin'
              ? handleSignin
              : page === 'forgot'
                ? handleForgotPassword
                : handleResetPassword
        }
      >
        {page === 'signup' && (
          <>
            <h1>Create Account</h1>
            <p>Sign up to get started</p>

            <label>Full Name</label>
            <input
              type="text"
              placeholder="Enter your name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
            />
          </>
        )}

        {page === 'signin' && (
          <>
            <h1>Welcome Back</h1>
            <p>Sign in to continue</p>
          </>
        )}

        {page === 'forgot' && (
          <>
            <button
              type="button"
              className="back-button"
              onClick={backToSignin}
            >
              <ArrowLeft size={18} /> Back to Sign In
            </button>

            <div className="form-icon">
              <Mail size={28} />
            </div>

            <h1>Forgot Password?</h1>
            <p>Enter your registered email to receive a password reset link.</p>
          </>
        )}

        {page === 'reset' && (
          <>
            <h1>Reset Password</h1>
            <p>Enter your new password below.</p>
          </>
        )}

        {page !== 'reset' && (
          <>
            <label>Email Address</label>
            <input
              type="email"
              placeholder="Enter your email address"
              value={email}
              onChange={handleEmailChange}
              required
            />

            {emailError && (
              <span className="error-message">{emailError}</span>
            )}
          </>
        )}

        {(page === 'signup' ||
          page === 'signin' ||
          page === 'reset') && (
          <>
            <label>{page === 'reset' ? 'New Password' : 'Password'}</label>

            <div className="password-box">
              <input
                type={showPassword ? 'text' : 'password'}
                placeholder="Enter your password"
                value={password}
                onChange={handlePasswordChange}
                required
              />

              <button
                type="button"
                className="eye-button"
                onClick={() => setShowPassword(!showPassword)}
                aria-label="Toggle password visibility"
              >
                {showPassword ? <EyeOff size={20} /> : <Eye size={20} />}
              </button>
            </div>

            {page !== 'signin' && (
              <>
                <span className="password-hint">
                  Password must contain at least 8 characters, one uppercase
                  letter, one lowercase letter, one number and one special character.
                </span>

                {passwordError && (
                  <span className="error-message">{passwordError}</span>
                )}

                <label>Confirm Password</label>

                <div className="password-box">
                  <input
                    type={showConfirmPassword ? 'text' : 'password'}
                    placeholder="Confirm your password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    required
                  />

                  <button
                    type="button"
                    className="eye-button"
                    onClick={() =>
                      setShowConfirmPassword(!showConfirmPassword)
                    }
                    aria-label="Toggle confirm password visibility"
                  >
                    {showConfirmPassword
                      ? <EyeOff size={20} />
                      : <Eye size={20} />}
                  </button>
                </div>
              </>
            )}
          </>
        )}

        {page === 'signin' && (
          <div className="forgot-link">
            <button
              type="button"
              onClick={openForgotPassword}
            >
              Forgot Password?
            </button>
          </div>
        )}

        {message && (
          <span className="message-text">{message}</span>
        )}

        <button
          type="submit"
          className="signup-button"
          disabled={loading}
        >
          {loading
            ? 'Please wait...'
            : page === 'signup'
              ? 'Create Account'
              : page === 'signin'
                ? 'Sign In'
                : page === 'forgot'
                  ? 'Send Reset Link'
                  : 'Reset Password'}
        </button>

        {(page === 'signup' || page === 'signin') && (
          <div className="switch-text">
            {page === 'signin'
              ? "Don't have an account? "
              : 'Already have an account? '}

            <button
              type="button"
              className="switch-button"
              onClick={switchPage}
            >
              {page === 'signin' ? 'Sign Up' : 'Sign In'}
            </button>
          </div>
        )}
      </form>
    </div>
  )
}

export default App
