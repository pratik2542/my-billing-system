import React, { useState } from 'react';
import { Capacitor } from '@capacitor/core';
import { DEMO_ACCOUNT_EMAIL, DEMO_ACCOUNT_PASSWORD } from '../constants';
import {
  FileText,
  Wallet,
  BarChart3,
  Smartphone,
  ShieldCheck,
  Mail,
  Send,
  CheckCircle2,
  Loader2,
  Lock,
  Building2,
  Phone,
  User as UserIcon,
  MapPin,
  ArrowRight,
  AlertCircle,
  X,
} from 'lucide-react';

interface AuthLandingPageProps {
  email: string;
  setEmail: (val: string) => void;
  password: string;
  setPassword: (val: string) => void;
  loginError: string;
  onLogin: (e: React.FormEvent) => Promise<void> | void;
  onDemoLogin?: () => Promise<void> | void;
}

const ADMIN_CONTACT_EMAIL = 'billing@xlogik.net';

function getContactEndpointUrl(): string {
  const configuredBase = (import.meta.env.VITE_API_BASE_URL as string | undefined)?.trim().replace(/\/+$/, '');
  if (Capacitor.isNativePlatform()) {
    return `${configuredBase || 'https://billing.xlogik.net'}/api/contact`;
  }
  return '/api/contact';
}

