import { PartnerLogo } from "@/components/PartnersCarousel";
import SitePage, { SiteHero } from "@/components/site/SitePage";
import { SitePoints, SiteSection } from "@/components/site/Program";
import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Checkbox } from "@/components/ui/checkbox";
import { Globe, Mail, Phone, CheckCircle2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { PARTNERS, WEBSITE_PARTNERS } from "@/config/partners";

const FEATURED_PARTNERS = WEBSITE_PARTNERS.filter(p => p.group !== "ecosystem").map(p => ({ ...p, tier: `${p.tier} Partner` }));

/* Ecosystem resources — referral network (founder, 2027-01-01): DIU, APEX
   Accelerators and NASA are external institutions SFH directs founders to.
   They are NOT partners or collaborators and are never labeled as such.
   Founder, 2027-01-02: the FULL ecosystem set belongs on this wall — DIU
   and UK Space Agency included, taken straight from the roster; the same
   day she also put both in the carousel and the data rooms, always as
   ecosystem resources, never as partners. DIU carries its full name on
   this wall, matching the other cards. */
const ECOSYSTEM_RESOURCES = PARTNERS.filter(p => p.group === "ecosystem").map(p =>
  p.name === "DIU" ? { ...p, name: "Defense Innovation Unit" } : p
);

const PARTNERSHIP_TYPES = [
  { value: "technology", label: "Technology Partner" },
  { value: "academic", label: "Academic Institution" },
  { value: "corporate", label: "Corporate Sponsor" },
  { value: "investor", label: "Investment Partner" },
  { value: "media", label: "Media Partner" },
  { value: "government", label: "Government Agency" }
];

const INTEREST_AREAS = [
  "Startup Mentorship",
  "Technology Resources",
  "Funding Programs",
  "Talent Pipeline",
  "Research Collaboration",
  "Event Sponsorship",
  "Accelerator Programs",
  "Innovation Labs"
];

export default function CorporatePartners() {
  const navigate = useNavigate();
  const { toast } = useToast();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [failedLogos, setFailedLogos] = useState<Set<string>>(new Set());
  const [formData, setFormData] = useState({
    companyName: "",
    contactName: "",
    contactEmail: "",
    contactPhone: "",
    companyWebsite: "",
    companySize: "",
    partnershipType: "",
    interests: [] as string[],
    message: ""
  });

  const handleLogoError = (partnerName: string) => {
    setFailedLogos(prev => new Set(prev).add(partnerName));
  };

  const visiblePartners = FEATURED_PARTNERS.filter(p => !failedLogos.has(p.name));
  const visibleEcosystem = ECOSYSTEM_RESOURCES.filter(p => !failedLogos.has(p.name));

  const handleInterestToggle = (interest: string) => {
    setFormData(prev => ({
      ...prev,
      interests: prev.interests.includes(interest)
        ? prev.interests.filter(i => i !== interest)
        : [...prev.interests, interest]
    }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!formData.companyName || !formData.contactName || !formData.contactEmail || !formData.partnershipType) {
      toast({
        title: "Missing Information",
        description: "Please fill in all required fields.",
        variant: "destructive"
      });
      return;
    }

    setIsSubmitting(true);

    try {
      const { error } = await supabase
        .from('corporate_partners')
        .insert({
          company_name: formData.companyName,
          contact_name: formData.contactName,
          contact_email: formData.contactEmail,
          contact_phone: formData.contactPhone || null,
          company_website: formData.companyWebsite || null,
          company_size: formData.companySize || null,
          partnership_type: formData.partnershipType,
          partnership_interests: formData.interests,
          message: formData.message || null,
          status: 'pending'
        });

      if (error) throw error;

      toast({
        title: "Application Submitted!",
        description: "Thank you for your interest. Our team will review your application and get back to you soon.",
      });

      setFormData({
        companyName: "",
        contactName: "",
        contactEmail: "",
        contactPhone: "",
        companyWebsite: "",
        companySize: "",
        partnershipType: "",
        interests: [],
        message: ""
      });

    } catch (error) {
      console.error('Error submitting partner application:', error);
      toast({
        title: "Submission Failed",
        description: "There was an error submitting your application. Please try again.",
        variant: "destructive"
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <SitePage>
      <SiteHero
        shape="network"
        title="Build the next generation of startups with us"
        lead="Join an ecosystem of leading organizations that support innovative startups worldwide."
      >
        <a href="#become-a-partner" className="site-btn">Become a partner</a>
      </SiteHero>

      <SiteSection wide title="Our partners">
        <ul className="site-grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
          {visiblePartners.map((partner) => {
            const card = (
              <>
                <span className="flex h-16 w-full items-center justify-center [&_canvas]:max-h-full [&_canvas]:object-contain">
                  <PartnerLogo partner={partner} onError={() => handleLogoError(partner.name)} />
                </span>
                <span className="mt-5 block text-center text-sm font-medium">{partner.name}</span>
              </>
            );
            return (
              <li key={partner.name} className="!p-0">
                {partner.url ? (
                  <a href={partner.url} target="_blank" rel="noopener noreferrer" className="block h-full p-6 transition-colors hover:bg-primary/10">{card}</a>
                ) : (
                  <div className="p-6">{card}</div>
                )}
              </li>
            );
          })}
        </ul>
      </SiteSection>

      {visibleEcosystem.length > 0 && (
        <SiteSection wide title="Ecosystem Resources — Referral Network" lead="Connected to the U.S. defense innovation and government contracting ecosystem through referrals and institutional resources, including DIU and APEX Accelerators.">
          <ul className="site-grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
            {visibleEcosystem.map((partner) => (
              <li key={partner.name} className="!p-0">
                <div className="p-6">
                  <span className="flex h-16 w-full items-center justify-center [&_canvas]:max-h-full [&_canvas]:object-contain">
                    <PartnerLogo partner={partner} onError={() => handleLogoError(partner.name)} />
                  </span>
                  <span className="mt-5 block text-center text-sm font-medium">{partner.name}</span>
                  <span className="mt-1 block text-center text-xs text-muted-foreground">{partner.tier} · Ecosystem Resource</span>
                </div>
              </li>
            ))}
          </ul>
        </SiteSection>
      )}

      <SiteSection title="What partners get">
        <SitePoints
          columns={1}
          points={[
            { title: "Access to innovation", desc: "Connect with startups and emerging technologies in your industry." },
            { title: "Talent pipeline", desc: "Discover and recruit from our network of ambitious entrepreneurs." },
            { title: "Brand visibility", desc: "Strengthen your presence within the global startup ecosystem." },
          ]}
        />
      </SiteSection>

      <SiteSection id="become-a-partner" title="Become a partner" lead="Tell us about your company and what you would like to do together. We reply by email.">
        <div className="site-panel rounded-xl p-5 sm:p-8">
              <form onSubmit={handleSubmit} className="space-y-8 relative">
                {/* Section divider */}
                <div className="flex items-center gap-4 mb-6">
                  <div className="h-px flex-1 bg-gradient-to-r from-transparent via-primary/40 to-transparent" />
                  <span className="font-display text-lg font-semibold">Your company</span>
                  <div className="h-px flex-1 bg-gradient-to-r from-transparent via-primary/40 to-transparent" />
                </div>

                <div className="grid md:grid-cols-2 gap-6">
                  <div className="space-y-2">
                    <Label htmlFor="companyName" >Company name *</Label>
                    <Input
                      id="companyName"
                      value={formData.companyName}
                      onChange={(e) => setFormData(prev => ({ ...prev, companyName: e.target.value }))}
                      placeholder="Your organization name"
                      className=""
                      required
                    />
                  </div>
                  
                  <div className="space-y-2">
                    <Label htmlFor="contactName" >Contact name *</Label>
                    <Input
                      id="contactName"
                      value={formData.contactName}
                      onChange={(e) => setFormData(prev => ({ ...prev, contactName: e.target.value }))}
                      placeholder="Your full name"
                      className=""
                      required
                    />
                  </div>
                </div>

                <div className="grid md:grid-cols-2 gap-6">
                  <div className="space-y-2">
                    <Label htmlFor="contactEmail" >Email *</Label>
                    <div className="relative">
                      <Mail className="absolute left-3 top-3 h-4 w-4 text-primary/60" />
                      <Input
                        id="contactEmail"
                        type="email"
                        value={formData.contactEmail}
                        onChange={(e) => setFormData(prev => ({ ...prev, contactEmail: e.target.value }))}
                        placeholder="email@company.com"
                        className="pl-10 "
                        required
                      />
                    </div>
                  </div>
                  
                  <div className="space-y-2">
                    <Label htmlFor="contactPhone" >Phone</Label>
                    <div className="relative">
                      <Phone className="absolute left-3 top-3 h-4 w-4 text-primary/60" />
                      <Input
                        id="contactPhone"
                        type="tel"
                        value={formData.contactPhone}
                        onChange={(e) => setFormData(prev => ({ ...prev, contactPhone: e.target.value }))}
                        placeholder="+1 (555) 000-0000"
                        className="pl-10 "
                      />
                    </div>
                  </div>
                </div>

                <div className="grid md:grid-cols-2 gap-6">
                  <div className="space-y-2">
                    <Label htmlFor="companyWebsite" >Company website</Label>
                    <div className="relative">
                      <Globe className="absolute left-3 top-3 h-4 w-4 text-primary/60" />
                      <Input
                        id="companyWebsite"
                        type="url"
                        value={formData.companyWebsite}
                        onChange={(e) => setFormData(prev => ({ ...prev, companyWebsite: e.target.value }))}
                        placeholder="https://company.com"
                        className="pl-10 "
                      />
                    </div>
                  </div>
                  
                  <div className="space-y-2">
                    <Label htmlFor="companySize" >Company size</Label>
                    <Select
                      value={formData.companySize}
                      onValueChange={(value) => setFormData(prev => ({ ...prev, companySize: value }))}
                    >
                      <SelectTrigger className="">
                        <SelectValue placeholder="Select size" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="1-50">1-50 employees</SelectItem>
                        <SelectItem value="51-200">51-200 employees</SelectItem>
                        <SelectItem value="201-1000">201-1,000 employees</SelectItem>
                        <SelectItem value="1001-5000">1,001-5,000 employees</SelectItem>
                        <SelectItem value="5000+">5,000+ employees</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                {/* Section divider */}
                <div className="flex items-center gap-4 pt-4">
                  <div className="h-px flex-1 bg-gradient-to-r from-transparent via-accent/40 to-transparent" />
                  <span className="font-display text-lg font-semibold">The partnership</span>
                  <div className="h-px flex-1 bg-gradient-to-r from-transparent via-accent/40 to-transparent" />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="partnershipType" >Partnership type *</Label>
                  <Select
                    value={formData.partnershipType}
                    onValueChange={(value) => setFormData(prev => ({ ...prev, partnershipType: value }))}
                    required
                  >
                    <SelectTrigger className="">
                      <SelectValue placeholder="Select partnership type" />
                    </SelectTrigger>
                    <SelectContent>
                      {PARTNERSHIP_TYPES.map(type => (
                        <SelectItem key={type.value} value={type.value}>
                          {type.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-4">
                  <Label >Areas of interest</Label>
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                    {INTEREST_AREAS.map(interest => (
                      <div 
                        key={interest} 
                        className={`flex items-center space-x-2 p-3 rounded-lg border transition-all cursor-pointer ${
                          formData.interests.includes(interest) 
                            ? 'border-primary bg-primary/10' 
                            : 'border-primary/20 bg-background/30 hover:border-primary/50'
                        }`}
                        onClick={() => handleInterestToggle(interest)}
                      >
                        <Checkbox
                          id={interest}
                          checked={formData.interests.includes(interest)}
                          onCheckedChange={() => handleInterestToggle(interest)}
                          className="border-primary/50 data-[state=checked]:bg-primary"
                        />
                        <Label htmlFor={interest} className="cursor-pointer text-sm">
                          {interest}
                        </Label>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="message" >Anything else we should know?</Label>
                  <Textarea
                    id="message"
                    value={formData.message}
                    onChange={(e) => setFormData(prev => ({ ...prev, message: e.target.value }))}
                    placeholder="// Tell us about your partnership goals and how you'd like to collaborate..."
                    rows={4}
                    className=" resize-none"
                  />
                </div>

                <Button 
                  type="submit" 
                  className="w-full" 
                  size="lg"
                  disabled={isSubmitting}
                >
                  {isSubmitting ? (
                    <>
                      Sending
                    </>
                  ) : (
                    <>
                      <CheckCircle2 className="h-5 w-5 mr-2" />
                      Send your request
                    </>
                  )}
                </Button>
                
              </form>
        </div>
      </SiteSection>
    </SitePage>
  );
}
