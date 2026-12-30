import type { Metadata } from "next";
import "./globals.css";
export const metadata: Metadata = {
  title: "Owners Only | Accounting & Tax Workspace",
  description: "Secure multi-tenant accounting and tax preparation workspace."
};
export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en"><body>{children}</body></html>;
}
