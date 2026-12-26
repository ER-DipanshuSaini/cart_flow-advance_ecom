import React, { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Mail, Lock, User, UserPlus, Phone } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { resendRegisterOtpApi } from '../../services/accountsApi';
import { Button, Input, Toggle, OtpVerification } from '../../components/ui';
import AuthLayout, { GoogleAuthButton, isValidEmail, useAuthToasts } from './AuthLayout';

export default function RegisterPage() {
  const [step, setStep] = useState('details'); // 'details' | 'otp'
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [agreeTerms, setAgreeTerms] = useState(false);
  const [cooldown, setCooldown] = useState(30);
  const [loading, setLoading] = useState(false);

  const { registerCustomer, verifyRegisterOtp } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const rawFrom = location.state?.from || new URLSearchParams(location.search).get('redirect');
  const redirectTo = typeof rawFrom === 'string' && rawFrom.startsWith('/') && !rawFrom.startsWith('//')
    ? rawFrom
    : '/account';
  const redirectQuery =
    redirectTo !== '/account' ? `?redirect=${encodeURIComponent(redirectTo)}` : '';
  const { toasts, addToast, removeToast } = useAuthToasts();

  const handleDetailsSubmit = async (e) => {
    e.preventDefault();
    if (!firstName.trim()) {
      addToast('error', 'First Name Required', 'Please enter your first name.');
      return;
    }
    if (!isValidEmail(email)) {
      addToast('error', 'Invalid Email', 'Please enter a valid email address.');
      return;
    }
    if (!password || password.length < 6) {
      addToast('error', 'Weak Password', 'Password must be at least 6 characters long.');
      return;
    }
    if (password !== confirmPassword) {
      addToast('error', 'Password Mismatch', 'Password and confirm password do not match.');
      return;
    }
    if (!agreeTerms) {
      addToast('error', 'Terms Required', 'Please accept the Terms of Service to continue.');
      return;
    }

    setLoading(true);
    try {
      const data = await registerCustomer({
        firstName: firstName.trim(),
        lastName: lastName.trim(),
        email: email.trim(),
        phone: phone.trim(),
        password,
        confirmPassword,
      });
      setCooldown(data?.cooldown_seconds || 30);
      setStep('otp');
      addToast('info', 'OTP Sent', `Verification OTP sent for ${email.trim()} (check emails).`);
    } catch (err) {
      if (err.errors?.retry_after_seconds) {
        setCooldown(err.errors.retry_after_seconds);
        setStep('otp');
      }
      addToast('error', 'Registration Failed', err.message || 'Could not start registration.');
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyOtp = async (enteredOtp) => {
    if (enteredOtp.length !== 6) {
      addToast('error', 'Incomplete OTP', 'Please enter all 6 digits of your verification code.');
      return;
    }

    setLoading(true);
    try {
      await verifyRegisterOtp({
        email: email.trim(),
        otp: Number(enteredOtp),
      });
      addToast('success', 'Account Verified', 'Welcome to CartFlow!');
      setTimeout(() => navigate(redirectTo, { replace: true }), 350);
    } catch (err) {
      addToast('error', 'Verification Failed', err.message || 'Invalid OTP code.');
    } finally {
      setLoading(false);
    }
  };

  const handleResendOtp = async () => {
    try {
      const res = await resendRegisterOtpApi(email.trim());
      setCooldown(res.data?.cooldown_seconds || 30);
      addToast('info', 'OTP Resent', `New OTP generated for ${email.trim()} (check email).`);
    } catch (err) {
      if (err.errors?.retry_after_seconds) {
        setCooldown(err.errors.retry_after_seconds);
      }
      addToast('error', 'Resend Blocked', err.message || 'Could not resend OTP.');
    }
  };

  return (
    <AuthLayout
      bannerImage="https://images.unsplash.com/photo-1593030761757-71fae45fa0e7?auto=format&fit=crop&w=1200&q=85"
      eyebrow="JOIN CARTFLOW"
      bannerTitle="Timeless menswear crafted in pure natural textiles."
      perks={[
        'Priority access to small-batch drops',
        'Save delivery addresses & track orders',
        'Member rewards & exclusive seasonal offers',
      ]}
      heading={step === 'details' ? 'Create Account' : 'Verify Your Email'}
      subheading={
        step === 'details'
          ? 'Join CartFlow for faster checkout, saved addresses, and order tracking.'
          : 'Confirm your email address to activate your account.'
      }
      toasts={toasts}
      onRemoveToast={removeToast}
      footer={
        <div className="cf-auth-switch-footer">
          <span>Already registered?</span>{' '}
          <Link to={`/login${redirectQuery}`} state={{ from: redirectTo }} className="cf-switch-auth-link">
            Sign in to account
          </Link>
        </div>
      }
    >
      {step === 'details' ? (
        <>
          <form onSubmit={handleDetailsSubmit} className="cf-auth-inputs-stack" noValidate>
            <div className="cf-auth-name-row">
              <Input
                label="First Name"
                type="text"
                required
                placeholder="Aarav"
                icon={User}
                value={firstName}
                onChange={(e) => setFirstName(e.target.value)}
              />
              <Input
                label="Last Name"
                type="text"
                placeholder="Sharma (Optional)"
                icon={User}
                value={lastName}
                onChange={(e) => setLastName(e.target.value)}
              />
            </div>

            <Input
              label="Email Address"
              type="email"
              required
              placeholder="you@example.com"
              icon={Mail}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />

            <Input
              label="Phone Number (Optional)"
              type="tel"
              placeholder="+91 98765 43210"
              icon={Phone}
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
            />

            <div className="cf-auth-name-row">
              <Input
                label="Password"
                type="password"
                required
                placeholder="At least 6 characters"
                icon={Lock}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
              <Input
                label="Confirm Password"
                type="password"
                required
                placeholder="Re-enter password"
                icon={Lock}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
              />
            </div>

            <div style={{ paddingTop: '4px' }}>
              <Toggle
                label="I agree to the Terms of Service & Privacy Policy"
                checked={agreeTerms}
                onChange={setAgreeTerms}
              />
            </div>

            <Button
              type="submit"
              variant="primary"
              size="lg"
              loading={loading}
              iconRight={UserPlus}
              className="cf-auth-primary-btn"
            >
              Send Verification OTP
            </Button>
          </form>

          <GoogleAuthButton />
        </>
      ) : (
        <OtpVerification
          email={email.trim()}
          onVerify={handleVerifyOtp}
          onResend={handleResendOtp}
          onBack={() => setStep('details')}
          resendCooldown={cooldown}
          loading={loading}
          submitLabel="Verify & Create Account"
        />
      )}
    </AuthLayout>
  );
}
