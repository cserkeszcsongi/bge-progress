import React from 'react';

export function InstagramIcon({ className = 'w-4 h-4' }) {
 return (
 <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
 <rect x="2" y="2" width="20" height="20" rx="5" ry="5" />
 <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
 <line x1="17.5" y1="6.5" x2="17.51" y2="6.5" />
 </svg>
 );
}

export function FacebookIcon({ className = 'w-4 h-4' }) {
 return (
 <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
 <path d="M22 12c0-5.523-4.477-10-10-10S2 6.477 2 12c0 4.991 3.657 9.128 8.438 9.878v-6.987h-2.54V12h2.54V9.797c0-2.506 1.492-3.89 3.777-3.89 1.094 0 2.238.195 2.238.195v2.46h-1.26c-1.243 0-1.63.771-1.63 1.562V12h2.773l-.443 2.89h-2.33v6.988C18.343 21.128 22 16.991 22 12z" />
 </svg>
 );
}

export function RevolutIcon({ className = 'w-4 h-4' }) {
 return (
 <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
 <path d="M17.5 6.8c0-2.6-2-4.3-5.1-4.3H5.5v19h3.9v-7.3h2.4l3.7 7.3h4.3l-4.2-7.9c2.3-.8 3.9-2.8 3.9-5.4v-1.4zm-3.9 1.3c0 1.4-1 2.3-2.6 2.3H9.4V5.8H11c1.6 0 2.6.9 2.6 2.3z" />
 </svg>
 );
}

export function JokerIcon({ className = 'w-4 h-4' }) {
 return (
 <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
 <path d="M4 17h16l-1.5-8.5-4.5 3.5L12 5l-2 7-4.5-3.5L4 17z" />
 <circle cx="4" cy="7" r="1.5" />
 <circle cx="12" cy="3.5" r="1.5" />
 <circle cx="20" cy="7" r="1.5" />
 <line x1="4" y1="20" x2="20" y2="20" />
 </svg>
 );
}
