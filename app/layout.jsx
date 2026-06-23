import "./globals.css";

export const metadata = {
  title: "BriefScope",
  description: "News briefings from public sources, summarized with citations."
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
