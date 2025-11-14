import './globals.css';

export const metadata = {
  title: 'Happy Wheels Clone',
  description: 'Pogo Stickman level built with Matter.js and Next.js'
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
