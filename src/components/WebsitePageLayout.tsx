import React from 'react';
import { ArrowLeft } from 'lucide-react';

export type WebsitePageRoute =
  | '/add-holiday'
  | '/help'
  | '/guide'
  | '/rules'
  | '/finder'
  | '/holidays'
  | '/articles'
  | '/about'
  | '/privacy-policy'
  | '/terms'
  | '/contact'
  | '/add-widget'
  | '/upcoming-festivals'
  | '/sources-disclaimer';

export interface WebsitePageMeta {
  title: string;
  heading: string;
  intro: string;
}

export const WEBSITE_PAGE_META: Record<WebsitePageRoute, WebsitePageMeta> = {
  '/add-holiday': {
    title: 'Add Public Holiday | Khasi Jaintia Calendar',
    heading: 'Add Public Holiday & Community Event',
    intro:
      'Submit an official public holiday, traditional Khasi or Jaiñtia festival, church conference, Lympung, Behdeiñkhlam, or community observance to share across the Khasi Jaintia Calendar from 2025 to 2100. Choose either a Temporary 1-Year holiday slot for events whose dates change annually or a Permanent holiday slot for fixed annual dates. Every submission goes through an administrator review process so only genuine public and community days appear on the shared calendar. You can also include a custom Khasi or English wishing greeting that visitors see when they tap the holiday date.',
  },
  '/help': {
    title: 'Help & Complaint | Khasi Jaintia Calendar',
    heading: 'Help, Support & Holiday Complaint Desk',
    intro:
      'Welcome to the Khasi Jaintia Calendar Customer Care and 24/7 Support page for users across Meghalaya and worldwide. Here you can reach our administrator directly through WhatsApp or email for assistance with calendar dates, public holiday submissions, advertising inquiries, or billing questions. If you spot an inaccurate date, duplicate entry, or inappropriate listing on the calendar, you can also submit a report directly from the form below. Our team reviews every message and report carefully to keep the calendar accurate, respectful, and helpful for everyone.',
  },
  '/guide': {
    title: '8 Sngi Iew Guide | Khasi Jaintia Calendar',
    heading: '8 Sngi Ïew — Khasi & Jaiñtia Traditional Market Guide',
    intro:
      'Explore the complete guide to the traditional 8-day Khasi and Jaiñtia revolving market cycle known as Ka 8 Sngi Ïew. Unlike the 7-day Western week, traditional weekly markets across Khasi Hills, Jaiñtia Hills, and Ri Bhoi rotate continuously on an 8-day rhythm that also determines cultural festival dates. Use this page to check which Sngi Ïew falls on today, search by any town or village market name, or filter markets by region. Every market day and regional schedule is organized clearly below so elders, traders, and younger generations can plan easily.',
  },
  '/rules': {
    title: 'Jingmana & Rules | Khasi Jaintia Calendar',
    heading: 'Jingmana & Rules for Adding Public Holidays',
    intro:
      'Please read all Jingmana and submission rules carefully in both English and Khasi before adding a public holiday or special community event to the Khasi Jaintia Calendar. These guidelines protect the accuracy of public holidays, clarify the difference between Temporary 1-Year slots and Permanent yearly slots, and explain our 7-day editing window and review standards. Because public holiday slots are non-refundable once purchased, reviewing these rules beforehand ensures your submission qualifies as a genuine public or community occasion. Personal birthdays can always be marked privately and free of charge directly on any date cell.',
  },
  '/finder': {
    title: 'Sngi Iew Market Finder | Khasi Jaintia Calendar',
    heading: 'Sngi Ïew Market Date Finder (2025–2100)',
    intro:
      'Use the Sngi Ïew Market Finder to look up exact English calendar dates for any of the 8 traditional Khasi and Jaiñtia market days between the years 2025 and 2100. Simply choose your preferred market day such as Ïewduh / Hat, Lyngka / Khyllaw, Nongkrem / Pynsiñ, or Mawlong / Mulong, then filter by a specific month or an entire year. Whether you are planning agricultural trade, family gatherings, village dorbar meetings, or cultural ceremonies, every matching date appears instantly below. Tap any date result to jump straight to that day on the calendar.',
  },
  '/holidays': {
    title: 'Meghalaya Holidays & Festivals | Khasi Jaintia Calendar',
    heading: 'Meghalaya Holidays, Festivals & Important Days',
    intro:
      'Browse the full yearly directory of Meghalaya state holidays, indigenous Khasi and Jaiñtia cultural festivals, religious observances, national holidays, and international days from 2025 to 2100. Each listing shows the exact English date, traditional Khasi month name, corresponding Sngi Ïew market day, and festive greeting wish. You can filter holidays by category, switch between years, view holiday greeting cards, or jump directly to any date on the main calendar grid. Public holidays added by the community and approved by the administrator also appear seamlessly in this directory.',
  },
  '/articles': {
    title: 'Cultural Articles | Khasi Jaintia Calendar',
    heading: 'Cultural Articles — History, Festivals & Heroes of Khasi & Jaiñtia',
    intro:
      'Read our curated collection of 15 cultural and historical articles celebrating the heritage, traditions, calendar wisdom, and legendary heroes of the Khasi and Jaiñtia people. Topics include the meaning behind the 8 Sngi Ïew market cycle, the 13 traditional Khasi months, major festivals such as Shad Suk Mynsiem, Behdeiñkhlam, and Nongkrem Dance, and historical figures of Meghalaya. Use the search bar below to find any topic quickly and tap an article card to read its full story and share it with family and friends. If you notice any correction or historical detail we should improve, please reach out through our Contact Us page.',
  },
  '/about': {
    title: 'About Us | Khasi Jaintia Calendar',
    heading: 'About Us — Khasi Jaintia Calendar',
    intro:
      'Learn about the vision, story, and creator behind the Khasi Jaintia Calendar, built in Meghalaya to preserve our traditional 8-day market cycle and cultural festival dates in the digital age. Because standard phone calendars only display the 7-day English week, important Khasi and Jaiñtia festivals and weekly Ïew days can easily be missed by elders and younger generations alike. This free platform brings English dates, Khasi month names, 8 Sngi Ïew market schedules, and Meghalaya public holidays together in one accessible place. Read more below about our mission and how you can get in touch with our team.',
  },
  '/privacy-policy': {
    title: 'Privacy Policy | Khasi Jaintia Calendar',
    heading: 'Privacy Policy — Khasi Jaintia Calendar',
    intro:
      'This Privacy Policy explains how Khasi Jaintia Calendar (developed by Ieij lala Ka Jong) handles user information, public holiday submissions, device-only private marks, Google Sign-In, Google Play Billing, and advertising services such as Google AdSense and AdMob. You can browse the calendar, market guides, holidays, and cultural articles without signing in or sharing personal information. When you choose to sign in with Google to submit a public holiday, your email is used strictly for spam prevention and administrator approval and is never shown publicly. Please read every section below to understand your data rights and privacy protections.',
  },
  '/terms': {
    title: 'Terms & Conditions | Khasi Jaintia Calendar',
    heading: 'Terms and Conditions — Khasi Jaintia Calendar',
    intro:
      'These Terms and Conditions govern your access to and use of the Khasi Jaintia Calendar website and mobile application, including all calendar data, festival descriptions, market guides, and cultural articles. Our service is provided free of charge for the people of Meghalaya and supported by advertising partners such as Google AdSense. While we work carefully to provide accurate Meghalaya public holidays dates and traditional festival schedules, official notifications from public authorities or local dorbars always remain final. Please review all sections below before using the site or submitting content.',
  },
  '/contact': {
    title: 'Contact Us | Khasi Jaintia Calendar',
    heading: 'Contact Us — Khasi Jaintia Calendar',
    intro:
      'We welcome questions, feedback, festival date corrections, local event requests, and community suggestions from everyone using the Khasi Jaintia Calendar. Whether you want to report a wrong holiday date, contribute cultural or historical information, or ask about listing an event, you can email us directly or send a message using the contact form below. Our team based in East Jaintia Hills District, Meghalaya reviews all inquiries and aims to respond within 2 to 3 days. Thank you for helping keep this calendar accurate and helpful for our community.',
  },
  '/add-widget': {
    title: 'Add Widget | Khasi Jaintia Calendar',
    heading: 'Add Widget — KJ Calendar Home Screen Widgets',
    intro:
      'Preview and add Khasi Jaintia Calendar widgets to your Android Home Screen so you can check today’s English and Khasi date along with the 8 Sngi Ïew market day at a glance. Choose between three clean white KJ Calendar widget styles: Medium (3×2) with full date, big weekday, and Sngi Ïew, Medium (2×1) single row, or Compact (2×1) with Khasi month name. Each widget automatically refreshes every day at midnight (00:00) using your phone’s date without needing to open the app. Select a widget card below and tap Add Widget to pin it directly onto your Home Screen.',
  },
  '/upcoming-festivals': {
    title: 'Upcoming Festivals | Khasi Jaintia Calendar',
    heading: 'Upcoming Festivals — Khasi Jaintia Calendar',
    intro:
      'Discover the very next festival and public holiday coming up on the Khasi Jaintia Calendar with full cultural descriptions, Khasi month names, and Sngi Ïew market day details. This automatic schedule reads directly from the calendar’s festivals and holidays directory for both the current year and next year. Once each festival date finishes, the next upcoming festival moves into the spotlight automatically without needing any manual updates. Tap any festival card below to jump straight to its date on the calendar.',
  },
  '/sources-disclaimer': {
    title: 'Sources & Disclaimer | Khasi Jaintia Calendar',
    heading: 'Sources & Disclaimer — Khasi Jaintia Calendar',
    intro:
      'Read our official disclaimer and public information sources for the Khasi Jaintia Calendar (KJ Calendar). KJ Calendar is an independent community calendar website and app built to share traditional Khasi & Jaiñtia market cycles, cultural festivals, and public holidays reference dates for Meghalaya.',
  },
};

