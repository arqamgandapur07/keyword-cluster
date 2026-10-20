import "./globals.css";

export const metadata = {
  title: { default: "KeywordCluster", template: "%s · KeywordCluster" },
  description: "Research genuine keyword ideas and organize them into focused content groups."
};

export default function RootLayout({ children }) {
  return <html lang="en"><body>{children}</body></html>;
}
