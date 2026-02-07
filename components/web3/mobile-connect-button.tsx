'use client';

import { useEffect, useState, useRef } from 'react';
import { createPortal } from 'react-dom';
import { Wallet } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useAccount, useConnect, useDisconnect } from 'wagmi';
import { useAppKit } from '@reown/appkit/react';
import { Button } from '@/components/ui/button';
import { useMobile } from '@/hooks/use-mobile';
import { connectWalletWithFallback } from '@/lib/wallet/connectFlow';
import { usePathname } from 'next/navigation';

/**
 * MobileConnectButton - Global mobile wallet connect button
 *
 * On mobile, prefer injected wallets when available and fall back to
 * MetaMask/TrustWallet deep links to avoid WalletConnect/IndexedDB issues
 * in in-app browsers.
 */
export function MobileConnectButton() {
  const { t } = useTranslation();
  const { isMobile } = useMobile();
  const pathname = usePathname();
  const { isConnected } = useAccount();
  const { connectors, connectAsync } = useConnect();
  const { disconnectAsync } = useDisconnect();
  const { open } = useAppKit();
  const [isConnecting, setIsConnecting] = useState(false);
  const [mounted, setMounted] = useState(false);
  const openingRef = useRef(false);
  const isHome = (pathname || '/') === '/';
  const shouldHideOnThisRoute =
    (pathname || '/').startsWith('/info') || (pathname || '/').startsWith('/graveyard');
  const [homeIntroDone, setHomeIntroDone] = useState(!isHome);

  useEffect(() => {
    setMounted(true);
  }, []);

  // On the home page hide the mobile connect CTA until the intro animation
  // finishes so it doesn't cover the cubes.
  useEffect(() => {
    if (!isMobile) return;
    if (!isHome) {
      setHomeIntroDone(true);
      return;
    }

    setHomeIntroDone(false);
    const markDone = () => setHomeIntroDone(true);

    window.addEventListener('crazycube:brand-switch', markDone);
    const fallback = window.setTimeout(markDone, 8500);

    return () => {
      window.removeEventListener('crazycube:brand-switch', markDone);
      window.clearTimeout(fallback);
    };
  }, [isMobile, isHome]);

  // Only show on mobile when NOT connected
  if (!isMobile || isConnected) return null;
  if (shouldHideOnThisRoute) return null;
  if (isHome && !homeIntroDone) return null;
  if (!mounted) return null;

  const handleDeeplinkConnect = async () => {
    if (openingRef.current) return;

    openingRef.current = true;
    setIsConnecting(true);

    try {
      const result = await connectWalletWithFallback({
        isMobile: true,
        connectors,
        connectAsync,
        disconnectAsync,
      });

      if (!result.ok && result.fallback === 'deeplink') {
        window.dispatchEvent(
          new CustomEvent('crazycube:toast', {
            detail: {
              title: 'Open wallet app',
              description: 'If popup is blocked, continue in MetaMask/TrustWallet app.',
              variant: 'default',
            },
          })
        );
      }
    } catch (error) {
      console.warn('Mobile wallet connect failed:', error);
    } finally {
      setIsConnecting(false);
      openingRef.current = false;
    }
  };

  // IMPORTANT: Avoid centering via `translate(-50%)`.
  // We have global mobile CSS that disables transforms on `*:hover` to reduce
  // heavy effects, and some mobile browsers emulate `:hover` on first tap.
  // That combination can make a fixed CTA "jump" horizontally and require a
  // second tap. Flex centering is stable.
  const containerClassName = isHome
    ? 'fixed top-2 inset-x-0 px-3 flex justify-center'
    : 'fixed inset-0 px-3 flex items-center justify-center';

  const content = (
    <div className={`${containerClassName} z-[90] pointer-events-none`}>
      <div className='flex flex-col items-center gap-2 pointer-events-auto'>
      <Button
        type='button'
        onPointerUp={handleDeeplinkConnect}
        onClick={handleDeeplinkConnect}
        disabled={isConnecting}
        className='h-10 px-5 min-w-[170px] justify-center whitespace-nowrap rounded-full bg-gradient-to-r from-amber-500 to-yellow-400 text-black font-semibold shadow-[0_0_18px_rgba(245,158,11,0.35)] touch-manipulation'
      >
        <Wallet className='w-4 h-4 mr-2' />
        {t('wallet.connect', 'Connect Wallet')}
      </Button>
      <Button
        type='button'
        onPointerUp={async () => {
          if (openingRef.current) return;
          openingRef.current = true;
          setIsConnecting(true);
          try {
            await open();
          } catch (error) {
            console.warn('Mobile wallet list failed:', error);
          } finally {
            setIsConnecting(false);
            openingRef.current = false;
          }
        }}
        onClick={async () => {
          if (openingRef.current) return;
          openingRef.current = true;
          setIsConnecting(true);
          try {
            await open();
          } catch (error) {
            console.warn('Mobile wallet list failed:', error);
          } finally {
            setIsConnecting(false);
            openingRef.current = false;
          }
        }}
        disabled={isConnecting}
        variant='outline'
        className='h-9 px-4 min-w-[170px] justify-center whitespace-nowrap rounded-full border-amber-200/60 text-amber-100 bg-black/30 hover:bg-black/50 touch-manipulation'
      >
        {t('wallet.choose', 'Choose Wallet')}
      </Button>
      </div>
    </div>
  );

  return createPortal(content, document.body);
}
