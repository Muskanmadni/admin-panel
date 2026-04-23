import React, { useState } from 'react'
import { Link } from 'react-router-dom'
import { User, Mail, Lock, Eye, EyeOff, ArrowRight, CheckCircle, Building, Globe } from 'lucide-react'
import AuthLayout from '../components/AuthLayout'
import { supabase, dbHelpers } from '../lib/supabase'
import '../styles/Signup.css' // Import the CSS file for styling
interface SignupFormData {
  orgName: string
  subdomain: string
  name: string
  email: string
  password: string
  confirmPassword: string
}

interface PasswordStrength {
  hasMinLength: boolean
  hasUppercase: boolean
  hasLowercase: boolean
  hasNumber: boolean
  hasSpecialChar: boolean
}

interface SubdomainCheckResult {
  available: boolean
  checking: boolean
  message: string
}

export default function Signup() {
  const [formData, setFormData] = useState<SignupFormData>({
    orgName: '',
    subdomain: '',
    name: '',
    email: '',
    password: '',
    confirmPassword: ''
  })
  const [errors, setErrors] = useState<Partial<SignupFormData>>({})
  const [subdomainCheck, setSubdomainCheck] = useState<SubdomainCheckResult>({
    available: false,
    checking: false,
    message: ''
  })
  const [showPassword, setShowPassword] = useState(false)
  const [showConfirmPassword, setShowConfirmPassword] = useState(false)
  const [isLoading, setIsLoading] = useState(false)
  const [emailSent, setEmailSent] = useState(false)

  // Debounce timer for subdomain validation
  let subdomainDebounceTimer: ReturnType<typeof setTimeout> | null = null

  const passwordStrength: PasswordStrength = {
    hasMinLength: formData.password.length >= 8,
    hasUppercase: /[A-Z]/.test(formData.password),
    hasLowercase: /[a-z]/.test(formData.password),
    hasNumber: /[0-9]/.test(formData.password),
    hasSpecialChar: /[!@#$%^&*(),.?":{}|<>]/.test(formData.password),
  }

  const isPasswordStrong = Object.values(passwordStrength).every(Boolean)

  const validateEmail = (email: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)

  const validateSubdomainFormat = (subdomain: string) => {
    // Only lowercase letters, numbers, and hyphens, must start with letter
    return /^[a-z][a-z0-9-]*$/.test(subdomain) && subdomain.length >= 3
  }

  const checkSubdomainAvailability = async (subdomain: string) => {
    if (!subdomain || subdomain.length < 3) {
      setSubdomainCheck({ available: false, checking: false, message: '' })
      return
    }

    if (!validateSubdomainFormat(subdomain)) {
      setSubdomainCheck({ 
        available: false, 
        checking: false, 
        message: 'Invalid format. Use lowercase letters, numbers, and hyphens only.' 
      })
      return
    }

    setSubdomainCheck({ available: false, checking: true, message: 'Checking availability...' })

    try {
      const { data, error } = await supabase
        .from('organizations')
        .select('id')
        .eq('subdomain', subdomain.toLowerCase())
        .single()

      if (error && error.code === 'PGRST116') {
        // No rows found - subdomain is available
        setSubdomainCheck({ available: true, checking: false, message: 'Subdomain is available!' })
      } else if (data) {
        // Subdomain already exists
        setSubdomainCheck({ available: false, checking: false, message: 'Subdomain is already taken.' })
      } else {
        setSubdomainCheck({ available: false, checking: false, message: 'Error checking subdomain.' })
      }
    } catch (err) {
      setSubdomainCheck({ available: false, checking: false, message: 'Error checking subdomain.' })
    }
  }

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target
    setFormData(prev => ({ ...prev, [name]: value }))
    
    if (errors[name as keyof SignupFormData]) {
      setErrors(prev => ({ ...prev, [name]: '' }))
    }

    // Handle subdomain validation with debounce
    if (name === 'subdomain') {
      if (subdomainDebounceTimer) {
        clearTimeout(subdomainDebounceTimer)
      }
      subdomainDebounceTimer = setTimeout(() => {
        checkSubdomainAvailability(value.toLowerCase().replace(/[^a-z0-9-]/g, '').replace(/^-/, ''))
      }, 500)
    }
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    const newErrors: Partial<SignupFormData> = {}

    // Validate organization name
    if (!formData.orgName.trim()) newErrors.orgName = 'Organization name is required'

    // Validate subdomain
    if (!formData.subdomain.trim()) {
      newErrors.subdomain = 'Subdomain is required'
    } else if (!validateSubdomainFormat(formData.subdomain)) {
      newErrors.subdomain = 'Invalid subdomain format'
    } else if (!subdomainCheck.available) {
      newErrors.subdomain = subdomainCheck.message || 'Subdomain is not available'
    }

    // Validate admin name
    if (!formData.name.trim()) newErrors.name = 'Name is required'
    
    // Validate email
    if (!formData.email.trim()) newErrors.email = 'Email is required'
    else if (!validateEmail(formData.email)) newErrors.email = 'Please enter a valid email'
    
    // Validate password
    if (!formData.password.trim()) newErrors.password = 'Password is required'
    else if (!isPasswordStrong) newErrors.password = 'Password does not meet all requirements'
    
    // Validate password confirmation
    if (!formData.confirmPassword.trim()) newErrors.confirmPassword = 'Please confirm your password'
    else if (formData.password !== formData.confirmPassword) newErrors.confirmPassword = 'Passwords do not match'

    if (Object.keys(newErrors).length > 0) {
      setErrors(newErrors)
      return
    }

    setIsLoading(true)

    try {
      // Step 1: Create the organization first
      const { data: orgData, error: orgError } = await supabase
        .from('organizations')
        .insert([
          {
            name: formData.orgName.trim(),
            subdomain: formData.subdomain.toLowerCase().trim(),
            owner_id: null // Will be updated after user creation
          }
        ])
        .select()
        .single()

      if (orgError) {
        // Check if it's a duplicate subdomain error
        if (orgError.code === '23505') {
          setErrors({ subdomain: 'Subdomain is already taken. Please choose another.' })
        } else {
          setErrors({ orgName: 'Failed to create organization. Please try again.' })
        }
        return
      }

      if (!orgData) {
        setErrors({ orgName: 'Failed to create organization. Please try again.' })
        return
      }

      const organizationId = orgData.id

      // Step 2: Create the admin user with org_id in metadata
      const { data: authData, error: authError } = await supabase.auth.signUp({
        email: formData.email,
        password: formData.password,
        options: {
          data: { 
            name: formData.name,
            org_id: organizationId,
            organization_name: formData.orgName.trim()
          },
          emailRedirectTo: `${window.location.origin}/login`
        }
      })

      if (authError) {
        // Rollback: Delete the organization if user creation fails
        await supabase.from('organizations').delete().eq('id', organizationId)
        setErrors({ email: authError.message })
        return
      }

      if (authData.user) {
        // Step 3: Update the organization with the owner_id
        await supabase
          .from('organizations')
          .update({ owner_id: authData.user.id })
          .eq('id', organizationId)

        // Step 4: Create user profile in Supabase
        await dbHelpers.createUserProfile({
          user_id: authData.user.id,
          name: formData.name,
          email: formData.email,
          role: 'admin',
          organization_id: organizationId
        })

        // Step 5: Create user in Neon database via backend API
        await fetch('/api/v1/users/register', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            user_id: authData.user.id,
            email: formData.email,
            full_name: formData.name,
            role: 'admin',
            tenant_id: organizationId
          })
        })

        setEmailSent(true)
      }
    } catch (error) {
      console.error('Signup error:', error)
      setErrors({ email: 'An error occurred. Please try again.' })
    } finally {
      setIsLoading(false)
    }
  }

  // ✅ Show this screen after signup
  if (emailSent) {
    return (
      <AuthLayout title="Check Your Email" subtitle="We've sent you a confirmation link">
        <div className="email-sent-container">
          <CheckCircle size={64} className="email-sent-icon" />
          <p className="email-sent-text">
            A confirmation link has been sent to <strong>{formData.email}</strong>.
            Please check your inbox and click the link to activate your account.
          </p>
          <p className="email-sent-note">
            After confirming, you'll be redirected to the login page.
          </p>
          <Link to="/login" className="submit-btn" style={{ textAlign: 'center', display: 'block', marginTop: '1rem' }}>
            Go to Login
          </Link>
        </div>
      </AuthLayout>
    )
  }

  return (
    <AuthLayout title="Create Account" subtitle="Join our platform in seconds">
      <form onSubmit={handleSubmit} className="signup-form">

        {/* Organization Name */}
        <div className="form-group">
          <label htmlFor="orgName">Organization Name</label>
          <div className="input-wrapper">
            <Building className="input-icon" size={20} />
            <input type="text" id="orgName" name="orgName" value={formData.orgName}
              onChange={handleChange} placeholder="Acme Corporation"
              className={errors.orgName ? 'error' : ''} />
          </div>
          {errors.orgName && <span className="error-text">{errors.orgName}</span>}
        </div>

        {/* Subdomain */}
        <div className="form-group">
          <label htmlFor="subdomain">Subdomain</label>
          <div className="input-wrapper">
            <Globe className="input-icon" size={20} />
            <div className="subdomain-input-group">
              <input type="text" id="subdomain" name="subdomain" value={formData.subdomain}
                onChange={handleChange} placeholder="your-company"
                className={`${errors.subdomain ? 'error' : ''} ${subdomainCheck.available ? 'success' : ''}`}
                autoComplete="off" />
              <span className="subdomain-suffix">.yourapp.com</span>
            </div>
            {subdomainCheck.checking && (
              <span className="subdomain-status checking">
                <span className="spinner-small"></span> Checking...
              </span>
            )}
            {subdomainCheck.available && !subdomainCheck.checking && (
              <span className="subdomain-status available">
                ✓ {subdomainCheck.message}
              </span>
            )}
            {!subdomainCheck.available && !subdomainCheck.checking && subdomainCheck.message && (
              <span className="subdomain-status taken">
                ✗ {subdomainCheck.message}
              </span>
            )}
          </div>
          {errors.subdomain && <span className="error-text">{errors.subdomain}</span>}
          <span className="form-hint">Choose a unique subdomain for your organization (min 3 characters)</span>
        </div>

        {/* Admin Name */}
        <div className="form-group">
          <label htmlFor="name">Admin Full Name</label>
          <div className="input-wrapper">
            <User className="input-icon" size={20} />
            <input type="text" id="name" name="name" value={formData.name}
              onChange={handleChange} placeholder="John Doe"
              className={errors.name ? 'error' : ''} />
          </div>
          {errors.name && <span className="error-text">{errors.name}</span>}
        </div>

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
            <button type="button" className="toggle-password" onClick={() => setShowPassword(!showPassword)}>
              {showPassword ? <EyeOff size={20} /> : <Eye size={20} />}
            </button>
          </div>
          {errors.password && <span className="error-text">{errors.password}</span>}

          {/* Password strength checklist */}
          {formData.password.length > 0 && (
            <ul className="password-checklist">
              <li className={passwordStrength.hasMinLength ? 'valid' : 'invalid'}>✔ At least 8 characters</li>
              <li className={passwordStrength.hasUppercase ? 'valid' : 'invalid'}>✔ At least one uppercase letter (A-Z)</li>
              <li className={passwordStrength.hasLowercase ? 'valid' : 'invalid'}>✔ At least one lowercase letter (a-z)</li>
              <li className={passwordStrength.hasNumber ? 'valid' : 'invalid'}>✔ At least one number (0-9)</li>
              <li className={passwordStrength.hasSpecialChar ? 'valid' : 'invalid'}>✔ At least one special character (!@#$...)</li>
            </ul>
          )}
        </div>

        {/* Confirm Password */}
        <div className="form-group">
          <label htmlFor="confirmPassword">Confirm Password</label>
          <div className="input-wrapper">
            <Lock className="input-icon" size={20} />
            <input type={showConfirmPassword ? 'text' : 'password'} id="confirmPassword"
              name="confirmPassword" value={formData.confirmPassword} onChange={handleChange}
              placeholder="••••••••" className={errors.confirmPassword ? 'error' : ''} />
            <button type="button" className="toggle-password" onClick={() => setShowConfirmPassword(!showConfirmPassword)}>
              {showConfirmPassword ? <EyeOff size={20} /> : <Eye size={20} />}
            </button>
          </div>
          {errors.confirmPassword && <span className="error-text">{errors.confirmPassword}</span>}
        </div>

        {/* Submit */}
        <button type="submit" disabled={isLoading} className="submit-btn">
          {isLoading ? (<><span className="spinner"></span>Creating Account...</>) : (<>Create Account<ArrowRight size={18} /></>)}
        </button>
      </form>

      <div className="toggle-auth">
        Already have an account?{' '}<Link to="/login">Sign in</Link>
      </div>
    </AuthLayout>
  )
}