import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'ProspectPilot AI | HVAC Lead Discovery & Intelligence',
  description:
    'Internal lead generation and prospect intelligence platform for SMB digital agencies targeting HVAC contractors across the United States.',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="dark">
      <body className="bg-[#070c18] text-slate-100 antialiased font-sans">
        {children}
      </body>
    </html>
  );
}
