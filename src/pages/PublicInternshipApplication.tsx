import SitePage, { SiteLoading, SiteMessage, SiteHero } from '@/components/site/SitePage';
import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { toast } from 'sonner';
import { Upload } from 'lucide-react';

interface Internship {
  id: string;
  title: string;
  description: string;
  location?: string;
  duration?: string;
  compensation?: string;
  companies: {
    name: string;
    logo_url?: string;
  };
}

export default function PublicInternshipApplication() {
  const { internshipId } = useParams();
  const navigate = useNavigate();
  const [internship, setInternship] = useState<Internship | null>(null);
  const [loading, setLoading] = useState(true);
  const [submitted, setSubmitted] = useState(false);
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    phone: '',
    coverLetter: '',
  });
  const [resumeFile, setResumeFile] = useState<File | null>(null);

  useEffect(() => {
    fetchInternship();
  }, [internshipId]);

  const fetchInternship = async () => {
    if (!internshipId) return;

    const { data, error } = await supabase
      .from('internships')
      .select('*, companies:company_id(name, logo_url)')
      .eq('id', internshipId)
      .eq('status', 'active')
      .single();

    if (error || !data) {
      toast.error('Internship not found');
      navigate('/');
      return;
    }

    setInternship(data);
    setLoading(false);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!internship || !internshipId) return;

    let resumeUrl = '';

    // Upload resume if provided
    if (resumeFile) {
      const fileExt = resumeFile.name.split('.').pop();
      const fileName = `${Math.random()}.${fileExt}`;

      const { error: uploadError } = await supabase.storage
        .from('public-resumes')
        .upload(fileName, resumeFile);

      if (uploadError) {
        toast.error('Failed to upload resume');
        return;
      }

      const { data: { publicUrl } } = supabase.storage
        .from('public-resumes')
        .getPublicUrl(fileName);

      resumeUrl = publicUrl;
    }

    // Submit application
    const { error } = await supabase
      .from('public_internship_applications')
      .insert({
        internship_id: internshipId,
        applicant_name: formData.name,
        applicant_email: formData.email,
        applicant_phone: formData.phone || null,
        cover_letter: formData.coverLetter || null,
        resume_url: resumeUrl || null,
      });

    if (error) {
      toast.error('Failed to submit application');
      return;
    }

    setSubmitted(true);
    toast.success('Application submitted successfully!');
  };

  if (loading) {
    return (
      <SitePage>
        <SiteLoading />
      </SitePage>
    );
  }

  if (!internship) return null;

  if (submitted) {
    return (
      <SitePage>
        <SiteMessage shape="rocket" title="Your application is in" actions={<button className="site-btn" onClick={() => navigate('/')}>Go to the main page</button>}>
          Thank you for applying to {internship.companies.name}. We'll review it and get back to you.
        </SiteMessage>
      </SitePage>
    );
  }

  return (
    <SitePage>
      <SiteHero
        shape="brain"
        title={internship.title}
        lead={`Internship at ${internship.companies.name}${internship.location ? ` · ${internship.location}` : ''}`}
      >
        <a href="#apply" className="site-btn">Apply for this internship</a>
      </SiteHero>
      <div className="container mx-auto grid gap-12 px-4 py-12 sm:px-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,30rem)] lg:gap-16 lg:py-20">
        <div>
          <p className="max-w-2xl whitespace-pre-wrap text-base leading-relaxed text-foreground/85 sm:text-lg">{internship.description}</p>
          <dl className="mt-8 flex flex-wrap gap-x-12 gap-y-5">
            {[['Duration', internship.duration], ['Pay', internship.compensation]].map(([label, value]) => value && (
              <div key={label}>
                <dt className="text-sm text-muted-foreground">{label}</dt>
                <dd className="mt-1 font-display text-lg font-semibold">{value}</dd>
              </div>
            ))}
          </dl>
        </div>

        <div id="apply" className="site-panel scroll-mt-24 self-start rounded-xl p-5 sm:p-8">
        {/* Application Form */}
        <Card>
          <CardHeader>
            <CardTitle>Apply for this Internship</CardTitle>
            <CardDescription>Fill out the form below to submit your application</CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit} className="space-y-6">
              <div className="space-y-2">
                <Label htmlFor="name">Full Name *</Label>
                <Input
                  id="name"
                  required
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  placeholder="John Doe"
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="email">Email Address *</Label>
                <Input
                  id="email"
                  type="email"
                  required
                  value={formData.email}
                  onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                  placeholder="john@example.com"
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="phone">Phone Number</Label>
                <Input
                  id="phone"
                  type="tel"
                  value={formData.phone}
                  onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                  placeholder="+1 (555) 123-4567"
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="resume">Resume (PDF, DOC, DOCX)</Label>
                <Input
                  id="resume"
                  type="file"
                  accept=".pdf,.doc,.docx"
                  onChange={(e) => setResumeFile(e.target.files?.[0] || null)}
                />
                {resumeFile && (
                  <p className="text-sm text-muted-foreground flex items-center gap-2">
                    <Upload className="h-4 w-4" />
                    {resumeFile.name}
                  </p>
                )}
              </div>

              <div className="space-y-2">
                <Label htmlFor="coverLetter">Cover Letter</Label>
                <Textarea
                  id="coverLetter"
                  rows={6}
                  value={formData.coverLetter}
                  onChange={(e) => setFormData({ ...formData, coverLetter: e.target.value })}
                  placeholder="Tell us why you're interested in this internship..."
                />
              </div>

              <Button type="submit" className="w-full" size="lg">
                Submit Application
              </Button>
            </form>
          </CardContent>
        </Card>
        </div>
      </div>
    </SitePage>
  );
}
