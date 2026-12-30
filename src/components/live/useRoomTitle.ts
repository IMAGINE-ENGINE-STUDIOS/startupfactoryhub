import { useQuery } from '@tanstack/react-query';
import { useLanguage } from '@/contexts/LanguageContext';
import { supabase } from '@/integrations/supabase/client';

/** The name people gave a room. Its address is a code nobody should have to read. */
export function useRoomTitle(room: string): string {
  const { t } = useLanguage();
  const { data } = useQuery({
    queryKey: ['live-room-title', room],
    staleTime: Infinity,
    retry: false,
    enabled: room !== 'main',
    queryFn: async () => {
      const link = `%room=${room.replace(/[%_\\]/g, '\\$&')}%`;
      const { data: rows } = await supabase.from('live_rooms').select('name').ilike('meeting_link', link).limit(1);
      return rows?.[0]?.name ?? null;
    },
  });
  return data || t(room === 'main' ? 'room.mainRoom' : 'room.title');
}
