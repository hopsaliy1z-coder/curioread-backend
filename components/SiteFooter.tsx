import Link from "next/link";
import { CATEGORIES, SLOGAN } from "@/lib/constants";
import { LogoMark } from "./Logo";

export default function SiteFooter() {
  return (
    <footer className="site-footer">
      <div className="footer-inner">
        <div className="footer-brand">
          <div className="footer-logo">
            <LogoMark size={36} />
            <span>
              Curio<span>Read</span>
            </span>
          </div>
          <p>{SLOGAN}</p>
          <small>One fascinating story, written for every level. Two new articles every day.</small>
        </div>
        <div className="footer-col">
          <h4>Explore</h4>
          {CATEGORIES.map((c) => (
            <Link key={c.slug} href={`/category/${c.slug}`}>
              {c.name}
            </Link>
          ))}
        </div>
        <div className="footer-col">
          <h4>Your reading</h4>
          <Link href="/library">Reading history</Link>
          <Link href="/words">Word list</Link>
          <Link href="/flashcards">Flashcards</Link>
          <Link href="/settings">Settings</Link>
        </div>
        <div className="footer-col">
          <h4>Good to know</h4>
          <p className="footer-note">Every article is written at six levels, A1 to C2, with the same facts in each.</p>
          <p className="footer-note">Tap an underlined word for a simple explanation, an example, and its sound.</p>
        </div>
      </div>
      <div className="footer-bottom">
        <span>© {new Date().getFullYear()} CurioRead. Made for curious minds.</span>
        <span>Read a little. Learn a lot.</span>
      </div>
    </footer>
  );
}
