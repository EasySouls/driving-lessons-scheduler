'use client';

import { signIn, signOut, useSession } from 'next-auth/react';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { LogOut, User } from 'lucide-react';

export default function Header() {
  const { data: session, status } = useSession();

  return (
    <header className='sticky top-0 z-50 w-full border-b bg-background/95 backdrop-blur supports-backdrop-filter:bg-background/60'>
      <div className='max-w-4xl mx-auto flex h-16 items-center justify-between px-4'>
        {/* Logo / App Name */}
        <div className='flex items-center gap-2 font-bold text-xl text-primary'>
          🚗 DriveScheduler
        </div>

        {/* Auth Section */}
        <div>
          {status === 'loading' ? (
            <div className='h-10 w-10 animate-pulse rounded-full bg-muted' />
          ) : session?.user ? (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button
                  variant='ghost'
                  className='relative h-10 w-10 rounded-full'
                >
                  <Avatar className='h-10 w-10 border border-border'>
                    <AvatarImage
                      src={session.user.image ?? ''}
                      alt={session.user.name ?? ''}
                    />
                    {/* Fallback if they don't have an image: uses the first letter of their name */}
                    <AvatarFallback className='bg-primary/10 text-primary font-bold'>
                      {session.user.name?.charAt(0) ?? (
                        <User className='w-4 h-4' />
                      )}
                    </AvatarFallback>
                  </Avatar>
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent className='w-56' align='end' forceMount>
                <DropdownMenuLabel className='font-normal'>
                  <div className='flex flex-col space-y-1'>
                    <p className='text-sm font-medium leading-none'>
                      {session.user.name}
                    </p>
                    <p className='text-xs leading-none text-muted-foreground'>
                      {session.user.email}
                    </p>
                  </div>
                </DropdownMenuLabel>
                <DropdownMenuSeparator />
                <DropdownMenuItem
                  onClick={() => signOut()}
                  className='text-red-600 cursor-pointer focus:bg-red-50 focus:text-red-600'
                >
                  <LogOut className='mr-2 h-4 w-4' />
                  <span>Log out</span>
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          ) : (
            <Button onClick={() => signIn('google')} variant='outline'>
              Sign In
            </Button>
          )}
        </div>
      </div>
    </header>
  );
}
