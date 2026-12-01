import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Eye,
  FileText,
  KeyRound,
  Lock,
  QrCode,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Watch,
  Waves,
} from 'lucide-react';
import type { DeviceType, FamilyStatePayload, UserRole } from '../types';
import { BrandFooter } from './BrandFooter';
import { CoppaTermsModal } from './CoppaTermsView';

interface AuthScreenProps {
  onAuthenticated: (token: string, state: FamilyStatePayload) => void;
}

export const AuthScreen: React.FC<AuthScreenProps> = ({ onAuthenticated }) => {
  const [tab, setTab] = useState<'login' | 'signup' | 'superadmin'>('login');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [infoBanner, setInfoBanner] = useState<string | null>(null);
  const [showCoppaModal, setShowCoppaModal] = useState(false);

  // Super Admin Bootstrap Status
  const [superAdminStatus, setSuperAdminStatus] = useState<{
    configured: boolean;
    source: 'env' | 'claimed' | 'unclaimed';
  } | null>(null);
  const [adminPassword, setAdminPassword] = useState('');
  const [adminConfirmPassword, setAdminConfirmPassword] = useState('');

  useEffect(() => {
    fetch('/api/auth/superadmin-status')
      .then((r) => r.json())
      .then((data) => {
        if (typeof data.configured === 'boolean') setSuperAdminStatus(data);
      })
      .catch(() => {});
  }, []);

  // Login fields pre-filled for Hassan
  const [identifier, setIdentifier] = useState('hassa@KinderShield');
  const [password, setPassword] = useState('1234');
  const [requires2FA, setRequires2FA] = useState(false);
  const [twoFactorCode, setTwoFactorCode] = useState('');

  // Signup 3-step onboarding (< 3 min)
  const [signupStep, setSignupStep] = useState<1 | 2 | 3>(1);
  const [parentName, setParentName] = useState('');
  const [phone, setPhone] = useState('+92 300 ');
  const [email, setEmail] = useState('');
  const [signupPassword, setSignupPassword] = useState('');
  const [relationship, setRelationship] = useState('Mother');
  const [pin, setPin] = useState('1234');
  const [coppaAccepted, setCoppaAccepted] = useState(true);
  const [otpSent, setOtpSent] = useState(false);
  const [otpCode, setOtpCode] = useState('');

  // Step 2: Emergency Contacts (Min 2)
  const [contact1Name, setContact1Name] = useState('');
  const [contact1Phone, setContact1Phone] = useState('+92 300 ');
  const [contact1Rel, setContact1Rel] = useState('Father');
  const [contact2Name, setContact2Name] = useState('');
  const [contact2Phone, setContact2Phone] = useState('+92 300 ');
  const [contact2Rel, setContact2Rel] = useState('Grandmother');

  // Step 3: Add Kid + Pair Chip
  const [kidName, setKidName] = useState('');
  const [kidAge, setKidAge] = useState(7);
  const [kidGender, setKidGender] = useState<'Girl' | 'Boy'>('Girl');
  const [kidSchool, setKidSchool] = useState('Beacon High School');
  const [kidClass, setKidClass] = useState('Grade 2-A');
  const [kidBlood, setKidBlood] = useState('O+');
  const [kidAllergies] = useState('None');
  const [chipId, setChipId] = useState('KS-542190');
  const [deviceType, setDeviceType] = useState<DeviceType>('watch');
  const [testResult, setTestResult] = useState<{
    signalBars: number;
    batteryPct: number;
    locationName: string;
  } | null>(null);

  const [sessionTokenDraft, setSessionTokenDraft] = useState<string>('');
  const [draftState, setDraftState] = useState<FamilyStatePayload | null>(null);

  const handleHassanQuickSignIn = async () => {
    setError(null);
    setLoading(true);
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          identifier: 'hassa@KinderShield',
          password: '1234',
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Hassan sign in failed');
      onAuthenticated(data.token, data.state);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to connect');
    } finally {
      setLoading(false);
    }
  };

  const handleDemoLogin = async (role: UserRole) => {
    setError(null);
    setLoading(true);
    try {
      const res = await fetch('/api/auth/demo', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ role }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to launch demo');
      onAuthenticated(data.token, data.state);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to connect');
    } finally {
      setLoading(false);
    }
  };

  const handleSuperAdminSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const isUnclaimed = superAdminStatus && !superAdminStatus.configured;
    if (isUnclaimed) {
      if (adminPassword.length < 4) {
        setError('Super Administrator password must be at least 4 characters.');
        return;
      }
      if (adminPassword !== adminConfirmPassword) {
        setError('Passwords do not match.');
        return;
      }
    }
    setLoading(true);
    try {
      const endpoint = isUnclaimed ? '/api/auth/superadmin-claim' : '/api/auth/superadmin-login';
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password: adminPassword }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Super Admin authentication failed');
      onAuthenticated(data.token, data.state);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Super Admin login failed');
    } finally {
      setLoading(false);
    }
  };

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          identifier,
          password,
          twoFactorCode: requires2FA ? twoFactorCode : undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Sign in failed');
      if (data.requires2FA) {
        setRequires2FA(true);
        setInfoBanner(
          `2FA code sent to ${data.phoneMasked}. Preview verification code: ${data.previewOtp}`
        );
        return;
      }
      onAuthenticated(data.token, data.state);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Login failed');
    } finally {
      setLoading(false);
    }
  };

  const handleRequestOtp = async () => {
    setError(null);
    setLoading(true);
    try {
      const res = await fetch('/api/auth/request-otp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phone }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not send OTP');
      setOtpSent(true);
      setInfoBanner(`SMS OTP sent to ${data.phone}. Preview OTP: ${data.previewOtp}`);
      setOtpCode(data.previewOtp);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'OTP failed');
    } finally {
      setLoading(false);
    }
  };

  const handleSignupStep1 = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!coppaAccepted) {
      setError('Please accept the COPPA Parental Consent & Terms of Service to continue.');
      return;
    }
    setError(null);
    setLoading(true);
    try {
      const res = await fetch('/api/auth/signup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: parentName,
          phone,
          email,
          password: signupPassword,
          relationship,
          otp: otpCode,
          pin,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not create parent account');
      setSessionTokenDraft(data.token);
      setDraftState(data.state);
      setInfoBanner('Parent account verified! Now add 2 emergency contacts.');
      setSignupStep(2);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Signup failed');
    } finally {
      setLoading(false);
    }
  };

  const handleSignupStep2 = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!contact1Name.trim() || !contact2Name.trim()) {
      setError('Please add at least 2 emergency contacts for SOS escalation.');
      return;
    }
    setLoading(true);
    try {
      const r1 = await fetch('/api/contacts', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${sessionTokenDraft}`,
        },
        body: JSON.stringify({
          name: contact1Name,
          phone: contact1Phone,
          relationship: contact1Rel,
          isPrimary: true,
        }),
      });
      if (!r1.ok) throw new Error('Failed to save primary emergency contact');

      const r2 = await fetch('/api/contacts', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${sessionTokenDraft}`,
        },
        body: JSON.stringify({
          name: contact2Name,
          phone: contact2Phone,
          relationship: contact2Rel,
          isPrimary: false,
        }),
      });
      const d2 = await r2.json();
      if (!r2.ok) throw new Error(d2.error || 'Failed to save second contact');
      setDraftState(d2.state);
      setInfoBanner('Emergency contacts saved! Now add your child and pair their chip.');
      setSignupStep(3);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save contacts');
    } finally {
      setLoading(false);
    }
  };

  const handleTestChip = async () => {
    setError(null);
    setLoading(true);
    try {
      const res = await fetch('/api/devices/test-connection', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${sessionTokenDraft}`,
        },
        body: JSON.stringify({ chipId, deviceType }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Chip connection test failed');
      setTestResult({
        signalBars: data.signalBars,
        batteryPct: data.batteryPct,
        locationName: data.locationName,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Test failed');
    } finally {
      setLoading(false);
    }
  };

  const handleSignupStep3 = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await fetch('/api/kids', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${sessionTokenDraft}`,
        },
        body: JSON.stringify({
          name: kidName,
          age: kidAge,
          gender: kidGender,
          school: kidSchool,
          className: kidClass,
          bloodGroup: kidBlood,
          allergies: kidAllergies,
          chipId,
          deviceType,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not pair child device');
      onAuthenticated(sessionTokenDraft, data.state);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Pairing failed');
    } finally {
      setLoading(false);
    }
  };

  const hardwareList = [
    {
      icon: <Watch className="h-5 w-5 text-[#2563EB]" />,
      name: 'Kinder Shield Smart Watch',
      spec: '2-Way Voice · 3-Second SOS Button · 4G LTE-M',
    },
    {
      icon: <Waves className="h-5 w-5 text-[#0EA5E9]" />,
      name: 'Soft Silicone Safety Bracelet',
      spec: 'IP67 Waterproof · 3–5 Day Battery · Geo-fence Chip',
    },
    {
      icon: <Sparkles className="h-5 w-5 text-[#2563EB]" />,
      name: 'Discreet Pony / Hair Clip',
      spec: 'GPS + LBS + WiFi · Accelerometer Fall Detection',
    },
  ];

  return (
    <div className="min-h-screen flex flex-col bg-[#F4F8FF] text-[#0F172A]">
      {/* Blue & White Brand Header */}
      <header className="ks-header-gradient border-b border-[#DBEAFE] px-4 py-6">
        <div className="mx-auto flex max-w-6xl flex-col items-center text-center gap-3">
          <img
            src="/src/assets/images/kinder_shield_logo_1796044341044.jpg"
            alt="Kinder Shield Logo"
            referrerPolicy="no-referrer"
            className="h-16 w-16 rounded-2xl border border-[#DBEAFE] bg-white object-cover shadow-sm"
          />
          <div>
            <h1 className="font-display text-3xl font-bold tracking-tight text-[#0F172A]">
              Kinder Shield
            </h1>
            <p className="mt-0.5 text-sm font-semibold text-[#475569]">
              Keeping little ones safe, always.
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-4 text-xs font-bold text-[#0F172A]">
            <span>Watch · Bracelet · Pony Clip</span>
            <span className="text-[#2563EB]" aria-hidden="true">·</span>
            <span>Blue &amp; White Safety Suite</span>
            <span className="text-[#2563EB]" aria-hidden="true">·</span>
            <button
              type="button"
              onClick={() => setShowCoppaModal(true)}
              className="text-[#2563EB] hover:underline flex items-center gap-1 cursor-pointer"
            >
              <FileText className="h-3.5 w-3.5" />
              COPPA &amp; Website Terms
            </button>
          </div>
        </div>
      </header>

      {/* Main Two-Column Auth + List-Based Showcase */}
      <main className="mx-auto grid w-full max-w-6xl flex-1 grid-cols-1 items-stretch gap-8 px-4 py-8 lg:grid-cols-12 lg:py-10">
        {/* Left: Auth & 3-Minute Onboarding */}
        <section className="lg:col-span-6 flex flex-col">
          <div className="ks-card flex-1 p-6 sm:p-8 flex flex-col justify-between bg-white">
            <div>
              <div className="grid grid-cols-3 gap-1.5 rounded-full bg-[#F4F8FF] border border-[#DBEAFE] p-1.5">
                <button
                  type="button"
                  onClick={() => {
                    setTab('login');
                    setError(null);
                  }}
                  className={`min-h-[44px] rounded-full text-xs sm:text-sm font-bold transition cursor-pointer ${
                    tab === 'login'
                      ? 'bg-[#2563EB] text-white shadow-sm'
                      : 'text-[#475569] hover:text-[#0F172A]'
                  }`}
                >
                  Parent Sign In
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setTab('signup');
                    setError(null);
                  }}
                  className={`min-h-[44px] rounded-full text-xs sm:text-sm font-bold transition cursor-pointer ${
                    tab === 'signup'
                      ? 'bg-[#0EA5E9] text-white shadow-sm'
                      : 'text-[#475569] hover:text-[#0F172A]'
                  }`}
                >
                  Sign Up
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setTab('superadmin');
                    setError(null);
                  }}
                  className={`min-h-[44px] rounded-full text-xs sm:text-sm font-bold transition cursor-pointer ${
                    tab === 'superadmin'
                      ? 'bg-[#0F172A] text-white shadow-sm'
                      : 'text-[#475569] hover:text-[#0F172A]'
                  }`}
                >
                  Super Admin
                </button>
              </div>

              {error && (
                <div className="mt-4 rounded-xl border border-[#EF4444]/40 bg-[#EF4444]/10 px-4 py-3 text-sm font-semibold text-[#B91C1C]">
                  {error}
                </div>
              )}
              {infoBanner && (
                <div className="mt-4 rounded-xl border border-[#2563EB]/30 bg-[#EFF6FF] px-4 py-3 text-sm font-semibold text-[#0F172A]">
                  {infoBanner}
                </div>
              )}

              {tab === 'login' ? (
                <form onSubmit={handleLoginSubmit} className="mt-6 space-y-4">
                  <div>
                    <label className="block text-sm font-bold text-[#0F172A]">
                      Username / Email / Pakistan Phone (+92)
                    </label>
                    <input
                      type="text"
                      value={identifier}
                      onChange={(e) => setIdentifier(e.target.value)}
                      placeholder="hassa@KinderShield"
                      className="mt-1.5 w-full min-h-[48px] rounded-xl border border-[#DBEAFE] bg-[#F4F8FF] px-4 text-sm font-semibold text-[#0F172A] focus:border-[#2563EB] focus:outline-none"
                      required
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-bold text-[#0F172A]">Password</label>
                    <input
                      type="password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Enter password (1234)"
                      className="mt-1.5 w-full min-h-[48px] rounded-xl border border-[#DBEAFE] bg-[#F4F8FF] px-4 text-sm text-[#0F172A] focus:border-[#2563EB] focus:outline-none"
                      required
                    />
                    <p className="mt-1.5 text-xs text-[#475569]">
                      Hassan Parent Login:{' '}
                      <span className="font-mono-num font-bold text-[#2563EB]">
                        hassa@KinderShield
                      </span>{' '}
                      / Password:{' '}
                      <span className="font-mono-num font-bold text-[#2563EB]">1234</span>
                    </p>
                  </div>

                  {requires2FA && (
                    <div>
                      <label className="block text-sm font-bold text-[#0F172A]">
                        2FA SMS Verification Code
                      </label>
                      <input
                        type="text"
                        value={twoFactorCode}
                        onChange={(e) => setTwoFactorCode(e.target.value)}
                        placeholder="6-digit verification code"
                        className="mt-1.5 w-full min-h-[48px] rounded-xl border border-[#2563EB] bg-[#F4F8FF] px-4 font-mono-num text-sm text-[#0F172A] focus:outline-none"
                        required
                      />
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={loading}
                    className="w-full min-h-[48px] rounded-full bg-[#2563EB] px-6 py-3 text-base font-bold text-white shadow-sm hover:bg-[#1D4ED8] transition cursor-pointer disabled:opacity-60"
                  >
                    {requires2FA ? 'Verify 2FA & Sign In' : 'Sign In to Kinder Shield'}
                  </button>
                </form>
              ) : tab === 'superadmin' ? (
                <form onSubmit={handleSuperAdminSubmit} className="mt-6 space-y-4">
                  <div className="rounded-2xl border border-[#DBEAFE] bg-[#EFF6FF] p-4 space-y-1.5">
                    <p className="text-sm font-bold text-[#0F172A] flex items-center gap-2">
                      <Lock className="h-4 w-4 text-[#2563EB]" />
                      {superAdminStatus && !superAdminStatus.configured
                        ? 'Claim & Set Super Administrator Password'
                        : 'Super Administrator Sign In'}
                    </p>
                    <p className="text-xs text-[#475569]">
                      {superAdminStatus && !superAdminStatus.configured
                        ? 'First-run setup: Set your private Super Administrator password below. Once claimed, this setup screen locks automatically.'
                        : 'Sign in with your Super Administrator password (or configured SUPERADMIN_PASSCODE) for global edit access across all users, 6 bots, chips, zones, and SOS overrides.'}
                    </p>
                  </div>

                  <div>
                    <label className="block text-sm font-bold text-[#0F172A]">
                      Super Administrator Account
                    </label>
                    <input
                      type="text"
                      readOnly
                      value="superadmin@KinderShield"
                      className="mt-1.5 w-full min-h-[46px] rounded-xl border border-[#DBEAFE] bg-[#F4F8FF] px-4 font-mono-num text-sm font-bold text-[#475569]"
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-bold text-[#0F172A]">
                      {superAdminStatus && !superAdminStatus.configured
                        ? 'Create Super Admin Password'
                        : 'Super Admin Password'}
                    </label>
                    <input
                      type="password"
                      value={adminPassword}
                      onChange={(e) => setAdminPassword(e.target.value)}
                      placeholder="Enter strong Super Admin password"
                      className="mt-1.5 w-full min-h-[48px] rounded-xl border border-[#DBEAFE] bg-[#F4F8FF] px-4 text-sm text-[#0F172A] focus:border-[#2563EB] focus:outline-none"
                      required
                    />
                  </div>

                  {superAdminStatus && !superAdminStatus.configured && (
                    <div>
                      <label className="block text-sm font-bold text-[#0F172A]">
                        Confirm Super Admin Password
                      </label>
                      <input
                        type="password"
                        value={adminConfirmPassword}
                        onChange={(e) => setAdminConfirmPassword(e.target.value)}
                        placeholder="Re-enter password to lock & claim"
                        className="mt-1.5 w-full min-h-[48px] rounded-xl border border-[#DBEAFE] bg-[#F4F8FF] px-4 text-sm text-[#0F172A] focus:border-[#2563EB] focus:outline-none"
                        required
                      />
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={loading}
                    className="w-full min-h-[48px] rounded-full bg-[#0F172A] px-6 py-3 text-base font-bold text-white shadow-sm hover:bg-[#1E293B] transition cursor-pointer disabled:opacity-60"
                  >
                    {superAdminStatus && !superAdminStatus.configured
                      ? 'Set Password & Open Super Admin'
                      : 'Sign In as Super Administrator'}
                  </button>
                </form>
              ) : (
                <div className="mt-6">
                  <div className="mb-5 flex items-center justify-between text-xs font-bold text-[#475569]">
                    <span className={signupStep === 1 ? 'text-[#2563EB]' : ''}>
                      1. Parent + OTP
                    </span>
                    <span>→</span>
                    <span className={signupStep === 2 ? 'text-[#2563EB]' : ''}>
                      2. Emergency Contacts
                    </span>
                    <span>→</span>
                    <span className={signupStep === 3 ? 'text-[#2563EB]' : ''}>
                      3. Kid + Pair Chip
                    </span>
                  </div>

                  {signupStep === 1 && (
                    <form onSubmit={handleSignupStep1} className="space-y-3.5">
                      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                        <div>
                          <label className="block text-xs font-bold text-[#0F172A]">
                            Parent Full Name
                          </label>
                          <input
                            type="text"
                            value={parentName}
                            onChange={(e) => setParentName(e.target.value)}
                            placeholder="e.g. Hassan Ali"
                            className="mt-1 w-full min-h-[48px] rounded-xl border border-[#DBEAFE] bg-[#F4F8FF] px-3.5 text-sm"
                            required
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-bold text-[#0F172A]">
                            Relationship
                          </label>
                          <select
                            value={relationship}
                            onChange={(e) => setRelationship(e.target.value)}
                            className="mt-1 w-full min-h-[48px] rounded-xl border border-[#DBEAFE] bg-[#F4F8FF] px-3.5 text-sm"
                          >
                            <option value="Mother">Mother</option>
                            <option value="Father">Father</option>
                            <option value="Guardian">Guardian</option>
                          </select>
                        </div>
                      </div>

                      <div>
                        <label className="block text-xs font-bold text-[#0F172A]">
                          Pakistan Mobile Number (+92)
                        </label>
                        <div className="mt-1 flex gap-2">
                          <input
                            type="tel"
                            value={phone}
                            onChange={(e) => setPhone(e.target.value)}
                            placeholder="+92 300 1234567"
                            className="flex-1 min-h-[48px] rounded-xl border border-[#DBEAFE] bg-[#F4F8FF] px-3.5 font-mono-num text-sm"
                            required
                          />
                          <button
                            type="button"
                            onClick={handleRequestOtp}
                            disabled={loading}
                            className="min-h-[48px] rounded-full bg-[#EFF6FF] border border-[#BFDBFE] px-4 text-sm font-bold text-[#2563EB] hover:bg-[#DBEAFE] transition whitespace-nowrap cursor-pointer"
                          >
                            {otpSent ? 'Resend OTP' : 'Send OTP'}
                          </button>
                        </div>
                      </div>

                      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                        <div>
                          <label className="block text-xs font-bold text-[#0F172A]">OTP Code</label>
                          <input
                            type="text"
                            value={otpCode}
                            onChange={(e) => setOtpCode(e.target.value)}
                            placeholder="6-digit OTP"
                            className="mt-1 w-full min-h-[48px] rounded-xl border border-[#DBEAFE] bg-[#F4F8FF] px-3.5 font-mono-num text-sm"
                            required
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-bold text-[#0F172A]">
                            4-Digit SOS Resolve PIN
                          </label>
                          <input
                            type="text"
                            maxLength={4}
                            value={pin}
                            onChange={(e) => setPin(e.target.value.replace(/\D/g, ''))}
                            placeholder="1234"
                            className="mt-1 w-full min-h-[48px] rounded-xl border border-[#DBEAFE] bg-[#F4F8FF] px-3.5 font-mono-num text-sm"
                            required
                          />
                        </div>
                      </div>

                      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                        <div>
                          <label className="block text-xs font-bold text-[#0F172A]">Email / ID</label>
                          <input
                            type="text"
                            value={email}
                            onChange={(e) => setEmail(e.target.value)}
                            placeholder="parent@KinderShield"
                            className="mt-1 w-full min-h-[48px] rounded-xl border border-[#DBEAFE] bg-[#F4F8FF] px-3.5 text-sm"
                            required
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-bold text-[#0F172A]">Password</label>
                          <input
                            type="password"
                            value={signupPassword}
                            onChange={(e) => setSignupPassword(e.target.value)}
                            placeholder="Min 4 characters"
                            className="mt-1 w-full min-h-[48px] rounded-xl border border-[#DBEAFE] bg-[#F4F8FF] px-3.5 text-sm"
                            required
                          />
                        </div>
                      </div>

                      <label className="flex items-start gap-2.5 rounded-xl border border-[#DBEAFE] bg-[#F4F8FF] p-3 text-xs text-[#475569] cursor-pointer">
                        <input
                          type="checkbox"
                          checked={coppaAccepted}
                          onChange={(e) => setCoppaAccepted(e.target.checked)}
                          className="mt-0.5 h-4 w-4 accent-[#2563EB]"
                        />
                        <span>
                          I confirm verifiable parental consent under{' '}
                          <button
                            type="button"
                            onClick={() => setShowCoppaModal(true)}
                            className="font-bold text-[#2563EB] hover:underline cursor-pointer"
                          >
                            COPPA Child Privacy &amp; Website Terms
                          </button>
                          .
                        </span>
                      </label>

                      <button
                        type="submit"
                        disabled={loading}
                        className="w-full min-h-[48px] rounded-full bg-[#2563EB] px-6 py-3 text-sm font-bold text-white hover:bg-[#1D4ED8] transition cursor-pointer"
                      >
                        Create Parent Profile &amp; Continue →
                      </button>
                    </form>
                  )}

                  {signupStep === 2 && (
                    <form onSubmit={handleSignupStep2} className="space-y-4">
                      <p className="text-xs text-[#475569]">
                        Add at least 2 trusted emergency contacts for SOS escalation.
                      </p>
                      <div className="rounded-xl border border-[#DBEAFE] bg-[#F4F8FF] p-3.5 space-y-2.5">
                        <p className="text-xs font-bold text-[#0F172A]">
                          Emergency Contact 1 (Primary)
                        </p>
                        <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                          <input
                            type="text"
                            value={contact1Name}
                            onChange={(e) => setContact1Name(e.target.value)}
                            placeholder="Name"
                            className="min-h-[44px] rounded-lg border border-[#DBEAFE] bg-white px-3 text-sm"
                            required
                          />
                          <input
                            type="tel"
                            value={contact1Phone}
                            onChange={(e) => setContact1Phone(e.target.value)}
                            placeholder="+92 300 1112222"
                            className="min-h-[44px] rounded-lg border border-[#DBEAFE] bg-white px-3 font-mono-num text-sm"
                            required
                          />
                          <input
                            type="text"
                            value={contact1Rel}
                            onChange={(e) => setContact1Rel(e.target.value)}
                            placeholder="Relationship"
                            className="min-h-[44px] rounded-lg border border-[#DBEAFE] bg-white px-3 text-sm"
                            required
                          />
                        </div>
                      </div>

                      <div className="rounded-xl border border-[#DBEAFE] bg-[#F4F8FF] p-3.5 space-y-2.5">
                        <p className="text-xs font-bold text-[#0F172A]">Emergency Contact 2</p>
                        <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                          <input
                            type="text"
                            value={contact2Name}
                            onChange={(e) => setContact2Name(e.target.value)}
                            placeholder="Name"
                            className="min-h-[44px] rounded-lg border border-[#DBEAFE] bg-white px-3 text-sm"
                            required
                          />
                          <input
                            type="tel"
                            value={contact2Phone}
                            onChange={(e) => setContact2Phone(e.target.value)}
                            placeholder="+92 300 3334444"
                            className="min-h-[44px] rounded-lg border border-[#DBEAFE] bg-white px-3 font-mono-num text-sm"
                            required
                          />
                          <input
                            type="text"
                            value={contact2Rel}
                            onChange={(e) => setContact2Rel(e.target.value)}
                            placeholder="Relationship"
                            className="min-h-[44px] rounded-lg border border-[#DBEAFE] bg-white px-3 text-sm"
                            required
                          />
                        </div>
                      </div>

                      <button
                        type="submit"
                        disabled={loading}
                        className="w-full min-h-[48px] rounded-full bg-[#2563EB] px-6 py-3 text-sm font-bold text-white hover:bg-[#1D4ED8] transition cursor-pointer"
                      >
                        Save Contacts &amp; Pair Chip →
                      </button>
                    </form>
                  )}

                  {signupStep === 3 && (
                    <form onSubmit={handleSignupStep3} className="space-y-3.5">
                      <div className="grid grid-cols-2 gap-3">
                        <div>
                          <label className="block text-xs font-bold text-[#0F172A]">
                            Child Name
                          </label>
                          <input
                            type="text"
                            value={kidName}
                            onChange={(e) => setKidName(e.target.value)}
                            placeholder="e.g. Hamza"
                            className="mt-1 w-full min-h-[46px] rounded-xl border border-[#DBEAFE] bg-[#F4F8FF] px-3 text-sm"
                            required
                          />
                        </div>
                        <div className="grid grid-cols-2 gap-2">
                          <div>
                            <label className="block text-xs font-bold text-[#0F172A]">Age</label>
                            <input
                              type="number"
                              min={1}
                              max={18}
                              value={kidAge}
                              onChange={(e) => setKidAge(Number(e.target.value))}
                              className="mt-1 w-full min-h-[46px] rounded-xl border border-[#DBEAFE] bg-[#F4F8FF] px-3 text-sm"
                            />
                          </div>
                          <div>
                            <label className="block text-xs font-bold text-[#0F172A]">Gender</label>
                            <select
                              value={kidGender}
                              onChange={(e) => setKidGender(e.target.value as 'Girl' | 'Boy')}
                              className="mt-1 w-full min-h-[46px] rounded-xl border border-[#DBEAFE] bg-[#F4F8FF] px-2 text-sm"
                            >
                              <option value="Girl">Girl</option>
                              <option value="Boy">Boy</option>
                            </select>
                          </div>
                        </div>
                      </div>

                      <div className="grid grid-cols-2 gap-3">
                        <input
                          type="text"
                          value={kidSchool}
                          onChange={(e) => setKidSchool(e.target.value)}
                          placeholder="School Name"
                          className="min-h-[46px] rounded-xl border border-[#DBEAFE] bg-[#F4F8FF] px-3 text-sm"
                        />
                        <div className="grid grid-cols-2 gap-2">
                          <input
                            type="text"
                            value={kidClass}
                            onChange={(e) => setKidClass(e.target.value)}
                            placeholder="Class"
                            className="min-h-[46px] rounded-xl border border-[#DBEAFE] bg-[#F4F8FF] px-3 text-sm"
                          />
                          <input
                            type="text"
                            value={kidBlood}
                            onChange={(e) => setKidBlood(e.target.value)}
                            placeholder="Blood"
                            className="min-h-[46px] rounded-xl border border-[#DBEAFE] bg-[#F4F8FF] px-3 text-sm"
                          />
                        </div>
                      </div>

                      <div className="rounded-xl border border-[#DBEAFE] bg-[#F4F8FF] p-3.5 space-y-3">
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-bold text-[#0F172A]">
                            Pair Kinder Shield Chip (KS-XXXXXX)
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              setChipId(`KS-${Math.floor(100000 + Math.random() * 899999)}`)
                            }
                            className="flex items-center gap-1 text-xs font-bold text-[#2563EB] hover:underline cursor-pointer"
                          >
                            <QrCode className="h-3.5 w-3.5" />
                            Simulate QR Scan
                          </button>
                        </div>

                        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                          <input
                            type="text"
                            value={chipId}
                            onChange={(e) => setChipId(e.target.value.toUpperCase())}
                            placeholder="KS-882341"
                            className="min-h-[46px] rounded-xl border border-[#DBEAFE] bg-white px-3 font-mono-num text-sm font-semibold"
                            required
                          />
                          <select
                            value={deviceType}
                            onChange={(e) => setDeviceType(e.target.value as DeviceType)}
                            className="min-h-[46px] rounded-xl border border-[#DBEAFE] bg-white px-3 text-sm"
                          >
                            <option value="watch">Watch</option>
                            <option value="bracelet">Bracelet</option>
                            <option value="pony_clip">Pony Clip / Hair Clip</option>
                          </select>
                        </div>

                        <div className="flex items-center justify-between gap-2">
                          <button
                            type="button"
                            onClick={handleTestChip}
                            className="min-h-[42px] rounded-full bg-[#EFF6FF] border border-[#BFDBFE] px-4 text-xs font-bold text-[#2563EB] hover:bg-[#DBEAFE] cursor-pointer"
                          >
                            Test Connection
                          </button>
                          {testResult && (
                            <span className="flex items-center gap-1.5 text-xs font-bold text-[#22C55E]">
                              <CheckCircle2 className="h-4 w-4" />
                              Signal {testResult.signalBars}/4 · {testResult.batteryPct}% · GPS Lock
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="flex gap-2">
                        <button
                          type="submit"
                          disabled={loading}
                          className="flex-1 min-h-[48px] rounded-full bg-[#2563EB] px-6 py-3 text-sm font-bold text-white hover:bg-[#1D4ED8] transition cursor-pointer"
                        >
                          Finish Setup &amp; Track Live
                        </button>
                        {draftState && (
                          <button
                            type="button"
                            onClick={() => onAuthenticated(sessionTokenDraft, draftState)}
                            className="min-h-[48px] rounded-full border border-[#DBEAFE] px-4 text-xs font-bold text-[#475569] cursor-pointer"
                          >
                            Skip
                          </button>
                        )}
                      </div>
                    </form>
                  )}
                </div>
              )}
            </div>

            <div className="mt-6 pt-4 border-t border-[#DBEAFE] flex flex-wrap items-center justify-between gap-2 text-xs text-[#475569]">
              <span className="flex items-center gap-1.5">
                <KeyRound className="h-3.5 w-3.5 text-[#2563EB]" />
                Encrypted Location &amp; COPPA Verified
              </span>
              <span className="flex items-center gap-1.5">
                <Smartphone className="h-3.5 w-3.5 text-[#0EA5E9]" />
                Web PWA + Android Ready
              </span>
            </div>
          </div>
        </section>

        {/* Right: List-Based Hardware Showcase & Instant Accounts */}
        <section className="flex flex-col justify-between gap-6 lg:col-span-6">
          <div className="ks-card overflow-hidden p-6 sm:p-8 flex flex-col gap-5 h-full justify-between bg-white">
            <div className="space-y-4">
              <div>
                <h2 className="font-display text-2xl sm:text-3xl font-bold leading-tight text-[#0F172A] text-balance">
                  One tiny safety chip. Total peace of mind.
                </h2>
                <p className="mt-1.5 text-sm text-[#475569]">
                  Fits inside a Kids Watch, Silicone Bracelet, or Pony Hair Clip with instant 3-second SOS &amp; Safe Zone alerts.
                </p>
              </div>

              <div className="overflow-hidden rounded-2xl border border-[#DBEAFE] bg-[#F4F8FF]">
                <img
                  src="/src/assets/images/hardware_chip_trio_1796044342000.jpg"
                  alt="Kinder Shield Watch, Bracelet, and Pony Clip GPS Hardware"
                  referrerPolicy="no-referrer"
                  className="h-48 w-full object-cover sm:h-52"
                />
              </div>

              {/* List-Based Hardware & Feature List */}
              <ul className="rounded-2xl border border-[#DBEAFE] bg-white divide-y divide-[#DBEAFE]">
                {hardwareList.map((item) => (
                  <li key={item.name} className="flex items-center justify-between gap-3 px-4 py-3">
                    <div className="flex items-center gap-3">
                      <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#EFF6FF] border border-[#DBEAFE] shrink-0">
                        {item.icon}
                      </div>
                      <div>
                        <p className="text-sm font-bold text-[#0F172A]">{item.name}</p>
                        <p className="text-xs text-[#475569]">{item.spec}</p>
                      </div>
                    </div>
                    <ShieldCheck className="h-4 w-4 text-[#2563EB] shrink-0" />
                  </li>
                ))}
              </ul>
            </div>

            {/* List-Based User-Only Access */}
            <div className="rounded-2xl border border-[#DBEAFE] bg-[#EFF6FF] overflow-hidden">
              <div className="px-4 py-3 border-b border-[#DBEAFE]">
                <p className="text-sm font-bold text-[#0F172A]">
                  Parent &amp; User Access
                </p>
                <p className="text-xs text-[#475569]">
                  Hassan Account (<span className="font-mono-num font-bold text-[#2563EB]">hassa@KinderShield</span> · Pass:{' '}
                  <span className="font-mono-num font-bold text-[#2563EB]">1234</span>) or Family User Mode
                </p>
              </div>
              <div className="divide-y divide-[#DBEAFE] bg-white">
                <div className="px-4 py-3 flex items-center justify-between gap-3">
                  <div>
                    <p className="text-xs font-bold text-[#0F172A]">Hassan Parent Account</p>
                    <p className="text-[11px] font-mono-num text-[#475569]">
                      hassa@KinderShield · Password: 1234 · PIN: 1234
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={loading}
                    onClick={handleHassanQuickSignIn}
                    className="min-h-[40px] rounded-full bg-[#2563EB] px-4 text-xs font-bold text-white hover:bg-[#1D4ED8] transition whitespace-nowrap cursor-pointer"
                  >
                    Open Hassan App
                  </button>
                </div>
                <div className="px-4 py-3 flex items-center justify-between gap-3">
                  <div>
                    <p className="text-xs font-bold text-[#0F172A]">Syed Family User &amp; Guardian</p>
                    <p className="text-[11px] text-[#475569]">
                      Ayesha (Watch), Ali (Bracelet), Hira (Pony Clip)
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={loading}
                      onClick={() => handleDemoLogin('parent')}
                      className="min-h-[38px] rounded-full bg-[#0EA5E9] px-3.5 text-xs font-bold text-white hover:bg-[#0284C7] transition whitespace-nowrap cursor-pointer"
                    >
                      Parent User
                    </button>
                    <button
                      type="button"
                      disabled={loading}
                      onClick={() => handleDemoLogin('guardian')}
                      className="min-h-[38px] rounded-full border border-[#DBEAFE] bg-white px-3 text-xs font-bold text-[#0F172A] hover:bg-[#EFF6FF] transition flex items-center gap-1 whitespace-nowrap cursor-pointer"
                    >
                      <Eye className="h-3.5 w-3.5 text-[#2563EB]" />
                      Guardian
                    </button>
                  </div>
                </div>
                <div className="px-4 py-2.5 bg-[#F4F8FF] flex items-center justify-between gap-2">
                  <span className="text-[11px] font-semibold text-[#475569]">
                    User Creation &amp; 6 Bot Test Fleet are managed inside Super Admin.
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setTab('superadmin');
                      setError(null);
                    }}
                    className="text-[11px] font-bold text-[#2563EB] hover:underline whitespace-nowrap cursor-pointer"
                  >
                    Open Super Admin →
                  </button>
                </div>
              </div>
            </div>
          </div>
        </section>
      </main>

      <BrandFooter
        showVersion={false}
        variant="white"
        onOpenCoppaTerms={() => setShowCoppaModal(true)}
      />

      {showCoppaModal && <CoppaTermsModal onClose={() => setShowCoppaModal(false)} />}
    </div>
  );
};