export const AuthLandingPage: React.FC<AuthLandingPageProps> = ({
  email,
  setEmail,
  password,
  setPassword,
  loginError,
  onLogin,
  onDemoLogin,
}) => {
  const [authTab, setAuthTab] = useState<'login' | 'contact'>('login');
  const [showPrivacyModal, setShowPrivacyModal] = useState(false);
  const [isLoggingIn, setIsLoggingIn] = useState(false);

  // Inquiry Form State
  const [reqName, setReqName] = useState('');
  const [reqBusiness, setReqBusiness] = useState('');
  const [reqPhone, setReqPhone] = useState('');
  const [reqEmail, setReqEmail] = useState('');
  const [reqCity, setReqCity] = useState('');
  const [reqPlan, setReqPlan] = useState('Mobile + Web Cloud');
  const [reqMessage, setReqMessage] = useState('');
  const [honeypot, setHoneypot] = useState('');
  const [sendingInquiry, setSendingInquiry] = useState(false);
  const [inquirySuccess, setInquirySuccess] = useState(false);
  const [inquiryError, setInquiryError] = useState('');
  const [showMailtoFallback, setShowMailtoFallback] = useState(false);

  const handleSignInSubmit = async (e: React.FormEvent) => {
    setIsLoggingIn(true);
    try {
      await onLogin(e);
    } finally {
      setIsLoggingIn(false);
    }
  };

  const buildMailtoHref = () => {
    const subject = encodeURIComponent(
      `Universal Billing System Setup Request - ${reqBusiness.trim() || reqName.trim() || 'New Business'}`
    );
    const body = encodeURIComponent(
      [
        `Hello,`,
        ``,
        `I would like to request setup / access for Universal Billing System:`,
        `• Name: ${reqName.trim()}`,
        `• Business Name: ${reqBusiness.trim()}`,
        `• Phone / WhatsApp: ${reqPhone.trim()}`,
        `• Email: ${reqEmail.trim() || 'N/A'}`,
        `• City: ${reqCity.trim() || 'N/A'}`,
        `• Preferred Edition: ${reqPlan}`,
        `• Notes: ${reqMessage.trim() || 'Please contact me with demo & setup details.'}`,
      ].join('\n')
    );
    return `mailto:${ADMIN_CONTACT_EMAIL}?subject=${subject}&body=${body}`;
  };

  const handleSubmitInquiry = async (e: React.FormEvent) => {
    e.preventDefault();
    setInquiryError('');
    setShowMailtoFallback(false);

    if (!reqName.trim() || !reqBusiness.trim() || (!reqPhone.trim() && !reqEmail.trim())) {
      setInquiryError('Please enter your Name, Business Name, and Phone or Email.');
      return;
    }

    setSendingInquiry(true);
    try {
      const endpoint = getContactEndpointUrl();
      const source = Capacitor.isNativePlatform() ? 'Android App' : 'Web App';
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: reqName.trim(),
          businessName: reqBusiness.trim(),
          phone: reqPhone.trim(),
          email: reqEmail.trim(),
          city: reqCity.trim(),
          plan: reqPlan,
          message: reqMessage.trim(),
          source,
          website: honeypot,
        }),
      });
      const payload = await res.json().catch(() => null);
      if (!res.ok) {
        setShowMailtoFallback(Boolean(payload?.fallbackAvailable ?? true));
        throw new Error(payload?.error || 'Could not send inquiry automatically.');
      }
      setInquirySuccess(true);
    } catch (err: any) {
      setShowMailtoFallback(true);
      setInquiryError(err?.message || 'Unable to send automatically. Use "Send via Email App" below.');
    } finally {
      setSendingInquiry(false);
    }
  };

  const resetInquiry = () => {
    setInquirySuccess(false);
    setInquiryError('');
    setShowMailtoFallback(false);
    setReqName('');
    setReqBusiness('');
    setReqPhone('');
    setReqEmail('');
    setReqCity('');
    setReqMessage('');
  };

  const features = [
    {
      icon: <FileText className="w-5 h-5 text-red-600" />,
      title: 'GST & Custom Invoicing',
      desc: 'Auto bill numbering, CGST/SGST & IGST slabs, custom columns, and instant A4 PDF print.',
    },
    {
      icon: <Wallet className="w-5 h-5 text-emerald-600" />,
      title: 'Payment & Due Tracking',
      desc: 'Record Cash, UPI QR, Cheque & Bank transfers with pending balance alerts & reminders.',
    },
    {
      icon: <BarChart3 className="w-5 h-5 text-indigo-600" />,
      title: 'Inventory & AI Analytics',
      desc: 'Track top products, customer buying trends, multi-unit stock, and AI sales forecasts.',
    },
    {
      icon: <Smartphone className="w-5 h-5 text-amber-600" />,
      title: 'Mobile, Web & Desktop',
      desc: 'Seamless cloud sync across Android, Web browser, plus offline Windows desktop edition.',
    },
  ];

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-100 via-slate-50 to-red-50/40 overflow-y-auto py-6 px-4 sm:px-6 lg:px-8 flex items-center justify-center">
      <div className="w-full max-w-5xl grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Auth & Contact Form Card (Shown first on mobile for quick sign-in) */}
        <div className="lg:col-span-6 lg:order-2 bg-white rounded-2xl shadow-xl border border-slate-200 overflow-hidden border-t-4 border-t-red-600">
          {/* App Branding Header */}
          <div className="px-6 pt-6 pb-4 text-center border-b border-slate-100">
            <img
              src="./icon.png"
              alt="Universal Billing System"
              className="w-16 h-16 mx-auto mb-3 rounded-2xl shadow-sm border border-slate-100 object-contain bg-white p-1"
            />
            <h1 className="text-xl sm:text-2xl font-bold text-slate-900">Universal Billing System</h1>
            <p className="text-xs sm:text-sm text-slate-500 mt-1">
              Managed Business Billing &amp; GST Invoicing Platform
            </p>
          </div>

          {/* Mode Tabs: Sign In vs Request Setup */}
          <div className="grid grid-cols-2 bg-slate-100/80 p-1.5 mx-6 mt-5 rounded-xl border border-slate-200/70">
            <button
              type="button"
              onClick={() => setAuthTab('login')}
              className={`py-2 px-3 rounded-lg text-xs sm:text-sm font-bold flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                authTab === 'login'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Lock size={14} className={authTab === 'login' ? 'text-red-600' : ''} />
              <span>Client Sign In</span>
            </button>
            <button
              type="button"
              onClick={() => setAuthTab('contact')}
              className={`py-2 px-3 rounded-lg text-xs sm:text-sm font-bold flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                authTab === 'contact'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Mail size={14} className={authTab === 'contact' ? 'text-indigo-600' : ''} />
              <span>Request Setup</span>
            </button>
          </div>

          <div className="p-6">
            {authTab === 'login' ? (
              <form onSubmit={handleSignInSubmit} className="space-y-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase tracking-wide mb-1">
                    Email
                  </label>
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    autoCapitalize="none"
                    autoCorrect="off"
                    spellCheck={false}
                    autoComplete="email"
                    className="w-full p-3 border border-slate-300 rounded-xl focus:border-red-500 focus:ring-2 focus:ring-red-100 outline-none transition text-sm"
                    placeholder="Enter your business email"
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase tracking-wide mb-1">
                    Password
                  </label>
                  <input
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    autoComplete="current-password"
                    className="w-full p-3 border border-slate-300 rounded-xl focus:border-red-500 focus:ring-2 focus:ring-red-100 outline-none transition text-sm"
                    placeholder="Enter your password"
                    required
                  />
                </div>

                {loginError && (
                  <div className="bg-red-50 border border-red-200 text-red-700 text-xs font-medium px-3 py-2.5 rounded-xl flex items-center gap-2">
                    <AlertCircle size={15} className="shrink-0" />
                    <span>{loginError}</span>
                  </div>
                )}

                <button
                  type="submit"
                  disabled={isLoggingIn}
                  className="w-full bg-red-600 hover:bg-red-700 disabled:opacity-60 text-white font-bold py-3 rounded-xl transition shadow-md flex items-center justify-center gap-2 text-sm cursor-pointer"
                >
                  {isLoggingIn ? <Loader2 size={16} className="animate-spin" /> : null}
                  <span>{isLoggingIn ? 'Signing In...' : 'Access System'}</span>
                </button>

                <div className="bg-indigo-50 border border-indigo-200 p-3.5 rounded-xl space-y-2.5 mt-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-indigo-900">Try Live Demo (10 Min Session)</span>
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-indigo-100 text-indigo-700 border border-indigo-200">
                      Auto-Resets
                    </span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-[11px] bg-white p-2.5 rounded-lg border border-indigo-100">
                    <div>
                      <span className="text-slate-500">Test ID:</span>{' '}
                      <code className="font-bold text-slate-800 select-all">{DEMO_ACCOUNT_EMAIL}</code>
                    </div>
                    <div>
                      <span className="text-slate-500">Password:</span>{' '}
                      <code className="font-bold text-slate-800 select-all">{DEMO_ACCOUNT_PASSWORD}</code>
                    </div>
                  </div>
                  <p className="text-[11px] text-indigo-800/90 leading-snug">
                    Notice: Demo sessions auto-logout after <strong>10 minutes</strong> and clear all test data. AI Analytics Chat, Import/Export, and PDF/Print are disabled in demo mode.
                  </p>
                  <button
                    type="button"
                    disabled={isLoggingIn}
                    onClick={async () => {
                      setEmail(DEMO_ACCOUNT_EMAIL);
                      setPassword(DEMO_ACCOUNT_PASSWORD);
                      if (onDemoLogin) {
                        setIsLoggingIn(true);
                        try {
                          await onDemoLogin();
                        } finally {
                          setIsLoggingIn(false);
                        }
                      }
                    }}
                    className="w-full bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 text-white font-bold py-2.5 rounded-lg text-xs transition flex items-center justify-center gap-1.5 shadow-xs cursor-pointer"
                  >
                    {isLoggingIn ? <Loader2 size={14} className="animate-spin" /> : <ArrowRight size={14} />}
                    <span>1-Click Login to Live Demo</span>
                  </button>
                </div>

                <div className="bg-slate-50 border border-slate-200/80 p-3 rounded-xl text-center space-y-1.5 mt-2">
                  <p className="text-xs text-slate-600 leading-relaxed">
                    Need your own private business workspace?
                  </p>
                  <button
                    type="button"
                    onClick={() => setAuthTab('contact')}
                    className="inline-flex items-center gap-1.5 text-xs font-bold text-indigo-600 hover:text-indigo-700 cursor-pointer"
                  >
                    <span>Fill Inquiry Form to Contact Us</span>
                    <ArrowRight size={13} />
                  </button>
                </div>
              </form>
            ) : inquirySuccess ? (
              <div className="py-6 text-center space-y-4">
                <div className="w-14 h-14 bg-emerald-100 text-emerald-600 rounded-full flex items-center justify-center mx-auto">
                  <CheckCircle2 size={30} />
                </div>
                <div>
                  <h3 className="text-lg font-bold text-slate-900">Inquiry Sent Successfully!</h3>
                  <p className="text-xs sm:text-sm text-slate-600 mt-1 leading-relaxed">
                    Thank you, <strong>{reqName}</strong>. Your request for <strong>{reqBusiness}</strong> has been emailed to{' '}
                    <span className="font-semibold text-slate-800">{ADMIN_CONTACT_EMAIL}</span>. We will contact you shortly to set up your account.
                  </p>
                </div>
                <div className="flex flex-col sm:flex-row gap-2 pt-2">
                  <button
                    type="button"
                    onClick={resetInquiry}
                    className="flex-1 py-2.5 px-4 border border-slate-300 rounded-xl text-xs font-bold text-slate-700 hover:bg-slate-50 cursor-pointer"
                  >
                    Send Another Request
                  </button>
                  <button
                    type="button"
                    onClick={() => setAuthTab('login')}
                    className="flex-1 py-2.5 px-4 bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-xs font-bold cursor-pointer"
                  >
                    Back to Sign In
                  </button>
                </div>
              </div>
            ) : (
              <form onSubmit={handleSubmitInquiry} className="space-y-3">
                <div className="bg-indigo-50 border border-indigo-100 rounded-xl p-3 text-xs text-indigo-900">
                  <strong>Want to use Universal Billing System for your business?</strong> Fill out your details below and our admin will set up your isolated workspace &amp; credentials.
                </div>

                {/* Spam Honeypot (hidden) */}
                <input
                  type="text"
                  name="website"
                  value={honeypot}
                  onChange={(e) => setHoneypot(e.target.value)}
                  tabIndex={-1}
                  autoComplete="off"
                  className="hidden"
                />

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-bold text-slate-600 uppercase mb-1">Your Name *</label>
                    <div className="relative">
                      <UserIcon size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                      <input
                        type="text"
                        required
                        value={reqName}
                        onChange={(e) => setReqName(e.target.value)}
                        placeholder="e.g. Rajesh Patel"
                        className="w-full pl-8 pr-3 py-2.5 border border-slate-300 rounded-xl text-sm outline-none focus:border-indigo-500"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-600 uppercase mb-1">Business Name *</label>
                    <div className="relative">
                      <Building2 size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                      <input
                        type="text"
                        required
                        value={reqBusiness}
                        onChange={(e) => setReqBusiness(e.target.value)}
                        placeholder="e.g. Patel Traders"
                        className="w-full pl-8 pr-3 py-2.5 border border-slate-300 rounded-xl text-sm outline-none focus:border-indigo-500"
                      />
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-bold text-slate-600 uppercase mb-1">Phone / WhatsApp *</label>
                    <div className="relative">
                      <Phone size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                      <input
                        type="tel"
                        required
                        value={reqPhone}
                        onChange={(e) => setReqPhone(e.target.value)}
                        placeholder="e.g. +91 98765 43210"
                        className="w-full pl-8 pr-3 py-2.5 border border-slate-300 rounded-xl text-sm outline-none focus:border-indigo-500"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-600 uppercase mb-1">Email Address</label>
                    <div className="relative">
                      <Mail size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                      <input
                        type="email"
                        value={reqEmail}
                        onChange={(e) => setReqEmail(e.target.value)}
                        placeholder="you@business.com"
                        className="w-full pl-8 pr-3 py-2.5 border border-slate-300 rounded-xl text-sm outline-none focus:border-indigo-500"
                      />
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-bold text-slate-600 uppercase mb-1">City</label>
                    <div className="relative">
                      <MapPin size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                      <input
                        type="text"
                        value={reqCity}
                        onChange={(e) => setReqCity(e.target.value)}
                        placeholder="e.g. Ahmedabad"
                        className="w-full pl-8 pr-3 py-2.5 border border-slate-300 rounded-xl text-sm outline-none focus:border-indigo-500"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-600 uppercase mb-1">Edition Needed</label>
                    <select
                      value={reqPlan}
                      onChange={(e) => setReqPlan(e.target.value)}
                      className="w-full px-3 py-2.5 border border-slate-300 rounded-xl text-sm bg-white outline-none focus:border-indigo-500 font-medium"
                    >
                      <option value="Mobile + Web Cloud">Mobile App + Web Cloud</option>
                      <option value="Offline Windows Desktop (.exe)">Offline Windows Desktop</option>
                      <option value="Complete Business Suite">Complete Business Suite</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-600 uppercase mb-1">Message (Optional)</label>
                  <textarea
                    rows={2}
                    value={reqMessage}
                    onChange={(e) => setReqMessage(e.target.value)}
                    placeholder="Tell us about your billing needs, team size, or GST requirements..."
                    className="w-full p-2.5 border border-slate-300 rounded-xl text-sm outline-none focus:border-indigo-500 resize-none"
                  />
                </div>

                {inquiryError && (
                  <div className="bg-red-50 border border-red-200 text-red-700 text-xs px-3 py-2.5 rounded-xl space-y-2">
                    <p className="font-medium">{inquiryError}</p>
                    {showMailtoFallback && (
                      <a
                        href={buildMailtoHref()}
                        className="inline-flex items-center gap-1.5 bg-red-600 hover:bg-red-700 text-white px-3 py-1.5 rounded-lg font-bold text-xs"
                      >
                        <Mail size={13} />
                        <span>Send via Email App ({ADMIN_CONTACT_EMAIL})</span>
                      </a>
                    )}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={sendingInquiry}
                  className="w-full bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 text-white font-bold py-3 rounded-xl transition shadow-md flex items-center justify-center gap-2 text-sm cursor-pointer"
                >
                  {sendingInquiry ? <Loader2 size={16} className="animate-spin" /> : <Send size={15} />}
                  <span>{sendingInquiry ? 'Sending Inquiry...' : 'Send Inquiry for Setup'}</span>
                </button>

                <p className="text-[11px] text-slate-400 text-center">
                  Direct email:{' '}
                  <a href={buildMailtoHref()} className="text-indigo-600 font-semibold hover:underline">
                    {ADMIN_CONTACT_EMAIL}
                  </a>
                </p>
              </form>
            )}
          </div>
        </div>

        {/* Software Overview & Feature Details Card */}
        <div className="lg:col-span-6 lg:order-1 space-y-4">
          <div className="bg-slate-900 text-white rounded-2xl p-6 shadow-xl border border-slate-800">
            <div className="inline-flex items-center gap-2 bg-red-500/20 text-red-300 border border-red-500/30 px-3 py-1 rounded-full text-xs font-bold mb-3">
              <ShieldCheck size={14} />
              <span>All-in-One Business Billing Software</span>
            </div>
            <h2 className="text-xl sm:text-2xl font-bold leading-snug">
              Fast GST Billing, Payment Tracking &amp; Smart Business Analytics
            </h2>
            <p className="text-xs sm:text-sm text-slate-300 mt-2 leading-relaxed">
              Built for wholesalers, manufacturers, distributors, and retail stores. Every business gets its own private, isolated workspace with custom invoice branding, tax rules, and staff access controls.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {features.map((f, idx) => (
              <div key={idx} className="bg-white rounded-xl p-4 border border-slate-200 shadow-xs space-y-1.5">
                <div className="flex items-center gap-2">
                  <div className="p-1.5 bg-slate-50 rounded-lg border border-slate-100">{f.icon}</div>
                  <h3 className="font-bold text-slate-800 text-sm">{f.title}</h3>
                </div>
                <p className="text-xs text-slate-500 leading-relaxed">{f.desc}</p>
              </div>
            ))}
          </div>

          <div className="bg-white rounded-xl p-4 border border-slate-200 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <div className="text-xs font-bold text-slate-800">Want a live demo or custom setup?</div>
              <div className="text-xs text-slate-500 mt-0.5">
                Contact admin directly at <span className="font-semibold text-indigo-600">{ADMIN_CONTACT_EMAIL}</span>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setAuthTab('contact')}
              className="shrink-0 bg-slate-900 hover:bg-slate-800 text-white px-4 py-2 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Mail size={13} />
              <span>Contact Admin</span>
            </button>
          </div>

          <div className="flex items-center justify-between text-xs text-slate-500 px-1">
            <span>&copy; {new Date().getFullYear()} Universal Billing System</span>
            <button
              type="button"
              onClick={() => setShowPrivacyModal(true)}
              className="font-semibold text-indigo-600 hover:underline cursor-pointer"
            >
              Privacy Policy
            </button>
          </div>
        </div>
      </div>

      {showPrivacyModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-lg w-full max-h-[85vh] flex flex-col shadow-2xl border border-slate-200 overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between bg-slate-50">
              <h3 className="font-bold text-slate-900 text-base">Privacy Policy</h3>
              <button
                type="button"
                onClick={() => setShowPrivacyModal(false)}
                className="p-1 text-slate-500 hover:text-slate-800 rounded-lg cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>
            <div className="p-5 overflow-y-auto text-xs text-slate-600 space-y-3 leading-relaxed">
              <p>
                <strong>Universal Billing System</strong> collects your account email and name for authentication, and
                stores the business, product, customer, invoice, and payment data you enter in Google Firebase (encrypted
                in transit via HTTPS/TLS).
              </p>
              <p>
                We do <strong>not</strong> sell, rent, or share your personal or business data with advertisers or
                unrelated third parties. Data is used strictly to provide billing, invoicing, UPI QR generation,
                analytics, and multi-device sync.
              </p>
              <p>
                You can delete records inside the app or request full account and data deletion at{' '}
                <strong className="text-slate-800">{ADMIN_CONTACT_EMAIL}</strong>.
              </p>
              <p className="pt-1">
                Full policy:{' '}
                <a
                  href="https://billing.xlogik.net/privacy.html"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-indigo-600 font-semibold underline"
                >
                  https://billing.xlogik.net/privacy.html
                </a>
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
