import { useState, useEffect } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { useAuth } from '@/contexts/AuthContext';
import { useToast } from '@/hooks/use-toast';
import { Search, Users, MessageSquare, UserPlus, Eye, UserCheck, UserX, Bell, Heart, MapPin } from 'lucide-react';
import UserProfileDialog from '@/components/UserProfileDialog';
import OfficialBadge from './OfficialBadge';
import { useNotifications } from '@/hooks/useNotifications';
import { isVisibleCommunityProfile } from '@/lib/networkProfileVisibility';
import { fetchAccountGroups, unifyLinked } from '@/lib/linkedAccounts';
import RoleBasedAvatar from '@/components/RoleBasedAvatar';
import NetMemberCard from '@/components/network/NetMemberCard';

interface Connection {
  user_id: string;
  full_name: string;
  avatar_url: string | null;
  bio: string | null;
  role: string | null;
  location: string | null;
  is_official_mentor?: boolean;
  venezuela_rebuild?: boolean;
  status?: 'accepted' | 'pending';
  linked_roles?: string[];
}

interface PendingRequest extends Connection {
  connection_id: string;
}

export default function NetworkBrowser({ mode = 'network' }: { mode?: 'network' | 'community' | 'requests' } = {}) {
  const [currentConnections, setCurrentConnections] = useState<Connection[]>([]);
  const [pendingRequests, setPendingRequests] = useState<PendingRequest[]>([]);
  const [requestsError, setRequestsError] = useState<string | null>(null);
  const [searchResults, setSearchResults] = useState<Connection[]>([]);
  const [suggestedUsers, setSuggestedUsers] = useState<Connection[]>([]);
  const [allMembers, setAllMembers] = useState<Connection[]>([]);
  const [allMembersLoading, setAllMembersLoading] = useState(false);
  const [accountGroups, setAccountGroups] = useState<Map<string, string>>(new Map());
  const [searchQuery, setSearchQuery] = useState('');
  const [vzlaFilter, setVzlaFilter] = useState(false);
  const allCommunity = mode === 'community';
  const [loading, setLoading] = useState(false);
  const [selectedProfile, setSelectedProfile] = useState<Connection | null>(null);
  const [profileDialogOpen, setProfileDialogOpen] = useState(false);
  const { user } = useAuth();
  const { toast } = useToast();
  const { createNotification } = useNotifications();

  useEffect(() => {
    if (user) {
      fetchCurrentConnections();
      fetchPendingRequests();
      fetchSuggestedUsers();
      fetchAllMembers();
    }
  }, [user, vzlaFilter]);

  const fetchAllMembers = async () => {
    if (!user) return;
    setAllMembersLoading(true);
    try {
      // Fetch every registered profile (past the 1000-row default) so All
      // Community reflects the whole user base, not a slice.
      const pageSize = 1000;
      const profiles: any[] = [];
      for (let from = 0; ; from += pageSize) {
        const { data, error } = await supabase
          .from('profiles')
          .select('user_id, full_name, avatar_url, bio, location, is_official_mentor, venezuela_rebuild')
          .neq('user_id', user.id)
          .order('created_at', { ascending: false })
          .range(from, from + pageSize - 1);
        if (error) throw error;
        profiles.push(...(data || []));
        if (!data || data.length < pageSize) break;
      }

      const visible = profiles.filter(isVisibleCommunityProfile);
      const userIds = visible.map(p => p.user_id);

      const roles: Record<string, string> = {};
      for (let i = 0; i < userIds.length; i += 200) {
        const { data: userRoles } = await supabase
          .from('user_roles')
          .select('user_id, role')
          .in('user_id', userIds.slice(i, i + 200));
        (userRoles || []).forEach((r: any) => { roles[r.user_id] = r.role; });
      }

      // Existing relationships, so already-connected / pending people don't
      // show a "Connect" button that would fail.
      const statuses: Record<string, 'accepted' | 'pending'> = {};
      const { data: connections } = await supabase
        .from('connections')
        .select('requester_id, addressee_id, status')
        .or(`requester_id.eq.${user.id},addressee_id.eq.${user.id}`);
      (connections || []).forEach((c: any) => {
        const other = c.requester_id === user.id ? c.addressee_id : c.requester_id;
        if (c.status === 'accepted' || c.status === 'pending') statuses[other] = c.status;
      });

      fetchAccountGroups(userIds).then(setAccountGroups).catch(() => {});
      const seen = new Set<string>();
      const unique = visible
        .filter(p => (seen.has(p.user_id) ? false : (seen.add(p.user_id), true)))
        .map(p => ({ ...p, role: roles[p.user_id] || null, status: statuses[p.user_id] }));
      // Shuffle each time the tab opens so different people surface
      for (let i = unique.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [unique[i], unique[j]] = [unique[j], unique[i]];
      }
      setAllMembers(unique);
    } catch (error) {
      console.error('Error fetching all community members:', error);
    } finally {
      setAllMembersLoading(false);
    }
  };

  // Real-time connection updates
  useEffect(() => {
    if (!user) return;

    const channel = supabase
      .channel('connection-updates')
      .on('postgres_changes', 
        { 
          event: '*', 
          schema: 'public', 
          table: 'connections',
          filter: `requester_id=eq.${user.id}` 
        },
        () => {
          fetchCurrentConnections();
          fetchPendingRequests();
          fetchSuggestedUsers();
        }
      )
      .on('postgres_changes', 
        { 
          event: '*', 
          schema: 'public', 
          table: 'connections',
          filter: `addressee_id=eq.${user.id}` 
        },
        () => {
          fetchCurrentConnections();
          fetchPendingRequests();
          fetchSuggestedUsers();
        }
      )
      .subscribe();
    
    return () => { supabase.removeChannel(channel); };
  }, [user]);

  useEffect(() => {
    if (searchQuery.length > 0) {
      searchUsers();
    } else {
      setSearchResults([]);
    }
  }, [searchQuery]);

  const fetchCurrentConnections = async () => {
    if (!user) return;

    setLoading(true);
    try {
      // Get accepted connections
      const { data: connections } = await supabase
        .from('connections')
        .select('requester_id, addressee_id, status')
        .or(`requester_id.eq.${user.id},addressee_id.eq.${user.id}`)
        .eq('status', 'accepted');

      if (!connections || connections.length === 0) {
        setCurrentConnections([]);
        setLoading(false);
        return;
      }

      // Get user IDs of connections
      const connectedUserIds = connections.map(c => 
        c.requester_id === user.id ? c.addressee_id : c.requester_id
      );

      // Fetch profiles
      const { data: profiles } = await supabase
        .from('profiles')
        .select('user_id, full_name, avatar_url, bio, location, is_official_mentor, venezuela_rebuild')
        .in('user_id', connectedUserIds);

      if (profiles) {
        // Get roles
        const { data: userRoles } = await supabase
          .from('user_roles')
          .select('user_id, role')
          .in('user_id', connectedUserIds);

        const profilesWithRoles = profiles.filter(isVisibleCommunityProfile).map(profile => {
          const userRole = userRoles?.find(ur => ur.user_id === profile.user_id);
          return {
            ...profile,
            role: userRole?.role || null,
            status: 'accepted' as const
          };
        });

        // Deduplicate by user_id to prevent showing duplicate connections
        const seen = new Set<string>();
        const uniqueConnections = profilesWithRoles.filter(profile => {
          if (seen.has(profile.user_id)) return false;
          seen.add(profile.user_id);
          return true;
        });

        setCurrentConnections(uniqueConnections);
      }
    } catch (error) {
      console.error('Error fetching connections:', error);
    } finally {
      setLoading(false);
    }
  };

  const fetchPendingRequests = async () => {
    if (!user) return;

    try {
      // Get pending connection requests where current user is the addressee
      const { data: requests, error: requestsQueryError } = await supabase
        .from('connections')
        .select('id, requester_id')
        .eq('addressee_id', user.id)
        .eq('status', 'pending');

      if (requestsQueryError) {
        console.error('Error fetching pending requests:', requestsQueryError);
        setRequestsError(requestsQueryError.message);
        setPendingRequests([]);
        return;
      }

      if (!requests || requests.length === 0) {
        setRequestsError(null);
        setPendingRequests([]);
        return;
      }

      // Get requester user IDs
      const requesterIds = requests.map(r => r.requester_id);

      // Fetch profiles
      const { data: profiles, error: profilesQueryError } = await supabase
        .from('profiles')
        .select('user_id, full_name, avatar_url, bio, location, is_official_mentor, venezuela_rebuild')
        .in('user_id', requesterIds);

      if (profilesQueryError) {
        console.error('Error fetching requester profiles:', profilesQueryError);
        setRequestsError(profilesQueryError.message);
        setPendingRequests([]);
        return;
      }

      // Get roles (best-effort: a failure here must not hide the requests)
      const { data: userRoles } = await supabase
        .from('user_roles')
        .select('user_id, role')
        .in('user_id', requesterIds);

      // Build the list FROM the requests: a requester must always be
      // answerable, even if their profile row is missing or would be
      // filtered out of the community views. Never drop a request silently.
      const profileById = new Map((profiles || []).map(p => [p.user_id, p]));
      const seen = new Set<string>();
      const list: PendingRequest[] = [];
      for (const request of requests) {
        if (seen.has(request.requester_id)) continue;
        seen.add(request.requester_id);
        const profile: any = profileById.get(request.requester_id);
        list.push({
          user_id: request.requester_id,
          full_name: profile?.full_name || 'User',
          avatar_url: profile?.avatar_url ?? null,
          bio: profile?.bio ?? null,
          location: profile?.location ?? null,
          is_official_mentor: profile?.is_official_mentor,
          venezuela_rebuild: profile?.venezuela_rebuild,
          role: userRoles?.find(ur => ur.user_id === request.requester_id)?.role || null,
          connection_id: request.id
        });
      }

      setRequestsError(null);
      setPendingRequests(list);
    } catch (error) {
      console.error('Error fetching pending requests:', error);
      setRequestsError('Could not load connection requests.');
    }
  };

  const searchUsers = async () => {
    if (!user || searchQuery.length < 2) return;

    setLoading(true);
    try {
      // Search profiles
      const { data: profiles } = await supabase
        .from('profiles')
        .select('user_id, full_name, avatar_url, bio, location, is_official_mentor, venezuela_rebuild')
        .neq('user_id', user.id)
        .ilike('full_name', `%${searchQuery}%`)
        .limit(1000);

      if (profiles && profiles.length > 0) {
        // Get roles
        const userIds = profiles.map(p => p.user_id);
        const { data: userRoles } = await supabase
          .from('user_roles')
          .select('user_id, role')
          .in('user_id', userIds);

        // Get connection status
        const { data: connections } = await supabase
          .from('connections')
          .select('requester_id, addressee_id, status')
          .or(`requester_id.eq.${user.id},addressee_id.eq.${user.id}`)
          .in('addressee_id', userIds);

        const profilesWithInfo = profiles.filter(isVisibleCommunityProfile).map(profile => {
          const userRole = userRoles?.find(ur => ur.user_id === profile.user_id);
          const connection = connections?.find(c => 
            c.requester_id === profile.user_id || c.addressee_id === profile.user_id
          );
          
          return {
            ...profile,
            role: userRole?.role || null,
            status: connection?.status as 'accepted' | 'pending' | undefined
          };
        });

        setSearchResults(profilesWithInfo);
      } else {
        setSearchResults([]);
      }
    } catch (error) {
      console.error('Error searching users:', error);
      setSearchResults([]);
    } finally {
      setLoading(false);
    }
  };

  const handleConnect = async (connectionUserId: string, connectionName: string) => {
    if (!user) return;

    const { error } = await supabase
      .from('connections')
      .insert({
        requester_id: user.id,
        addressee_id: connectionUserId,
        status: 'pending'
      });

    if (error) {
      if (error.code === '23505') {
        toast({
          title: "Already Connected",
          description: "You've already sent a connection request to this user.",
          variant: "destructive",
        });
      } else {
        toast({
          title: "Error",
          description: "Failed to send connection request.",
          variant: "destructive",
        });
      }
      return;
    }

    toast({
      title: "Connection Request Sent!",
      description: `Your request to connect with ${connectionName} has been sent.`,
    });

    // Flip every card for this user to the "Pending" state immediately
    const markPending = (list: Connection[]) =>
      list.map(c => c.user_id === connectionUserId ? { ...c, status: 'pending' as const } : c);
    setAllMembers(prev => markPending(prev));
    setSuggestedUsers(prev => markPending(prev));
    setSearchResults(prev => markPending(prev));
  };

  const handleAcceptRequest = async (connectionId: string, requesterName: string, requesterId: string) => {
    if (!user) return;

    const { error } = await supabase
      .from('connections')
      .update({ status: 'accepted' })
      .eq('id', connectionId);

    if (error) {
      toast({
        title: "Error",
        description: "Failed to accept connection request.",
        variant: "destructive",
      });
      return;
    }

    // Get current user profile for notification
    const { data: userProfile } = await supabase
      .from('profiles')
      .select('full_name')
      .eq('user_id', user.id)
      .single();

    // Send notification to requester
    await createNotification({
      userId: requesterId,
      title: 'Connection Accepted',
      message: `${userProfile?.full_name || 'Someone'} accepted your connection request`,
      type: 'connection',
    });

    toast({
      title: "Connection Accepted!",
      description: `You are now connected with ${requesterName}.`,
    });

    fetchPendingRequests();
    fetchCurrentConnections();
  };

  const handleDeclineRequest = async (connectionId: string, requesterName: string) => {
    if (!user) return;

    const { error } = await supabase
      .from('connections')
      .delete()
      .eq('id', connectionId);

    if (error) {
      toast({
        title: "Error",
        description: "Failed to decline connection request.",
        variant: "destructive",
      });
      return;
    }

    toast({
      title: "Request Declined",
      description: `Connection request from ${requesterName} has been declined.`,
    });

    fetchPendingRequests();
  };

  const handleMessage = (connectionUserId: string) => {
    window.dispatchEvent(new CustomEvent('openFloatingChat', { 
      detail: { userId: connectionUserId } 
    }));
  };

  const fetchSuggestedUsers = async () => {
    if (!user) return;

    try {
      // Get existing connection IDs
      const { data: existingConnections } = await supabase
        .from('connections')
        .select('requester_id, addressee_id')
        .or(`requester_id.eq.${user.id},addressee_id.eq.${user.id}`);

      const connectedIds = existingConnections?.flatMap(c => 
        [c.requester_id, c.addressee_id]
      ).filter(id => id !== user.id) || [];

      // Fetch users not already connected (when the Venezuela Rebuild filter is
      // active, query the whole initiative instead of a random slice)
      let query = supabase
        .from('profiles')
        .select('user_id, full_name, avatar_url, bio, location, is_official_mentor, venezuela_rebuild')
        .neq('user_id', user.id)
        .not('user_id', 'in', connectedIds.length > 0 ? `(${connectedIds.join(',')})` : '(00000000-0000-0000-0000-000000000000)');

      if (vzlaFilter) {
        query = query.eq('venezuela_rebuild', true).limit(100);
      } else {
        query = query.limit(9);
      }

      const { data: profiles } = await query;

      if (profiles && profiles.length > 0) {
        // Get roles
        const userIds = profiles.map(p => p.user_id);
        const { data: userRoles } = await supabase
          .from('user_roles')
          .select('user_id, role')
          .in('user_id', userIds);

        const profilesWithRoles = profiles.filter(isVisibleCommunityProfile).map(profile => {
          const userRole = userRoles?.find(ur => ur.user_id === profile.user_id);
          return {
            ...profile,
            role: userRole?.role || null
          };
        });

        // Deduplicate by user_id to prevent showing duplicate suggested users
        const seen = new Set<string>();
        const uniqueSuggested = profilesWithRoles.filter(profile => {
          if (seen.has(profile.user_id)) return false;
          seen.add(profile.user_id);
          return true;
        });

        setSuggestedUsers(uniqueSuggested);
      } else {
        setSuggestedUsers([]);
      }
    } catch (error) {
      console.error('Error fetching suggested users:', error);
    }
  };

  const viewProfile = (connection: Connection) => {
    setSelectedProfile(connection);
    setProfileDialogOpen(true);
  };

  const getRoleLabel = (role: string | null) => {
    if (!role) return 'User';
    return role.charAt(0).toUpperCase() + role.slice(1);
  };

  const getRoleBadgeColor = (role: string | null) => {
    switch (role) {
      case 'startup': return 'bg-blue-500/10 text-blue-500';
      case 'investor': return 'bg-green-500/10 text-green-500';
      case 'mentor': return 'bg-purple-500/10 text-purple-500';
      case 'advisor': return 'bg-yellow-500/10 text-yellow-500';
      case 'student': return 'bg-pink-500/10 text-pink-500';
      default: return '';
    }
  };

  const renderUserCard = (connection: Connection, isConnected: boolean = false) => {
    const connected = isConnected || connection.status === 'accepted' || connection.status === 'pending';
    const openPage = () => window.open(`/u/${connection.user_id}`, '_self');
    return (
      <NetMemberCard
        key={connection.user_id}
        name={connection.full_name || 'User'}
        avatar={connection.avatar_url}
        role={connection.role}
        location={connection.location}
        bio={connection.bio}
        onOpen={openPage}
        badges={
          <>
            {connection.is_official_mentor && <OfficialBadge size="sm" role={connection.role || undefined} />}
            {connection.linked_roles?.map(r => (
              <span key={r} title={`Also a ${getRoleLabel(r)}`}>
                <RoleBasedAvatar role={r as any} fallbackText={r} className="h-4 w-4" />
              </span>
            ))}
            {connection.venezuela_rebuild && (
              <span title="Venezuela Rebuild Initiative"><Heart className="h-3.5 w-3.5 fill-current text-primary" /></span>
            )}
          </>
        }
        actions={[
          { icon: Eye, label: 'View profile', onClick: openPage },
          ...(!connected ? [{ icon: MessageSquare, label: 'Message', onClick: () => handleMessage(connection.user_id) }] : []),
        ]}
        primary={connected ? (
          <Button size="sm" className="h-8" onClick={() => handleMessage(connection.user_id)}>
            <MessageSquare className="w-3.5 h-3.5 mr-1" /> Message
          </Button>
        ) : (
          <Button size="sm" className="h-8" onClick={() => handleConnect(connection.user_id, connection.full_name || 'this user')}>
            <UserPlus className="w-3.5 h-3.5 mr-1" /> Connect
          </Button>
        )}
      />
    );
  };

  const applyFilter = <T extends { venezuela_rebuild?: boolean }>(list: T[]): T[] => {
    const base = vzlaFilter ? list.filter(c => c.venezuela_rebuild) : list;
    // One card per person across linked accounts (startup accounts stay separate)
    if (accountGroups.size === 0 || base.some((c: any) => 'connection_id' in c)) return base;
    return unifyLinked(base as any, accountGroups) as unknown as T[];
  };

  // ---- Requests inbox: every pending request addressed to the user, with
  // Accept/Decline. Deliberately unfiltered — no community filter (Venezuela,
  // demo/test visibility, linked-account unification) may hide a request,
  // and a load failure shows an error instead of an empty list.
  if (mode === 'requests') {
    return (
      <div className="space-y-6">
        <Card className="tech-card border-primary/20">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Bell className="h-5 w-5 text-primary" />
              Connection Requests
              <Badge variant="default" className="ml-auto">
                {pendingRequests.length}
              </Badge>
            </CardTitle>
          </CardHeader>
          <CardContent>
            {requestsError ? (
              <div className="rounded-md border border-destructive/40 bg-destructive/10 px-4 py-3 text-sm text-destructive">
                Could not load your connection requests: {requestsError}
              </div>
            ) : pendingRequests.length === 0 ? (
              <p className="py-6 text-center text-sm text-muted-foreground">
                No pending requests. When someone asks to connect with you, their request will appear here.
              </p>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {pendingRequests.map((request) => (
                  <Card key={request.connection_id} className="border-primary/30 hover:border-primary transition-colors">
                    <CardContent className="p-4">
                      <div className="flex items-start gap-3 mb-3">
                        <Avatar className="h-12 w-12 ring-2 ring-primary/20">
                          <AvatarImage src={request.avatar_url || undefined} alt={request.full_name || 'User'} />
                          <AvatarFallback className="bg-gradient-primary text-primary-foreground">
                            {request.full_name?.split(' ').map(n => n[0]).join('').toUpperCase() || 'U'}
                          </AvatarFallback>
                        </Avatar>

                        <div className="flex-1 min-w-0">
                          <h4 className="font-semibold text-sm truncate">{request.full_name || 'User'}</h4>
                          <Badge variant="secondary" className={`text-xs ${getRoleBadgeColor(request.role)}`}>
                            {getRoleLabel(request.role)}
                          </Badge>
                        </div>
                      </div>

                      {request.bio && (
                        <p className="text-xs text-muted-foreground mb-2 line-clamp-2">
                          {request.bio}
                        </p>
                      )}

                      {request.location && (
                        <p className="flex items-center gap-1 text-xs text-muted-foreground mb-3">
                          <MapPin className="h-3 w-3" /> {request.location}
                        </p>
                      )}

                      <div className="flex gap-2">
                        <Button
                          variant="outline"
                          size="sm"
                          className="flex-1"
                          onClick={() => viewProfile(request)}
                        >
                          <Eye className="w-3 h-3 mr-1" />
                          View
                        </Button>
                        <Button
                          size="sm"
                          variant="default"
                          className="flex-1 bg-green-500 hover:bg-green-600"
                          onClick={() => handleAcceptRequest(request.connection_id, request.full_name || 'this user', request.user_id)}
                        >
                          <UserCheck className="w-3 h-3 mr-1" />
                          Accept
                        </Button>
                        <Button
                          size="sm"
                          variant="destructive"
                          className="flex-1"
                          onClick={() => handleDeclineRequest(request.connection_id, request.full_name || 'this user')}
                        >
                          <UserX className="w-3 h-3 mr-1" />
                          Decline
                        </Button>
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Profile Dialog */}
        <UserProfileDialog
          userId={selectedProfile?.user_id || null}
          open={profileDialogOpen}
          onOpenChange={setProfileDialogOpen}
        />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {mode === 'network' && (
        <div className="tech-card border-0 p-5 sm:p-6">
          <div className="flex items-center gap-3">
            <div className="h-9 w-9 rounded-xl bg-primary/10 flex items-center justify-center shrink-0">
              <Users className="h-4 w-4 text-primary" />
            </div>
            <h2 className="text-lg font-semibold tracking-tight">My Network</h2>
          </div>
        </div>
      )}
      {/* Filters */}
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-xs text-muted-foreground mr-1">Filters:</span>
        <Button
          variant={vzlaFilter ? 'default' : 'outline'}
          size="sm"
          onClick={() => setVzlaFilter(v => !v)}
          className={vzlaFilter ? 'bg-amber-500 hover:bg-amber-600 text-white gap-1.5' : 'gap-1.5 border-amber-500/40 text-amber-600 dark:text-amber-400 hover:bg-amber-500/10'}
        >
          <Heart className={`h-3.5 w-3.5 ${vzlaFilter ? 'fill-current' : ''}`} />
          Venezuela Rebuild Initiative
        </Button>
        {vzlaFilter && (
          <span className="text-xs text-muted-foreground">Showing only startups in the Initiative</span>
        )}
      </div>

      {/* Connection Requests Section */}
      {mode === 'network' && pendingRequests.length > 0 && (
        <Card className="tech-card border-primary/20">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Bell className="h-5 w-5 text-primary" />
              Connection Requests
              <Badge variant="default" className="ml-auto">
                {pendingRequests.length}
              </Badge>
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {applyFilter(pendingRequests).map((request) => (
                <Card key={request.connection_id} className="border-primary/30 hover:border-primary transition-colors">
                  <CardContent className="p-4">
                    <div className="flex items-start gap-3 mb-3">
                      <Avatar className="h-12 w-12 ring-2 ring-primary/20">
                        <AvatarImage src={request.avatar_url || undefined} alt={request.full_name || 'User'} />
                        <AvatarFallback className="bg-gradient-primary text-primary-foreground">
                          {request.full_name?.split(' ').map(n => n[0]).join('').toUpperCase() || 'U'}
                        </AvatarFallback>
                      </Avatar>
                      
                      <div className="flex-1 min-w-0">
                        <h4 className="font-semibold text-sm truncate">{request.full_name || 'User'}</h4>
                        <Badge variant="secondary" className={`text-xs ${getRoleBadgeColor(request.role)}`}>
                          {getRoleLabel(request.role)}
                        </Badge>
                      </div>
                    </div>

                    {request.bio && (
                      <p className="text-xs text-muted-foreground mb-2 line-clamp-2">
                        {request.bio}
                      </p>
                    )}

                    {request.location && (
                      <p className="flex items-center gap-1 text-xs text-muted-foreground mb-3">
                        <MapPin className="h-3 w-3" /> {request.location}
                      </p>
                    )}

                    <div className="flex gap-2">
                      <Button 
                        variant="outline" 
                        size="sm" 
                        className="flex-1"
                        onClick={() => viewProfile(request)}
                      >
                        <Eye className="w-3 h-3 mr-1" />
                        View
                      </Button>
                      <Button 
                        size="sm" 
                        variant="default"
                        className="flex-1 bg-green-500 hover:bg-green-600"
                        onClick={() => handleAcceptRequest(request.connection_id, request.full_name || 'this user', request.user_id)}
                      >
                        <UserCheck className="w-3 h-3 mr-1" />
                        Accept
                      </Button>
                      <Button 
                        size="sm" 
                        variant="destructive"
                        className="flex-1"
                        onClick={() => handleDeclineRequest(request.connection_id, request.full_name || 'this user')}
                      >
                        <UserX className="w-3 h-3 mr-1" />
                        Decline
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          </CardContent>
        </Card>
      )}


      {/* Current Connections */}
      {mode === 'network' && (
      <Card className="tech-card">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Users className="h-5 w-5 text-primary" />
            Your Connections
            <Badge variant="secondary" className="ml-auto">
              {currentConnections.length}
            </Badge>
          </CardTitle>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="text-center py-8">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary mx-auto mb-2"></div>
              <p className="text-sm text-muted-foreground">Loading connections...</p>
            </div>
          ) : currentConnections.length > 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {applyFilter(currentConnections).map((connection) => renderUserCard(connection, true))}
            </div>
          ) : (
            <div className="text-center py-12 text-muted-foreground">
              <Users className="h-16 w-16 mx-auto mb-4 opacity-20" />
              <h3 className="text-lg font-semibold mb-2">No connections yet</h3>
              <p className="text-sm">Use the search above to find and connect with people</p>
            </div>
          )}
        </CardContent>
      </Card>
      )}

      {allCommunity && (
        <Card className="tech-card">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Search className="h-5 w-5 text-primary" />
              All Community
              <Badge variant="secondary" className="ml-auto">
                {allMembers.length} members
              </Badge>
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <Input
              value={searchQuery}
              onChange={(event) => setSearchQuery(event.target.value)}
              placeholder="Search all registered members"
              aria-label="Search all community members"
            />
            {searchQuery.length > 0 && searchQuery.length < 2 && (
              <p className="text-xs text-muted-foreground">Enter at least two characters.</p>
            )}
            {searchQuery.length >= 2 ? (
              searchResults.length > 0 && (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {applyFilter(searchResults).map((member) => renderUserCard(member, member.status === 'accepted'))}
                </div>
              )
            ) : allMembersLoading ? (
              <div className="text-center py-8">
                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary mx-auto mb-2"></div>
                <p className="text-sm text-muted-foreground">Loading all members...</p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {applyFilter(allMembers).map((member) => renderUserCard(member, member.status === 'accepted'))}
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* Suggested Connections */}
      {mode === 'network' && suggestedUsers.length > 0 && (
        <Card className="tech-card">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Users className="h-5 w-5 text-primary" />
              Suggested Connections
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {applyFilter(suggestedUsers).map((user) => renderUserCard(user, false))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Profile Dialog */}
      <UserProfileDialog 
        userId={selectedProfile?.user_id || null}
        open={profileDialogOpen}
        onOpenChange={setProfileDialogOpen}
      />
    </div>
  );
}
