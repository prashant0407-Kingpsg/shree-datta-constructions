import { useEffect, useState, type FormEvent } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Copy,
  Instagram,
  Loader2,
  MapPin,
  MessageCircle,
  Phone,
  Send,
} from 'lucide-react';
import { apiFetch, safeHref } from '../api/client';
import { COMPANY_INFO, PROJECT_TYPE_OPTIONS } from '../data/siteData';

interface EnquiryContactSectionProps {
  preselectedType: string;
  preselectedMessage: string;
}

interface FieldErrors {
  name?: string;
  phone?: string;
  email?: string;
  projectType?: string;
  message?: string;
}

export function EnquiryContactSection({
  preselectedType,
  preselectedMessage,
}: EnquiryContactSectionProps) {
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [projectType, setProjectType] = useState('');
  const [message, setMessage] = useState('');
  const [errors, setErrors] = useState<FieldErrors>({});
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState('');
  const [successData, setSuccessData] = useState<{
    whatsappUrl: string;
    whatsappMessage: string;
  } | null>(null);

  useEffect(() => {
    if (preselectedType) {
      const matched =
        PROJECT_TYPE_OPTIONS.find(
          (opt) => opt.toLowerCase() === preselectedType.toLowerCase()
        ) ||
        PROJECT_TYPE_OPTIONS.find((opt) =>
          opt.toLowerCase().includes(preselectedType.toLowerCase())
        ) ||
        '';
      if (matched) setProjectType(matched);
    }
    if (preselectedMessage) {
      setMessage(preselectedMessage);
    }
    if (preselectedType || preselectedMessage) {
      setSuccessData(null);
    }
  }, [preselectedType, preselectedMessage]);

  const validate = (): boolean => {
    const next: FieldErrors = {};
    if (name.trim().length < 2) next.name = 'Please enter your full name.';
    if (!/^[0-9+\-\s()]{7,18}$/.test(phone.trim())) {
      next.phone = 'Please enter a valid phone number.';
    }
    if (email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      next.email = 'Please enter a valid email address.';
    }
    if (!projectType) next.projectType = 'Please select a project type.';
    if (message.trim().length < 5) {
      next.message = 'Please share a brief description of your project.';
    }
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSubmitError('');
    if (!validate()) return;

    setSubmitting(true);
    try {
      const res = await apiFetch<{
        whatsapp?: { message?: string; shareUrl?: string };
      }>('/enquiries', {
        method: 'POST',
        body: {
          name: name.trim(),
          phone: phone.trim(),
          email: email.trim(),
          projectType,
          message: message.trim(),
          source: 'website',
        },
      });

      const waMsg = res.whatsapp?.message || '';
      const waUrl = res.whatsapp?.shareUrl || COMPANY_INFO.whatsappGroupFallback;
      if (waMsg && navigator.clipboard?.writeText) {
        navigator.clipboard.writeText(waMsg).catch(() => {});
      }

      setSuccessData({ whatsappUrl: waUrl, whatsappMessage: waMsg });
      setName('');
      setPhone('');
      setEmail('');
      setProjectType('');
      setMessage('');
      setErrors({});
    } catch (err) {
      setSubmitError(
        err instanceof Error
          ? err.message
          : `Could not submit enquiry. Please call ${COMPANY_INFO.phoneDisplay}.`
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section id="contact" className="border-t border-[#e2e5ea] bg-[#f4f5f7] py-20 lg:py-28">
      <div className="mx-auto grid max-w-[1280px] grid-cols-1 gap-12 px-6 lg:grid-cols-12 lg:gap-16 lg:px-10">
        {/* Contact Details & Map */}
        <div className="reveal-block lg:col-span-5">
          <p className="text-xs font-semibold tracking-[0.16em] text-[#b3882f]">Contact Us</p>
          <h2 className="mt-3 text-[clamp(2rem,3.4vw,2.75rem)] font-semibold leading-[1.12] text-[#0c1c33]">
            Let&apos;s plan your{' '}
            <span className="font-normal italic text-[#b3882f]">next space.</span>
          </h2>

          <div className="mt-6 border-b border-[#d8dde4] pb-6">
            <p className="font-display text-xl font-semibold text-[#0c1c33]">
              {COMPANY_INFO.engineer}
            </p>
            <p className="mt-0.5 text-xs font-medium tracking-[0.1em] text-[#64748b]">
              {COMPANY_INFO.credential}
            </p>
          </div>

          <ul className="mt-6 space-y-4 text-sm text-[#1e293b]">
            <li>
              <a
                href={COMPANY_INFO.phoneHref}
                className="flex items-center gap-3.5 transition-colors hover:text-[#b3882f]"
              >
                <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#0c1c33] text-[#e3bd63]">
                  <Phone className="h-4 w-4" />
                </span>
                <span className="tabular-nums font-medium">{COMPANY_INFO.phoneDisplay}</span>
              </a>
            </li>
            <li className="flex items-center gap-3.5">
              <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#0c1c33] text-[#e3bd63]">
                <MapPin className="h-4 w-4" />
              </span>
              <span className="font-medium">{COMPANY_INFO.location}</span>
            </li>
            <li>
              <a
                href={COMPANY_INFO.whatsappHref}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center gap-3.5 transition-colors hover:text-[#b3882f]"
              >
                <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#0c1c33] text-[#e3bd63]">
                  <MessageCircle className="h-4 w-4" />
                </span>
                <span className="font-medium">Chat on WhatsApp</span>
              </a>
            </li>
            <li>
              <a
                href={COMPANY_INFO.instagramUrl}
                target="_blank"
                rel="noopener noreferrer"
                aria-label="Follow Shree Datta Constructions on Instagram"
                className="flex items-center gap-3.5 transition-colors hover:text-[#b3882f]"
              >
                <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#0c1c33] text-[#e3bd63]">
                  <Instagram className="h-4 w-4" />
                </span>
                <span className="font-medium">{COMPANY_INFO.instagramHandle}</span>
              </a>
            </li>
          </ul>

          <div className="mt-8 overflow-hidden rounded-lg border border-[#d8dde4] bg-white">
            <iframe
              src={COMPANY_INFO.mapsEmbedUrl}
              title="Shree Datta Constructions location map — Mangalwar Peth, Kolhapur"
              loading="lazy"
              referrerPolicy="no-referrer-when-downgrade"
              className="h-[220px] w-full border-0"
            />
          </div>
        </div>

        {/* Enquiry Form Card */}
        <div id="enquiry" className="reveal-block lg:col-span-7">
          <div className="rounded-lg border border-[#e2e5ea] bg-white p-6 sm:p-10">
            <h3 className="text-2xl font-semibold text-[#0c1c33]">Project Enquiry</h3>
            <p className="mt-1.5 text-sm text-[#64748b]">
              Share your requirement below and our engineering desk will respond directly.
            </p>

            {successData ? (
              <div className="animate-fade-in mt-8 rounded-lg border border-[#1f7a4c]/25 bg-[#f0fdf4] p-8 text-center">
                <CheckCircle2 className="mx-auto h-10 w-10 text-[#1f7a4c]" />
                <h4 className="mt-4 font-display text-2xl font-semibold text-[#0c1c33]">
                  Thank you — enquiry received.
                </h4>
                <p className="mx-auto mt-2 max-w-md text-sm text-[#475569]">
                  Your details have been saved securely for our team. A WhatsApp summary has been
                  copied to your clipboard for quick sharing.
                </p>
                <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
                  <a
                    href={safeHref(successData.whatsappUrl)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex min-h-[44px] items-center gap-2 rounded-md bg-[#1f7a4c] px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#16653e]"
                  >
                    <MessageCircle className="h-4 w-4" />
                    Open WhatsApp to Share
                  </a>
                  {successData.whatsappMessage && (
                    <button
                      type="button"
                      onClick={() =>
                        navigator.clipboard?.writeText(successData.whatsappMessage).catch(() => {})
                      }
                      className="inline-flex min-h-[44px] items-center gap-2 rounded-md border border-[#d8dde4] bg-white px-4 py-2.5 text-sm font-medium text-[#0c1c33] hover:bg-[#f4f5f7]"
                    >
                      <Copy className="h-4 w-4" />
                      Copy Summary
                    </button>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => setSuccessData(null)}
                  className="mt-6 text-xs font-semibold text-[#b3882f] underline underline-offset-4 hover:text-[#0c1c33]"
                >
                  Submit Another Enquiry
                </button>
              </div>
            ) : (
              <form onSubmit={handleSubmit} noValidate className="mt-7 space-y-5">
                {submitError && (
                  <div
                    role="alert"
                    className="flex items-start gap-2.5 rounded-md border border-[#b9382c]/30 bg-[#fef2f2] px-4 py-3 text-sm text-[#991b1b]"
                  >
                    <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                    <span>{submitError}</span>
                  </div>
                )}

                <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="enq-name"
                      className="mb-1.5 block text-xs font-semibold text-[#0c1c33]"
                    >
                      Full Name
                    </label>
                    <input
                      id="enq-name"
                      type="text"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      autoComplete="name"
                      placeholder="Your full name"
                      className={`min-h-[44px] w-full rounded-md border bg-[#f8f9fb] px-3.5 text-sm text-[#0c1c33] transition-colors focus:bg-white ${
                        errors.name ? 'border-[#b9382c]' : 'border-[#d8dde4] focus:border-[#c89b3c]'
                      }`}
                    />
                    {errors.name && (
                      <p className="mt-1 text-xs text-[#b9382c]">{errors.name}</p>
                    )}
                  </div>

                  <div>
                    <label
                      htmlFor="enq-phone"
                      className="mb-1.5 block text-xs font-semibold text-[#0c1c33]"
                    >
                      Phone Number
                    </label>
                    <input
                      id="enq-phone"
                      type="tel"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      autoComplete="tel"
                      placeholder="98XXXXXXXX"
                      className={`min-h-[44px] w-full rounded-md border bg-[#f8f9fb] px-3.5 text-sm text-[#0c1c33] transition-colors focus:bg-white ${
                        errors.phone ? 'border-[#b9382c]' : 'border-[#d8dde4] focus:border-[#c89b3c]'
                      }`}
                    />
                    {errors.phone && (
                      <p className="mt-1 text-xs text-[#b9382c]">{errors.phone}</p>
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="enq-email"
                      className="mb-1.5 block text-xs font-semibold text-[#0c1c33]"
                    >
                      Email Address <span className="font-normal text-[#64748b]">(optional)</span>
                    </label>
                    <input
                      id="enq-email"
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      autoComplete="email"
                      placeholder="you@email.com"
                      className={`min-h-[44px] w-full rounded-md border bg-[#f8f9fb] px-3.5 text-sm text-[#0c1c33] transition-colors focus:bg-white ${
                        errors.email ? 'border-[#b9382c]' : 'border-[#d8dde4] focus:border-[#c89b3c]'
                      }`}
                    />
                    {errors.email && (
                      <p className="mt-1 text-xs text-[#b9382c]">{errors.email}</p>
                    )}
                  </div>

                  <div>
                    <label
                      htmlFor="enq-type"
                      className="mb-1.5 block text-xs font-semibold text-[#0c1c33]"
                    >
                      Project Type
                    </label>
                    <select
                      id="enq-type"
                      value={projectType}
                      onChange={(e) => setProjectType(e.target.value)}
                      className={`min-h-[44px] w-full rounded-md border bg-[#f8f9fb] px-3.5 text-sm text-[#0c1c33] transition-colors focus:bg-white ${
                        errors.projectType
                          ? 'border-[#b9382c]'
                          : 'border-[#d8dde4] focus:border-[#c89b3c]'
                      }`}
                    >
                      <option value="">Select a project type</option>
                      {PROJECT_TYPE_OPTIONS.map((opt) => (
                        <option key={opt} value={opt}>
                          {opt}
                        </option>
                      ))}
                    </select>
                    {errors.projectType && (
                      <p className="mt-1 text-xs text-[#b9382c]">{errors.projectType}</p>
                    )}
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="enq-message"
                    className="mb-1.5 block text-xs font-semibold text-[#0c1c33]"
                  >
                    Project Details
                  </label>
                  <textarea
                    id="enq-message"
                    rows={4}
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                    placeholder="Plot size, location, floors required, or renovation scope..."
                    className={`w-full rounded-md border bg-[#f8f9fb] px-3.5 py-3 text-sm text-[#0c1c33] transition-colors focus:bg-white ${
                      errors.message
                        ? 'border-[#b9382c]'
                        : 'border-[#d8dde4] focus:border-[#c89b3c]'
                    }`}
                  />
                  {errors.message && (
                    <p className="mt-1 text-xs text-[#b9382c]">{errors.message}</p>
                  )}
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-md bg-[#0c1c33] px-6 text-sm font-semibold text-white transition-colors duration-150 hover:bg-[#1b365d] disabled:opacity-65"
                >
                  {submitting ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Submitting Enquiry...
                    </>
                  ) : (
                    <>
                      Submit Enquiry
                      <Send className="h-4 w-4 text-[#e3bd63]" />
                    </>
                  )}
                </button>
              </form>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
