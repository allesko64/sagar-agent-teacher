import "./style.css";
import "./lab.css";
import "./ocean.css";
import "./teaching.css";
import "./journey-map.css";
import "./chapter-transition.css";
import ChapterTransition from "../features/game/chapter-transition";
export const metadata = {
  title: "Tales of Sagar",
  description: "Learn to code with Sagar and explain what you learned to Bittu.",
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <ChapterTransition>{children}</ChapterTransition>
      </body>
    </html>
  );
}