export const WEBSITE_ROUTE_LIST = Object.keys(WEBSITE_PAGE_META) as WebsitePageRoute[];

export function normalizeWebsitePath(pathname: string): string {
  if (!pathname) return '/';
  const cleaned = pathname.trim().toLowerCase().replace(/\/+$/, '');
  return cleaned === '' ? '/' : cleaned;
}

export function isWebsiteSubPageRoute(pathname: string): pathname is WebsitePageRoute {
  const normalized = normalizeWebsitePath(pathname);
  return (WEBSITE_ROUTE_LIST as string[]).includes(normalized);
}

interface WebsitePageLayoutProps {
  route: WebsitePageRoute;
  onNavigateHome: (e?: React.MouseEvent<HTMLAnchorElement>) => void;
  children: React.ReactNode;
}

export const WebsitePageLayout: React.FC<WebsitePageLayoutProps> = ({
  route,
  onNavigateHome,
  children,
}) => {
  const meta = WEBSITE_PAGE_META[route];

  return (
    <main className="flex-1 bg-slate-50 px-3 sm:px-6 py-5 sm:py-8 space-y-5 sm:space-y-6">
      {/* Top Back to Calendar link */}
      <div className="flex items-center justify-between gap-3">
        <a
          href="/"
          onClick={onNavigateHome}
          className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-white hover:bg-slate-100 border border-slate-300 text-[#0e2a3a] font-bold text-xs sm:text-sm shadow-2xs transition"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to Calendar</span>
        </a>
      </div>

      {/* Page Heading (H1) & 4-5 lines intro text */}
      <section className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-7 shadow-xs space-y-3">
        <h1 className="text-2xl sm:text-3xl font-black font-display tracking-tight text-[#0e2a3a] leading-tight">
          {meta.heading}
        </h1>
        <p className="text-sm sm:text-[15px] text-slate-600 leading-relaxed">
          {meta.intro}
        </p>
      </section>

      {/* Full Reused Content (No popup overlay, no shortening) */}
      <section className="w-full">{children}</section>

      {/* Bottom Back to Calendar link */}
      <div className="pt-2 flex items-center justify-start">
        <a
          href="/"
          onClick={onNavigateHome}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#0e2a3a] hover:bg-slate-800 text-white font-extrabold text-xs sm:text-sm shadow-md transition"
        >
          <ArrowLeft className="w-4 h-4 text-[#f1c40f]" />
          <span>Back to Calendar</span>
        </a>
      </div>
    </main>
  );
};
