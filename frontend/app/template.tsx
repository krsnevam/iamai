/** Re-mounted on every navigation, so each page arrives with a short rise-in. */
export default function Template({ children }: { children: React.ReactNode }) {
  return <div className="page-enter">{children}</div>;
}
