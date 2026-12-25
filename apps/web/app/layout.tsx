import type { Metadata } from "next";
import "./globals.css";
import { ThemeProvider } from "@/components/ThemeProvider";
import { AuthProvider } from "@/components/AuthProvider";
import { FluidBackdrop } from "@/components/FluidBackdrop";

export const metadata: Metadata = {
  title: "Inkpipe — Local-First Visual PDF Pipeline Studio",
  description:
    "Snap document blocks together and batch-process PDFs 100% locally in your browser. Zero uploads, zero ads, instant recipes.",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className="dark" suppressHydrationWarning>
      <body className="min-h-screen overflow-x-hidden">
        <ThemeProvider>
          <AuthProvider>
            <FluidBackdrop>{children}</FluidBackdrop>
          </AuthProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
