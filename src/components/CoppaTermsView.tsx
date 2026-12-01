import React from 'react';
import {
  CheckCircle2,
  Download,
  FileText,
  Lock,
  ShieldCheck,
  Trash2,
  UserCheck,
  X,
} from 'lucide-react';

interface CoppaTermsViewProps {
  asModal?: boolean;
  onClose?: () => void;
  onExportData?: () => void;
  onDeleteAccount?: () => void;
}

const COPPA_LIST_ITEMS = [
  {
    id: 'parental-consent',
    title: '1. Verifiable Parental Consent (COPPA Section 312.5)',
    summary:
      'Kinder Shield only collects child telemetry after a verified parent or legal guardian completes OTP phone verification and sets a private 4-digit SOS PIN.',
    detail: 'Child hardware chips (Watch, Bracelet, Pony Clip) have no child-facing app or account.',
  },
  {
    id: 'data-minimization',
    title: '2. Strictly Necessary Safety Data Only',
    summary:
      'We store only child first name, age, school/pickup metadata, emergency contacts, and encrypted GPS/LBS/WiFi coordinates required for live tracking and SOS rescue.',
    detail: 'Zero behavioral profiling, zero advertising IDs, and zero third-party ad networks.',
  },
  {
    id: 'zero-sharing',
    title: '3. Zero Commercial Sharing or Selling of Child Data',
    summary:
      'Location coordinates and SOS logs are never sold, rented, or shared with marketers. Temporary 30-minute live share links expire automatically and are read-only.',
    detail: 'Emergency data is shared only when you trigger Rescue 1122 / WhatsApp sharing or guardian access.',
  },
  {
    id: 'encryption',
    title: '4. Encryption in Transit & At Rest',
    summary:
      'Parent passwords and 4-digit SOS PINs are salted and hashed with scrypt. Session tokens stay strictly in memory with HTTPS/TLS transport security.',
    detail: 'Hardware 4G LTE-M / NB-IoT payloads authenticate per Chip ID (KS-XXXXXX).',
  },
  {
    id: 'retention',
    title: '5. Parent-Controlled Data Retention & Deletion',
    summary:
      'Parents choose 7-day, 30-day, or 90-day automatic location history retention, and can export JSON archives or permanently delete all family data anytime.',
    detail: 'Account deletion immediately revokes active sessions and wipes child telemetry.',
  },
];

const TERMS_LIST_ITEMS = [
  {
    id: 'service-scope',
    title: '1. Safety Monitoring & Hardware Limitations',
    summary:
      'Kinder Shield is a supplemental family safety platform by TechFinderHQ. GPS accuracy (±4m to ±50m) depends on 4G LTE-M/NB-IoT cellular coverage, battery charge, and sky visibility.',
  },
  {
    id: 'account-responsibility',
    title: '2. Parent PIN & Guardian Permissions',
    summary:
      'Parents hold full administrative control and are responsible for keeping their login credentials and 4-digit SOS resolution PIN confidential. Invited Guardians have view-only tracking access.',
  },
  {
    id: 'emergency-services',
    title: '3. Emergency Escalation & Rescue 1122',
    summary:
      'When SOS is triggered (3-second hold or fall detection), Kinder Shield notifies the parent and emergency contacts in sequence. Parents should contact local emergency services (1122 / Police) directly in active emergencies.',
  },
  {
    id: 'subscriptions',
    title: '4. Free & Plus Family Plans',
    summary:
      'Free Plan supports 1 child chip and 1 safe zone (7-day retention). Kinder Shield Plus (Rs. 499/month via JazzCash, Easypaisa, or Card) unlocks unlimited chips, zones, and 90-day retention.',
  },
  {
    id: 'contact',
    title: '5. Privacy Officer & COPPA Inquiries',
    summary:
      'To review, export, or delete your child’s records under COPPA, use Privacy & Data in Settings or contact privacy@techfinderhq.com (TechFinderHQ Compliance Desk).',
  },
];

