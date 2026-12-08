import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Network, CheckCircle, Clock, Target, Layers, MapPin, DollarSign, Send, HandCoins, FileCheck } from 'lucide-react';
import { VC_NETWORKS, type VCNetwork } from '@/config/vc-networks';

// VC Networks — the venture scout networks Startup Factory Hub belongs to,
// each with its mandate and criteria. The criteria fields (sectors, stages,
// geography) are the same ones the upcoming auto-match uses when a startup
// completes its profile. Data lives in src/config/vc-networks.ts.

function CriteriaRow({ icon: Icon, label, children }: { icon: any; label: string; children: React.ReactNode }) {
  return (
    <div className="flex gap-3">
      <Icon className="h-4 w-4 mt-0.5 shrink-0 text-cyan-400/80" />
      <div className="min-w-0">
        <p className="text-[10px] uppercase tracking-[0.15em] text-muted-foreground">{label}</p>
        <div className="text-sm mt-0.5">{children}</div>
      </div>
    </div>
  );
}

function NetworkCard({ network }: { network: VCNetwork }) {
  return (
    <Card>
      <CardHeader className="pb-3">
        <div className="flex items-start justify-between gap-3 flex-wrap">
          <div>
            <CardTitle className="text-lg flex items-center gap-2">
              {network.name}
              <Badge className="bg-emerald-500/15 text-emerald-400 border-emerald-500/30" variant="outline">
                <CheckCircle className="h-3 w-3 mr-1" /> Active
              </Badge>
            </CardTitle>
            <CardDescription>
              {network.legalName ? `${network.legalName} · ` : ''}{network.role} · since {network.since}
            </CardDescription>
          </div>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        <div>
          <p className="text-[10px] uppercase tracking-[0.15em] text-muted-foreground mb-1">Mandate</p>
          <p className="text-sm leading-relaxed">{network.mandate}</p>
        </div>
        <div className="grid sm:grid-cols-2 gap-4">
          <CriteriaRow icon={Target} label="Sectors">
            <span className="flex flex-wrap gap-1.5">
              {network.sectors.map((s) => (
                <Badge key={s} variant="secondary">{s}</Badge>
              ))}
            </span>
          </CriteriaRow>
          <CriteriaRow icon={Layers} label="Stages">
            <span className="flex flex-wrap gap-1.5">
              {network.stages.map((s) => (
                <Badge key={s} variant="secondary">{s}</Badge>
              ))}
            </span>
          </CriteriaRow>
          <CriteriaRow icon={MapPin} label="Geography">
            {network.geography}
          </CriteriaRow>
          <CriteriaRow icon={DollarSign} label="Check size">
            {network.checkSize}
          </CriteriaRow>
          <CriteriaRow icon={Send} label="How to submit">
            {network.submission}
          </CriteriaRow>
          <CriteriaRow icon={HandCoins} label="Scout terms">
            {network.scoutTerms}
          </CriteriaRow>
        </div>
        <div className="flex gap-2 pt-1 border-t border-border/50">
          <FileCheck className="h-3.5 w-3.5 mt-0.5 shrink-0 text-muted-foreground" />
          <p className="text-xs text-muted-foreground leading-relaxed">{network.evidence}</p>
        </div>
      </CardContent>
    </Card>
  );
}

export default function VCNetworksManagement() {
  const active = VC_NETWORKS.filter((n) => n.status === 'active');
  const pending = VC_NETWORKS.filter((n) => n.status === 'pending');

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Network className="h-5 w-5 text-cyan-400" />
            VC Networks
          </CardTitle>
          <CardDescription>
            The venture scout networks Startup Factory Hub belongs to, with each network's mandate and
            criteria. When a startup completes its profile, it is matched against these criteria here —
            then we make the intros.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex gap-2 flex-wrap">
            <Badge className="bg-emerald-500/15 text-emerald-400 border-emerald-500/30" variant="outline">
              {active.length} active networks
            </Badge>
            <Badge className="bg-amber-500/15 text-amber-400 border-amber-500/30" variant="outline">
              {pending.length} applications awaiting reply
            </Badge>
          </div>
        </CardContent>
      </Card>

      <div className="space-y-4">
        {active.map((n) => (
          <NetworkCard key={n.id} network={n} />
        ))}
      </div>

      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base flex items-center gap-2">
            <Clock className="h-4 w-4 text-amber-400" />
            Applied — awaiting reply
          </CardTitle>
          <CardDescription>
            Scout applications filed in October 2026. A full search of info@startupfactoryhub.com and the
            SFH Gmail on Dec 8, 2026 found no reply from any of these firms yet.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="divide-y divide-border/50">
            {pending.map((n) => (
              <div key={n.id} className="py-3 flex items-start justify-between gap-3 flex-wrap">
                <div className="min-w-0">
                  <p className="font-medium text-sm">{n.name}</p>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    {n.sectors.join(' · ')} — {n.stages.join(', ')} · {n.geography}
                  </p>
                  <p className="text-xs text-muted-foreground">{n.submission}</p>
                </div>
                <Badge className="bg-amber-500/15 text-amber-400 border-amber-500/30 shrink-0" variant="outline">
                  Awaiting reply
                </Badge>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
