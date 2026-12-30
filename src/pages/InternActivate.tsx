import SitePage, { SiteLoading, SiteMessage, SiteSplit } from '@/components/site/SitePage';
import { useEffect, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";

type Invitation = {
  id: string;
  email: string;
  full_name: string | null;
  status: string;
  expires_at: string;
};

export default function InternActivate() {
  const { token } = useParams<{ token: string }>();
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [invitation, setInvitation] = useState<Invitation | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [fullName, setFullName] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    (async () => {
      if (!token) { setError("Missing token"); setLoading(false); return; }
      const { data, error } = await supabase
        .rpc("get_intern_invitation_by_token", { _token: token })
        .maybeSingle();

      if (error || !data) {
        setError("This activation link is not valid.");
      } else if (data.status === "activated") {
        setError("This profile has already been activated. Please sign in.");
      } else if (new Date(data.expires_at) < new Date()) {
        setError("This activation link has expired. Please request a new one.");
      } else {
        setInvitation(data as Invitation);
        setFullName(data.full_name || "");
      }
      setLoading(false);
    })();
  }, [token]);

  const handleActivate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!invitation) return;
    if (password.length < 8) { toast.error("Password must be at least 8 characters."); return; }
    if (password !== confirm) { toast.error("Passwords do not match."); return; }

    setSubmitting(true);
    try {
      const { data, error: fnErr } = await supabase.functions.invoke("activate-intern", {
        body: { token, password, full_name: fullName },
      });
      if (fnErr) throw fnErr;
      if ((data as any)?.error) throw new Error((data as any).error);

      const { error: signInErr } = await supabase.auth.signInWithPassword({
        email: invitation.email,
        password,
      });
      if (signInErr) throw signInErr;

      toast.success("Profile activated! Welcome to Startup Factory Hub.");
      setTimeout(() => navigate("/dashboard"), 600);
    } catch (err: any) {
      toast.error(err.message || "Failed to activate profile.");
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <SitePage footer={false}>
        <SiteLoading />
      </SitePage>
    );
  }

  if (error) {
    return (
      <SitePage footer={false}>
        <SiteMessage
          shape="lock"
          title="We couldn't activate this profile"
          actions={<button className="site-btn" onClick={() => navigate("/auth")}>Go to sign in</button>}
        >
          {error}
        </SiteMessage>
      </SitePage>
    );
  }

  return (
    <SitePage footer={false}>
      <SiteSplit
        shape="network"
        title="Activate your intern profile"
        lead="Welcome to Startup Factory Hub. Set a password to open your dashboard."
      >
          <form onSubmit={handleActivate} className="space-y-4">
            <div>
              <Label>Email</Label>
              <Input value={invitation!.email} disabled />
            </div>
            <div>
              <Label htmlFor="name">Full name</Label>
              <Input id="name" value={fullName} onChange={(e) => setFullName(e.target.value)} required />
            </div>
            <div>
              <Label htmlFor="pw">Password</Label>
              <Input id="pw" type="password" value={password} onChange={(e) => setPassword(e.target.value)} required minLength={8} />
            </div>
            <div>
              <Label htmlFor="pw2">Confirm password</Label>
              <Input id="pw2" type="password" value={confirm} onChange={(e) => setConfirm(e.target.value)} required minLength={8} />
            </div>
            <Button type="submit" disabled={submitting} className="w-full">
              {submitting ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : null}
              Activate Profile
            </Button>
          </form>
      </SiteSplit>
    </SitePage>
  );
}
