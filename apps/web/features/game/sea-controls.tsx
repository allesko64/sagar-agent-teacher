import { GraduationCap } from "lucide-react";
import type { RefObject } from "react";
import { art, starSpots } from "./assets.config";
import type { SeaInput } from "./bus";

export function SeaControls({
  markers,
  teach,
  learned,
  send,
}: {
  markers: RefObject<HTMLDivElement | null>;
  teach: () => void;
  learned: boolean;
  send: (input: SeaInput) => void;
}) {
  return (
    <div
      className="sea-controls"
      onPointerMove={(e) => send({ kind: "water", x: e.clientX, y: e.clientY, tap: false })}
      onPointerDown={(e) => {
        if (e.target === e.currentTarget) send({ kind: "water", x: e.clientX, y: e.clientY, tap: true });
      }}
    >
      {starSpots.map(([x, y], index) => (
        <button
          key={x}
          className="star-hit"
          style={{ left: x * 100 + "%", top: y * 100 + "%" }}
          aria-label={"Tickle starfish " + (index + 1)}
          onClick={() => send({ kind: "star", index })}
        />
      ))}
      <div className="markers" ref={markers}>
        <button className="bittu-pet" aria-label="Pet Bittu" onClick={() => send({ kind: "pet" })} />
        <button className="chalkboard" aria-label="Teach Bittu" onClick={teach}>
          {learned ? (
            <span
              className="gold-starfish"
              aria-hidden="true"
              style={{ backgroundImage: "url(" + art.seaLife + ")" }}
            />
          ) : (
            <GraduationCap aria-hidden="true" />
          )}
          <span className="travel-label">Teach Bittu</span>
        </button>
      </div>
    </div>
  );
}
