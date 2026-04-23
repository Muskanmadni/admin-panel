import React, { useState } from 'react'
import { useNavigate, Link } from 'react-router-dom'
import { Mail, Lock, Eye, EyeOff, ArrowRight } from 'lucide-react'
import AuthLayout from '../components/AuthLayout'
import { supabase } from '../lib/supabase'
import '../styles/Login.css'

interface LoginFormData {
  email: string
  password: string
}

interface LoginProps {
  setIsAuthenticated: (value: boolean) => void
}

export default function Login({ setIsAuthenticated }: LoginProps) {
  const navigate = useNavigate()
  const [formData, setFormData] = useState<LoginFormData>({ email: '', password: '' })
  const [errors, setErrors] = useState<Partial<LoginFormData & { general: string }>>({})
  const [showPassword, setShowPassword] = useState(false)
  const [isLoading, setIsLoading] = useState(false)

  const validateEmail = (email: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target
    setFormData(prev => ({ ...prev, [name]: value }))
    if (errors[name as keyof LoginFormData]) {
      setErrors(prev => ({ ...prev, [name]: '' }))
    }
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    const newErrors: Partial<LoginFormData> = {}

    if (!formData.email.trim()) newErrors.email = 'Email is required'
    else if (!validateEmail(formData.email)) newErrors.email = 'Please enter a valid email'
    if (!formData.password.trim()) newErrors.password = 'Password is required'

    if (Object.keys(newErrors).length > 0) {
      setErrors(newErrors)
      return
    }

    setIsLoading(true)

    try {
      const { data, error } = await supabase.auth.signInWithPassword({
        email: formData.email,
        password: formData.password
      })

      if (error) {
        setErrors({ email: error.message === 'Invalid login credentials' ? 'Invalid email or password' : error.message })
        return
      }

      if (data.user) {
        localStorage.setItem('token', data.session.access_token)
        localStorage.setItem('user_id', data.user.id)
        setIsAuthenticated(true)
        navigate('/dashboard')
      }
    } catch (error) {
      console.error('Login error:', error)
      setErrors({ email: 'An error occurred. Please try again.' })
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <AuthLayout title="Welcome Back" subtitle="Access Your Dashboard Securely">
      <form onSubmit={handleSubmit} className="login-form">

        {/* Email */}
        <div className="form-group">
          <label htmlFor="email">Email Address</label>
          <div className="input-wrapper">
            <Mail className="input-icon" size={20} />
            <input type="email" id="email" name="email" value={formData.email}
              onChange={handleChange} placeholder="you@example.com"
              className={errors.email ? 'error' : ''} />
          </div>
          {errors.email && <span className="error-text">{errors.email}</span>}
        </div>

        {/* Password */}
        <div className="form-group">
          <label htmlFor="password">Password</label>
          <div className="input-wrapper">
            <Lock className="input-icon" size={20} />
            <input type={showPassword ? 'text' : 'password'} id="password"
              name="password" value={formData.password} onChange={handleChange}
              placeholder="••••••••" className={errors.password ? 'error' : ''} />
            <button type="button" className="toggle-password"
              onClick={() => setShowPassword(!showPassword)}>
              {showPassword ? <EyeOff size={20} /> : <Eye size={20} />}
            </button>
          </div>
          {errors.password && <span className="error-text">{errors.password}</span>}
        </div>

        {/* Forgot Password */}
        <div className="forgot-password">
          <Link to="/forgot-password">Forgot Password?</Link>
        </div>

        {/* Submit */}
        <button type="submit" disabled={isLoading} className="submit-btn">
          {isLoading ? (<><span className="spinner"></span>Signing in...</>) : (<>Sign In<ArrowRight size={18} /></>)}
        </button>
      </form>

      <div className="toggle-auth">
        Don't have an account?{' '}<Link to="/signup">Sign up</Link>
      </div>
    </AuthLayout>
  )
}