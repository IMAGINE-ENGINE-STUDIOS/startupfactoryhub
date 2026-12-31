import type { ReactNode } from 'react';
import { ArrowLeft, Globe, Linkedin, MapPin } from 'lucide-react';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import { Model } from './SitePage';

const initials = (n: string) => n.split(' ').filter(Boolean).slice(0, 2).map(p => p[0]).join('').toUpperCase() || 'U';

/** Top of every public profile: model of code, picture, name, facts and actions. */
export default function ProfileHead({ name, image, kind, location, website, linkedin, onBack, actions, children }: {
  name: string;
  image?: string | null;
  kind: string;
  location?: string | null;
  website?: string;
  linkedin?: string;
  onBack: () => void;
  actions?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <>
      <div className="relative h-52 overflow-hidden border-b border-border sm:h-72">
        <Model shape="network" className="h-full w-full" />
        <Button variant="outline" size="sm" className="absolute left-4 top-4 bg-background" onClick={onBack}>
          <ArrowLeft className="mr-1 h-4 w-4" /> Back
        </Button>
      </div>
      <div className="container mx-auto px-4 sm:px-6">
        <div className="relative -mt-16 flex flex-col gap-4 sm:-mt-20 sm:flex-row sm:items-end">
          <Avatar className="h-32 w-32 ring-4 ring-background sm:h-40 sm:w-40">
            <AvatarImage src={image || undefined} className="object-cover" />
            <AvatarFallback className="bg-primary/10 text-4xl font-semibold text-primary">{initials(name)}</AvatarFallback>
          </Avatar>
          <div className="min-w-0 flex-1 sm:pb-2">
            <h1 className="break-words text-3xl sm:text-5xl">{name}</h1>
            <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted-foreground">
              <span className="font-semibold text-accent">{kind}</span>
              {location && <span className="inline-flex items-center gap-1"><MapPin className="h-3.5 w-3.5" />{location}</span>}
              {website && <a href={website} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 hover:text-foreground"><Globe className="h-3.5 w-3.5" />Website</a>}
              {linkedin && <a href={linkedin} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 hover:text-foreground"><Linkedin className="h-3.5 w-3.5" />LinkedIn</a>}
            </div>
            {children}
          </div>
          {actions}
        </div>
      </div>
    </>
  );
}
