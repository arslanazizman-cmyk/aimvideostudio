import { useState } from 'react';
import { Check, Info } from 'lucide-react';
import { PRICING_PLANS } from '../../data/seedData';
import type { AppPage } from '../../types/studio';

interface PricingPageProps {
  onNavigate: (page: AppPage) => void;
  stripeConfigured?: boolean;
}

export function PricingPage({ onNavigate, stripeConfigured = false }: PricingPageProps) {
  const [billing, setBilling] = useState<'monthly' | 'yearly'>('monthly');
  const [notice, setNotice] = useState<string | null>(null);

  const handlePlanSelect = (planId: string) => {
    if (planId === 'free') {
      onNavigate('editor');
      return;
    }
    setNotice(
      stripeConfigured
        ? `Live billing checkout for the ${planId.toUpperCase()} plan is ready to connect to your Stripe price IDs.`
        : `No payment was charged. Connect a live payment gateway (set STRIPE_SECRET_KEY on the server) before accepting ${planId.toUpperCase()} plan subscriptions.`
    );
  };

  return (
    <div className="max-w-[1440px] mx-auto px-5 lg:px-8 py-14 space-y-12">
      <div className="max-w-2xl mx-auto text-center space-y-4">
        <h1 className="font-display text-3xl lg:text-4xl font-bold tracking-tight text-neutral-950 dark:text-white">
          Simple, transparent studio pricing
        </h1>
        <p className="text-neutral-600 dark:text-neutral-400 text-sm lg:text-base">
          Edit and export locally on Free with no credit card. Upgrade when your production workflow needs 4K presets, team libraries, and higher AI quotas.
        </p>

        <div className="inline-flex items-center p-1 rounded-lg bg-neutral-100 dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800">
          <button
            onClick={() => setBilling('monthly')}
            className={`px-4 py-1.5 rounded-md text-xs font-semibold transition-colors ${
              billing === 'monthly'
                ? 'bg-white dark:bg-neutral-800 text-neutral-950 dark:text-white shadow-sm'
                : 'text-neutral-600 dark:text-neutral-400'
            }`}
          >
            Monthly
          </button>
          <button
            onClick={() => setBilling('yearly')}
            className={`px-4 py-1.5 rounded-md text-xs font-semibold transition-colors ${
              billing === 'yearly'
                ? 'bg-white dark:bg-neutral-800 text-neutral-950 dark:text-white shadow-sm'
                : 'text-neutral-600 dark:text-neutral-400'
            }`}
          >
            Yearly (Save 20%)
          </button>
        </div>
      </div>

      {notice && (
        <div
          role="status"
          className="max-w-3xl mx-auto p-4 rounded-xl border border-amber-500/40 bg-amber-500/10 text-amber-900 dark:text-amber-200 flex items-start gap-3 text-sm"
        >
          <Info className="w-4 h-4 shrink-0 mt-0.5" />
          <div className="space-y-1">
            <p className="font-medium">Payment provider setup required</p>
            <p className="text-xs opacity-90">{notice}</p>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 max-w-6xl mx-auto items-stretch">
        {PRICING_PLANS.map((plan) => {
          const price = billing === 'yearly' ? plan.yearlyPrice : plan.monthlyPrice;
          return (
            <div
              key={plan.id}
              className={`rounded-xl p-7 flex flex-col justify-between gap-8 border ${
                plan.featured
                  ? 'border-red-600 bg-white dark:bg-[#141418] shadow-lg'
                  : 'border-neutral-200 dark:border-neutral-800 bg-neutral-50/70 dark:bg-[#101014]'
              }`}
            >
              <div className="space-y-5">
                <div>
                  <div className="text-xs font-medium text-red-600 dark:text-red-400 mb-1">
                    {plan.audience}
                  </div>
                  <h2 className="font-display text-2xl font-bold text-neutral-950 dark:text-white">
                    {plan.name}
                  </h2>
                  <p className="text-sm text-neutral-600 dark:text-neutral-400 mt-1.5">{plan.summary}</p>
                </div>

                <div className="flex items-baseline gap-1.5 font-mono tabular-nums">
                  <span className="text-4xl font-bold text-neutral-950 dark:text-white">${price}</span>
                  <span className="text-xs text-neutral-500 font-sans">
                    / month {billing === 'yearly' && price > 0 ? 'billed annually' : ''}
                  </span>
                </div>

                <ul className="space-y-2.5 text-sm text-neutral-700 dark:text-neutral-300">
                  {plan.features.map((feat) => (
                    <li key={feat} className="flex items-start gap-2.5">
                      <Check className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
                      <span>{feat}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <button
                onClick={() => handlePlanSelect(plan.id)}
                className={`w-full py-2.5 rounded-lg text-sm font-semibold transition-colors ${
                  plan.featured
                    ? 'bg-gradient-to-r from-red-600 to-red-700 hover:from-red-500 hover:to-red-600 text-white'
                    : 'border border-neutral-300 dark:border-neutral-700 hover:border-red-600 text-neutral-900 dark:text-white'
                }`}
              >
                {plan.id === 'free' ? 'Start Editing Free' : `Select ${plan.name}`}
              </button>
            </div>
          );
        })}
      </div>

      {/* Quantitative Limits Comparison Table */}
      <div className="max-w-5xl mx-auto overflow-x-auto rounded-xl border border-neutral-200 dark:border-neutral-800">
        <table className="w-full text-sm text-left">
          <thead className="bg-neutral-50 dark:bg-[#121216] border-b border-neutral-200 dark:border-neutral-800">
            <tr>
              <th className="py-3.5 px-5 font-semibold text-neutral-900 dark:text-white">Capability</th>
              <th className="py-3.5 px-5 font-semibold text-neutral-900 dark:text-white">Free</th>
              <th className="py-3.5 px-5 font-semibold text-red-600 dark:text-red-400">Pro</th>
              <th className="py-3.5 px-5 font-semibold text-neutral-900 dark:text-white">Business</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-neutral-200 dark:divide-neutral-800 font-mono tabular-nums text-xs">
            <tr>
              <td className="py-3 px-5 font-sans text-sm text-neutral-700 dark:text-neutral-300">Maximum Export Resolution</td>
              <td className="py-3 px-5 text-neutral-600 dark:text-neutral-400">720p HD</td>
              <td className="py-3 px-5 text-neutral-900 dark:text-white">4K UHD</td>
              <td className="py-3 px-5 text-neutral-900 dark:text-white">4K 60 FPS</td>
            </tr>
            <tr>
              <td className="py-3 px-5 font-sans text-sm text-neutral-700 dark:text-neutral-300">Monthly AI Credits</td>
              <td className="py-3 px-5 text-neutral-600 dark:text-neutral-400">25 / month</td>
              <td className="py-3 px-5 text-neutral-900 dark:text-white">500 / month</td>
              <td className="py-3 px-5 text-neutral-900 dark:text-white">2,500 / month</td>
            </tr>
            <tr>
              <td className="py-3 px-5 font-sans text-sm text-neutral-700 dark:text-neutral-300">Cloud Storage</td>
              <td className="py-3 px-5 text-neutral-600 dark:text-neutral-400">500 MB</td>
              <td className="py-3 px-5 text-neutral-900 dark:text-white">50 GB</td>
              <td className="py-3 px-5 text-neutral-900 dark:text-white">500 GB</td>
            </tr>
            <tr>
              <td className="py-3 px-5 font-sans text-sm text-neutral-700 dark:text-neutral-300">Team Seats</td>
              <td className="py-3 px-5 text-neutral-600 dark:text-neutral-400">1 creator</td>
              <td className="py-3 px-5 text-neutral-900 dark:text-white">1 creator</td>
              <td className="py-3 px-5 text-neutral-900 dark:text-white">Up to 10 seats</td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  );
}
