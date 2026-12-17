import type { Metadata, Viewport } from "next";
import { Amiri, Outfit } from "next/font/google";
import "./globals.css";
import AuthProvider from "@/components/AuthProvider";
import NavigationLoaderProvider from "@/components/NavigationLoader";

const outfit = Outfit({ subsets: ["latin"], weight: ["300", "400", "500", "600", "700"] });
const amiri = Amiri({
  subsets: ["arabic", "latin"],
  weight: ["400", "700"],
  variable: "--font-amiri",
  display: "swap",
});

export const metadata: Metadata = {
  title: "E-Markaz - Pembelajaran Online",
  description: "Platform pembelajaran online E-Markaz terpercaya",
};

export const viewport: Viewport = {
  colorScheme: "dark",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="id" className={amiri.variable}>
      <body className={outfit.className}>
        <AuthProvider>
          <NavigationLoaderProvider>
            {children}
          </NavigationLoaderProvider>
        </AuthProvider>
      </body>
    </html>
  );
}
