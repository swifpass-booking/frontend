'use client';

import { useRouter } from 'next/navigation';

/** Call `useSignIn()()` from anywhere to go to the sign-in page and come back here afterwards. */
export function useSignIn() {
  const router = useRouter();
  return () => {
    const here = window.location.pathname;
    router.push(here === '/login' || here === '/register' ? '/login' : `/login?next=${encodeURIComponent(here)}`);
  };
}
