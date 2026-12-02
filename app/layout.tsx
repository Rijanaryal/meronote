import type { Metadata, Viewport } from "next";
import "katex/dist/katex.min.css";
import "./reader.css";
import "./globals.css";

export const metadata: Metadata = {
  title: "StudyNest — Your BSCSIT Notes",
  description: "Your personal, organised BSCSIT exam revision space.",
  applicationName: "StudyNest"
};
export const viewport: Viewport = { width: "device-width", initialScale: 1, maximumScale: 1, userScalable: false, themeColor: "#101827" };

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en"><body>{children}</body></html>;
}
