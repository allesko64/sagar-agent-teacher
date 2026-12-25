import "./style.css";
import "./lab.css";
import "./ocean.css";
import "./teaching.css";
export const metadata = {
  title: "Sagar · Agent Workshop",
  description: "Practice building a bounded AI agent.",
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
