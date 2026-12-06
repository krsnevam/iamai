"use client";

import Link from "next/link";
import { CopyButton } from "./Chapter";

const LINKEDIN = "https://www.linkedin.com/in/subramanya-navada-b27018194";
const EMAIL = "subramanyanavadakr@gmail.com";
const NOTE = "Hi Subramanya, I’ve been using Frontier Path. One thing I’d like to see covered, or fixed, is: ";

/** Who built this and how to reach them. `compact` is the one-line version for the foot of the home page. */
export function DeveloperCard({ compact = false }: { compact?: boolean }) {
  if (compact) {
    return (
      <section className="dev compact" aria-label="Who built this">
        <span className="avatar" aria-hidden="true">SN</span>
        <p className="small">
          Built in the open by <strong>Subramanya Navada</strong>. Free, open source (MIT) and open to contributions.{" "}
          <a href={LINKEDIN} target="_blank" rel="noreferrer">Connect on LinkedIn ↗</a> · <Link href="/about">About and credits</Link>
        </p>
      </section>
    );
  }
  return (
    <section className="card dev" aria-labelledby="dev-h">
      <span className="avatar" aria-hidden="true">SN</span>
      <div className="stack tight">
        <p className="label">Meet the developer</p>
        <h2 id="dev-h">Built in the open by Subramanya Navada</h2>
        <p>
          A free, open-source place to understand AI by playing with it, and then go as deep as you like. Found a gap or a bug,
          or want a topic covered? Connect and say so: requests shape what gets built next.
        </p>
        <div className="row">
          <a className="btn" href={LINKEDIN} target="_blank" rel="noreferrer">Connect on LinkedIn ↗</a>
          <CopyButton text={NOTE} label="Copy a note to send" />
        </div>
        <p className="small"><a href={`mailto:${EMAIL}`}>{EMAIL}</a></p>
      </div>
    </section>
  );
}
