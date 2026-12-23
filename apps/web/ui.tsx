import type { Friend } from "./client";

export function Crest() {
  return (
    <svg className="crest" viewBox="0 0 60 48" aria-hidden="true" fill="none" stroke="currentColor">
      <path d="m22 39-17-16 7-7 1-6 10-1 7-7 7 7 10 1 1 6 7 7-17 16M18 42h24M22 46h16" />
      <path d="m23 36-11-20 8 4m5 11L23 9m14 27 11-20-8 4m-5 11 2-22M2 31l13 7m43-7-13 7" />
      <path
        fill="currentColor"
        stroke="none"
        d="M30 11c1 11 2 13 10 14-8 1-9 3-10 13-1-10-2-12-10-13 8-1 9-3 10-14Z"
      />
    </svg>
  );
}

export function Brand() {
  return (
    <div className="brand">
      <Crest />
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
