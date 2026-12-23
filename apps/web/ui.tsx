import { Star } from "lucide-react";
import type { Friend } from "./client";

export function Brand() {
  return (
    <div className="brand">
      <span className="mark">
        <Star fill="currentColor" size={19} />
      </span>
      SassBox
    </div>
  );
}
export function Avatar({ friend }: { friend: Friend }) {
  const initial = friend.username[0].toUpperCase();
  return (
    <div className={"avatar tint" + (initial.charCodeAt(0) % 4)} aria-hidden="true">
      {initial}
      <i className={friend.inDuel ? "dueling" : friend.online ? "online" : ""} />
    </div>
  );
}
