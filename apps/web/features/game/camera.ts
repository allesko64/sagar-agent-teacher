import { framing } from "./assets.config";
import type { CameraInput } from "./bus";
import type { Site } from "./village";

const clamp = (n: number, bound: number) => Math.max(-bound, Math.min(bound, n));
const home = () => ({ zoom: 1, x: 0, y: 0 });
export class IslandCamera {
  private current = home();
  private goal = home();
  private width = 1;
  private height = 1;
  private base = framing(1, 1);
  private target?: Site;
  resize(width: number, height: number) {
    this.width = width;
    this.height = height;
    this.base = framing(width, height);
    this.current = home();
    this.focus(this.target);
  }
  private focus(site?: Site) {
    this.target = site;
    if (!site) {
      this.goal = home();
      return;
    }
    const narrow = this.width < 780 && this.height > 550;
    const zoom = narrow ? 1.6 : 1.45;
    const unit = (this.base.span / 1536) * zoom;
    this.goal = {
      zoom,
      x: (768 - site.x) * unit - (narrow ? 0 : Math.min(195, this.width * 0.18)),
      y: (512 - site.center) * unit - (narrow ? Math.min(156, this.height * 0.19) : 0),
    };
  }
  control(input: CameraInput, sites: Site[]) {
    const g = this.goal;
    if (input.kind === "reset") this.focus();
    if (input.kind === "focus") this.focus(sites.find((l) => l.id === input.target));
    if (input.kind === "zoom" || input.kind === "pan") {
      if (input.kind === "zoom") {
        const z = Math.min(2.65, Math.max(1, g.zoom * input.factor));
        g.x += (input.x - this.width / 2 - g.x) * (1 - z / g.zoom);
        g.y += (input.y - this.height / 2 - g.y) * (1 - z / g.zoom);
        g.zoom = z;
      } else {
        g.x += input.x;
        g.y += input.y;
      }
      const margin = (this.base.span * (g.zoom - 1)) / 2;
      g.x = clamp(g.x, margin + this.width * 0.14);
      g.y = clamp(g.y, margin / 1.5 + this.height * 0.14);
      if (input.kind === "zoom" && g.zoom === 1) this.goal = home();
    }
  }
  step(delta: number, reduced: boolean) {
    const t = reduced ? 1 : 1 - Math.exp(-delta / 105);
    const c = this.current;
    for (const key of ["x", "y", "zoom"] as const) {
      const d = this.goal[key] - c[key];
      c[key] += Math.abs(d) < 0.0001 ? d : d * t;
    }
    return { x: this.base.x + c.x, y: this.base.y + c.y, scale: (this.base.span * c.zoom) / 1536 };
  }
}
