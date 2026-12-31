import { useState } from "react";
import { Check, UserPlus } from "lucide-react";
import { Face } from "./FeedFrame";
import { useFeedText } from "./feedText";
import type { Person } from "./useFeed";

/** Members to follow, as one row that moves sideways inside the stream. */
export default function FeedPeople({ people, following, onPerson, onFollow }: {
  people: Person[]; following: ReadonlySet<string>; onPerson: (id: string) => void; onFollow: (id: string, on: boolean) => void;
}) {
  const ft = useFeedText();
  // Who was suggested stays in place after being followed.
  const [shown] = useState(people);
  if (!shown.length) return null;
  return (
    <section className="feed-people" aria-label={ft("peopleTitle")}>
      <h2 className="feed-title feed-title-long">{ft("peopleTitle")}</h2>
      <ul>
        {shown.map((p) => {
          const on = following.has(p.id);
          return (
            <li key={p.id}>
              <button type="button" onClick={() => onPerson(p.id)} className="feed-someone">
                <Face name={p.name} src={p.avatar} className="h-16 w-16" />
                <span className="line-clamp-1 font-semibold">{p.name}</span>
                <span className="line-clamp-2 text-xs text-muted-foreground">
                  {p.common ? (p.common === 1 ? ft("commonOne") : ft("commonMany", { n: p.common })) : p.company || p.bio || ft("member")}
                </span>
              </button>
              <button type="button" aria-pressed={on} onClick={() => onFollow(p.id, !on)} className="feed-follow">
                {on ? <Check aria-hidden="true" /> : <UserPlus aria-hidden="true" />}{ft(on ? "following" : "follow")}
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
