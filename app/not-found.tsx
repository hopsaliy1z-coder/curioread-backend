import Link from "next/link";
import { ArrowLeft, BookOpen } from "lucide-react";

export default function NotFound() {
  return (
    <div className="container page-shell">
      <div className="empty-panel" style={{ marginTop: 50, padding: "56px 26px" }}>
        <BookOpen size={32} />
        <h3 style={{ fontSize: "1.8rem" }}>This page is a blank page.</h3>
        <p>We could not find what you were looking for. The story may have moved, or the link may have a small mistake.</p>
        <Link href="/" className="btn btn-primary" style={{ marginTop: 10 }}>
          <ArrowLeft size={17} /> Back to Discover
        </Link>
      </div>
    </div>
  );
}
