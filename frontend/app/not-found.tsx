import Link from "next/link";

export default function NotFound() {
  return (
    <div className="empty">
      <h1>That page does not exist</h1>
      <p>The address may be mistyped, or the item may have been renamed.</p>
      <Link className="btn" href="/">Go to the start page</Link>
    </div>
  );
}
