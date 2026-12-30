import type { Metadata, Viewport } from "next";
import PwaRegister from "./pwa-register";
import "./globals.css";

export const metadata: Metadata = {
  title: "Owners Only | Accounting & Tax Workspace",
  description: "Secure multi-tenant accounting and tax preparation workspace.",
  applicationName: "Owners Only",
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: "Owners Only"
  },
  icons: {
    icon: "/icon.svg",
    apple: "/icon.svg"
  }
};

export const viewport: Viewport = {
  themeColor: "#0b1020",
  width: "device-width",
  initialScale: 1
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en"><body><PwaRegister />{children}</body></html>;
}
