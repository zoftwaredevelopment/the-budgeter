import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'The Budgeter — Your money, in perspective',
  description: 'A clearer, calmer way to understand your money.',
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