export const CoppaTermsContent: React.FC<CoppaTermsViewProps> = ({
  onExportData,
  onDeleteAccount,
}) => {
  return (
    <div className="space-y-5">
      {/* Header Summary Card */}
      <div className="ks-card p-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-3.5">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#EFF6FF] border border-[#DBEAFE] text-[#2563EB] shrink-0">
            <ShieldCheck className="h-6 w-6" />
          </div>
          <div>
            <h2 className="font-display text-xl font-bold text-[#0F172A]">
              COPPA Child Privacy Compliance &amp; Terms of Service
            </h2>
            <p className="mt-0.5 text-xs sm:text-sm text-[#475569]">
              Kinder Shield v1.0 · Operated by TechFinderHQ · Effective 2026
            </p>
          </div>
        </div>
        <span className="inline-flex items-center gap-1.5 rounded-full bg-[#EFF6FF] border border-[#DBEAFE] px-3.5 py-1.5 text-xs font-bold text-[#2563EB] self-start sm:self-center">
          <CheckCircle2 className="h-4 w-4 text-[#22C55E]" />
          COPPA Certified Standard
        </span>
      </div>

      {/* COPPA Compliance List */}
      <div className="ks-card overflow-hidden">
        <div className="border-b border-[#DBEAFE] bg-[#F4F8FF] px-5 py-3.5 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Lock className="h-4 w-4 text-[#2563EB]" />
            <h3 className="font-display text-base font-bold text-[#0F172A]">
              COPPA Children&apos;s Privacy Policy
            </h3>
          </div>
          <span className="text-xs font-bold text-[#2563EB]">5 Core Safeguards</span>
        </div>

        <ul className="divide-y divide-[#DBEAFE]">
          {COPPA_LIST_ITEMS.map((item) => (
            <li
              key={item.id}
              className="px-5 py-4 flex flex-col gap-1.5 sm:flex-row sm:items-start sm:justify-between hover:bg-[#F4F8FF]/60 transition"
            >
              <div className="space-y-1 max-w-3xl">
                <p className="text-sm font-bold text-[#0F172A]">{item.title}</p>
                <p className="text-xs sm:text-sm text-[#475569] leading-relaxed">{item.summary}</p>
                <p className="text-xs font-semibold text-[#2563EB]">{item.detail}</p>
              </div>
              <span className="inline-flex items-center gap-1 text-xs font-bold text-[#22C55E] shrink-0 pt-0.5">
                <CheckCircle2 className="h-3.5 w-3.5" /> Enforced
              </span>
            </li>
          ))}
        </ul>
      </div>

      {/* Website & App Terms of Service List */}
      <div className="ks-card overflow-hidden">
        <div className="border-b border-[#DBEAFE] bg-[#F4F8FF] px-5 py-3.5 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <FileText className="h-4 w-4 text-[#2563EB]" />
            <h3 className="font-display text-base font-bold text-[#0F172A]">
              Website &amp; Mobile App Terms of Service
            </h3>
          </div>
          <span className="text-xs font-bold text-[#475569]">TechFinderHQ</span>
        </div>

        <ul className="divide-y divide-[#DBEAFE]">
          {TERMS_LIST_ITEMS.map((item) => (
            <li
              key={item.id}
              className="px-5 py-4 flex flex-col gap-1 hover:bg-[#F4F8FF]/60 transition"
            >
              <p className="text-sm font-bold text-[#0F172A]">{item.title}</p>
              <p className="text-xs sm:text-sm text-[#475569] leading-relaxed">{item.summary}</p>
            </li>
          ))}
        </ul>
      </div>

      {/* Parent Rights Quick List */}
      {(onExportData || onDeleteAccount) && (
        <div className="ks-card overflow-hidden">
          <div className="border-b border-[#DBEAFE] bg-[#F4F8FF] px-5 py-3 flex items-center gap-2">
            <UserCheck className="h-4 w-4 text-[#2563EB]" />
            <h3 className="font-display text-sm font-bold text-[#0F172A]">
              Parental COPPA Controls
            </h3>
          </div>
          <div className="divide-y divide-[#DBEAFE]">
            {onExportData && (
              <div className="px-5 py-3.5 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <p className="text-sm font-bold text-[#0F172A]">Download Child &amp; Safety Archive</p>
                  <p className="text-xs text-[#475569]">
                    Export complete JSON record of child profiles, safe zones, and alert logs.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={onExportData}
                  className="min-h-[42px] rounded-full bg-[#2563EB] px-4 text-xs font-bold text-white hover:bg-[#1D4ED8] flex items-center gap-1.5 cursor-pointer self-start sm:self-center"
                >
                  <Download className="h-4 w-4" /> Export JSON
                </button>
              </div>
            )}
            {onDeleteAccount && (
              <div className="px-5 py-3.5 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <p className="text-sm font-bold text-[#0F172A]">Revoke Consent &amp; Erase Family Data</p>
                  <p className="text-xs text-[#475569]">
                    Immediately unpairs chips and permanently deletes all records.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={onDeleteAccount}
                  className="min-h-[42px] rounded-full border border-[#EF4444]/40 bg-white px-4 text-xs font-bold text-[#EF4444] hover:bg-[#EF4444]/10 flex items-center gap-1.5 cursor-pointer self-start sm:self-center"
                >
                  <Trash2 className="h-4 w-4" /> Delete Account
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export const CoppaTermsModal: React.FC<CoppaTermsViewProps> = ({
  onClose,
  onExportData,
  onDeleteAccount,
}) => {
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F172A]/40 backdrop-blur-xs p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label="COPPA Privacy Policy and Terms"
    >
      <div className="w-full max-w-3xl my-8 space-y-3">
        <div className="ks-card flex items-center justify-between px-5 py-3.5 bg-white">
          <span className="font-display text-base font-bold text-[#0F172A]">
            Kinder Shield — COPPA &amp; Website Terms
          </span>
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              className="min-h-[40px] rounded-full bg-[#EFF6FF] px-4 text-xs font-bold text-[#2563EB] hover:bg-[#DBEAFE] flex items-center gap-1.5 cursor-pointer"
            >
              <X className="h-4 w-4" /> Close
            </button>
          )}
        </div>
        <CoppaTermsContent
          onExportData={onExportData}
          onDeleteAccount={onDeleteAccount}
        />
      </div>
    </div>
  );
};
