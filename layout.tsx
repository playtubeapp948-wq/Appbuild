
import type { Metadata } from "next";
import "./globals.css";
export const metadata: Metadata = { title: "CodeBuilder", description: "Online code editor and cloud Android builder" };
export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en"><body>{children}</body></html>;
}
