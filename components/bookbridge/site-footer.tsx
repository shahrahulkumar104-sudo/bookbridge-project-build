import Link from 'next/link'
import { BookOpen } from 'lucide-react'

export function SiteFooter() {
  return (
    <footer className="footer">
      <div className="footer-inner">
        <div className="footer-top">
          <div>
            <Link className="brand" href="/"><span className="brand-mark"><BookOpen size={18} /></span><span>BookBridge</span></Link>
            <p className="footer-description">Good books are meant to be passed around. Share what you have, find what you need, and help knowledge travel.</p>
          </div>
          <div className="footer-links">
            <div className="footer-group"><strong>Discover</strong><Link href="/explore">Explore books</Link><Link href="/how-it-works">How it works</Link><Link href="/login">Share a book</Link></div>
            <div className="footer-group"><strong>BookBridge</strong><Link href="/about">About us</Link><Link href="/contact">Contact</Link><Link href="/privacy">Privacy</Link><Link href="/terms">Terms</Link></div>
          </div>
        </div>
        <div className="footer-bottom"><span>© {new Date().getFullYear()} BookBridge</span><span>A little more reading, a little less waste.</span></div>
      </div>
    </footer>
  )
}
